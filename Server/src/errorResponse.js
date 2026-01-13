/**
 * Build error JSON for API responses so the frontend can show the real error.
 * Always includes `message` (user-facing summary). When err is provided, adds `detail` with err.message for debugging.
 */
export function errorJson(message, err) {
  const body = { message };
  if (err != null && typeof err?.message === "string" && err.message.trim()) {
    body.detail = err.message.trim();
  }
  return body;
}
