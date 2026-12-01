/**
 * Resolves a post-login destination within the dashboard or projects routes.
 * Falls back to the dashboard when the supplied value is missing or disallowed.
 */
export function destination(value: string | null) {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\s]/.test(value)
  )
    return "/dashboard";

  // Normalize dot segments before checking the destination path.
  const url = new URL(value, "https://togglehub.invalid");

  if (!/^\/(dashboard|projects)(\/|$)/.test(url.pathname)) return "/dashboard";

  return url.pathname + url.search + url.hash;
}
