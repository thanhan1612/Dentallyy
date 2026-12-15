/** HttpOnly cookie holding a short-lived Appwrite JWT verified by this server. */
export const SESSION_COOKIE = "dently_session";

/** Appwrite JWTs expire 15 minutes after they are issued. */
export const SESSION_MAX_AGE_SECONDS = 15 * 60;

/**
 * Only allow same-origin relative paths as post-login redirects.
 * Rejects protocol-relative URLs (`//host`) and the login page itself.
 */
export function safeNextPath(raw: string | null | undefined): string {
  if (!raw) return "/";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return "/";
  if (raw.startsWith("/login") || raw.startsWith("/api")) return "/";
  return raw;
}
