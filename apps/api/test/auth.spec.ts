import { Controller, Get } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { users } from '../src/database/schema/index.js';
import { OnlyRole } from '../src/modules/auth/access.decorators.js';
import { createTestApp, type TestApp } from './support/test-app.js';

@Controller('organizer-only')
@OnlyRole('organizer')
class OrganizerOnlyController {
  @Get()
  get() {
    return { ok: true };
  }
}

describe('sign-in and roles', () => {
  let api: TestApp;

  beforeAll(async () => {
    api = await createTestApp({ controllers: [OrganizerOnlyController] });
  });
  afterAll(() => api.close());

  it('signs in and keeps the token in a cookie that scripts cannot read', async () => {
    const response = await api.login('customer@example.com');
    const profile: unknown = await response.json();

    expect(response.status).toBe(200);
    expect(profile).toEqual({
      id: expect.any(Number) as number,
      email: 'customer@example.com',
      name: 'Test Customer',
      role: 'customer',
    });

    const [cookie] = response.headers.getSetCookie();
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
  });

  it('ignores capital letters in the email', async () => {
    expect((await api.login(' Customer@Example.com ')).status).toBe(200);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrongPassword = await api.login('customer@example.com', 'wrong');
    const unknownEmail = await api.login('nobody@example.com');

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(await wrongPassword.json()).toEqual(await unknownEmail.json());
  });

  it('does not sign in a user who has no password', async () => {
    const email = 'no-password@example.com';
    await api.database.insert(users).values({ email, name: 'No Password', role: 'customer' });

    expect((await api.login(email, '')).status).toBe(400);
    expect((await api.login(email)).status).toBe(401);
  });

  it('answers 400 when the input is not valid', async () => {
    expect((await api.login('not-an-email')).status).toBe(400);
  });

  it('answers 401 without a cookie, and with a changed or expired one', async () => {
    const { Cookie } = await api.signIn('customer@example.com');
    const expired = await api.app
      .get(JwtService, { strict: false })
      .signAsync({ id: 1, role: 'organizer' }, { expiresIn: '-1s' });

    const statuses = await Promise.all(
      [undefined, `${Cookie.slice(0, -5)}AAAAA`, `session=${expired}`].map(
        async (cookie) =>
          (await api.request('/auth/me', { headers: cookie ? { Cookie: cookie } : {} })).status,
      ),
    );

    expect(statuses).toEqual([401, 401, 401]);
  });

  it('returns the signed-in user', async () => {
    const response = await api.request('/auth/me', {
      headers: await api.signIn('organizer@example.com'),
    });

    expect(await response.json()).toMatchObject({ role: 'organizer' });
  });

  it('lets only the right role through', async () => {
    const visit = async (headers?: HeadersInit) =>
      (await api.request('/organizer-only', { headers })).status;

    expect(await visit()).toBe(401);
    expect(await visit(await api.signIn('customer@example.com'))).toBe(403);
    expect(await visit(await api.signIn('organizer@example.com'))).toBe(200);
  });

  it('removes the cookie on logout', async () => {
    const response = await api.request('/auth/logout', { method: 'POST' });

    expect(response.status).toBe(204);
    expect(response.headers.getSetCookie()[0]).toContain('session=;');
  });

  it('keeps the health check open', async () => {
    expect((await api.request('/health')).status).toBe(200);
  });

  it('stores one spelling of each email', async () => {
    const insert = api.database
      .insert(users)
      .values({ email: 'Customer@example.com', name: 'Copy', role: 'customer' });

    await expect(insert).rejects.toMatchObject({ cause: { constraint: 'users_email_lowercase' } });
    expect(await api.database.$count(users, eq(users.name, 'Copy'))).toBe(0);
  });
});
