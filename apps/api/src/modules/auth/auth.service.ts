import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { hashPassword, verifyPassword } from '../../common/password.js';
import type { Database } from '../../database/database.js';
import { DATABASE } from '../../database/database.module.js';
import { users, type UserRole } from '../../database/schema/index.js';
import type { LoginInput } from './login.schema.js';

export interface Profile {
  id: number;
  email: string;
  name: string;
  role: UserRole;
}

@Injectable()
export class AuthService {
  /** Compared when the email is unknown, so both failures take equally long. */
  private readonly unusableHash = hashPassword(randomUUID());

  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async login({ email, password }: LoginInput): Promise<Profile> {
    const [user] = await this.database.select().from(users).where(eq(users.email, email));
    const isValid = await verifyPassword(password, user?.passwordHash ?? (await this.unusableHash));

    // One message for both cases, so nobody can find out which emails have an account.
    if (!user || !isValid) throw new UnauthorizedException('Wrong email or password');

    return toProfile(user);
  }

  async getProfile(userId: number): Promise<Profile> {
    const [user] = await this.database.select().from(users).where(eq(users.id, userId));
    if (!user) throw new UnauthorizedException('Please sign in');

    return toProfile(user);
  }
}

/** Picks the safe fields, so the password hash never leaves the server. */
function toProfile({ id, email, name, role }: typeof users.$inferSelect): Profile {
  return { id, email, name, role };
}
