// Error messages carried in a redirect URL. They are base64-encoded because
// the live server's firewall (ModSecurity) answers "406 Not Acceptable" to
// some ordinary sentences in a query string ("...allows up to 2..."), so the
// visitor got a blank error page instead of the message.
const MAX_LENGTH = 600;

export function errorParam(message) {
  return `e=${Buffer.from(String(message).slice(0, MAX_LENGTH), "utf8").toString("base64url")}`;
}

export function readErrorParam(params) {
  const value = params?.e?.toString();
  if (!value) return null;
  return Buffer.from(value, "base64url").toString("utf8").slice(0, MAX_LENGTH) || null;
}
