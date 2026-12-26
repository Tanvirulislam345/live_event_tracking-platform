import type { UserRole } from '../../database/schema/index.js';

/** What the sign-in token says about the person making the request. */
export interface SessionUser {
  id: number;
  role: UserRole;
}
