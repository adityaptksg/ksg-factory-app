/**
 * Password rules for every way an account gets a password: the Owner creating staff or
 * resetting a password (Settings), Better Auth's own endpoints (lib/auth.ts), and the
 * first-Owner setup at startup and in scripts. Plain data, safe on client and server.
 */
export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 128;
