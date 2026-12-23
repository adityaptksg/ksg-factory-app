/**
 * Better Auth access-control roles. The admin plugin rejects custom role names
 * unless they are registered here. Shared by server (lib/auth.ts) and client
 * (lib/auth-client.ts) — must stay free of server-only imports.
 *
 * These statements only govern Better Auth's own admin endpoints
 * (create user, set role, ban…). App-level permissions live in lib/permissions.ts.
 */
import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements, adminAc, userAc } from "better-auth/plugins/admin/access";

export const ac = createAccessControl(defaultStatements);

/**
 * Only OWNER manages accounts. ADMIN gets no admin-API powers: with them it could call
 * /api/auth/admin/set-role directly and make itself OWNER, bypassing the app's Owner-only
 * Settings page. Keep this in step with adminRoles in lib/auth.ts.
 */
export const roles = {
  OWNER: ac.newRole({ ...adminAc.statements }),
  ADMIN: ac.newRole({ ...userAc.statements }),
  SUPERVISOR: ac.newRole({ ...userAc.statements }),
  EMPLOYEE: ac.newRole({ ...userAc.statements }),
};
