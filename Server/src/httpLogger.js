/**
 * Log each HTTP request: method, path, status, duration.
 * Logs at request start (for debugging crashes before response) and on finish.
 */
export function httpLogger(req, res, next) {
  const start = Date.now();
  const method = req.method;
  const path = req.originalUrl || req.url;
  const hasAuth = !!(req.cookies?.cms_token || req.headers?.authorization);
  process.stdout.write(`[req] ${method} ${path}${hasAuth ? " (auth)" : ""}\n`);

  res.on("finish", () => {
    const ms = Date.now() - start;
    const status = res.statusCode;
    process.stdout.write(`[res] ${method} ${path} ${status} ${ms}ms\n`);
  });
  res.on("error", (err) => {
    console.error("[httpLogger] response error:", err?.code || err?.message, path);
  });
  res.on("close", () => {
    if (!res.writableFinished) {
      const ms = Date.now() - start;
      console.error(`[httpLogger] response closed before finish: ${method} ${path} (after ${ms}ms)`);
    }
  });
  next();
}
