import "dotenv/config";
import os from "os";
import http from "http";
import express from "express";
import corsMiddleware from "./cors.js";
import cookieParser from "cookie-parser";
import { httpLogger } from "./httpLogger.js";
import { migrate } from "./migrate.js";
import authRoutes from "./routes/auth.js";
import profileRoutes from "./routes/profiles.js";
import serverRoutes from "./routes/servers.js";
import appRoutes from "./routes/apps.js";
import deviceRoutes from "./routes/device.js";
import adminRoutes from "./routes/admin.js";
import paymentRoutes from "./routes/payments.js";
import { handleNowPaymentsWebhook } from "./routes/nowpaymentsWebhook.js";

const PORT = Number(process.env.PORT) || 4000;
const HOST = process.env.HOST || "0.0.0.0";
const API_PREFIX = process.env.API_PREFIX || "/api";

const app = express();
app.use(corsMiddleware);
app.use(cookieParser());
app.use(httpLogger);
const webhookPath = `${API_PREFIX}/nowpayments-webhook`;
app.get(webhookPath, (req, res) => {
  console.log("[NOWPayments] GET /nowpayments-webhook", req.get("user-agent")?.slice(0, 40) || "");
  res.status(200).send("OK");
});
app.head(webhookPath, (req, res) => {
  console.log("[NOWPayments] HEAD /nowpayments-webhook");
  res.status(200).end();
});
app.post(
  webhookPath,
  express.raw({ type: () => true }),
  (req, res, next) => {
    console.log("[NOWPayments] POST /nowpayments-webhook received");
    next();
  },
  handleNowPaymentsWebhook
);
app.use(express.json({ limit: "15mb" }));

app.use(`${API_PREFIX}/auth`, authRoutes);
app.use(`${API_PREFIX}/profiles`, profileRoutes);
app.use(`${API_PREFIX}/servers`, serverRoutes);
app.use(`${API_PREFIX}/apps`, appRoutes);
app.use(`${API_PREFIX}/device`, deviceRoutes);
app.use(`${API_PREFIX}/payments`, paymentRoutes);
app.use(`${API_PREFIX}/admin`, adminRoutes);

// Ready only after migrate(); health returns 503 until then so Railway waits for DB
app.locals.ready = false;
app.get("/health", (_, res) => {
  if (!app.locals.ready) {
    return res.status(503).json({ ok: false, reason: "starting" });
  }
  res.json({ ok: true });
});

const httpServer = http.createServer(app);

// Debug: log server/connection errors (e.g. ECONNRESET, ECONNREFUSED from client proxy)
httpServer.on("error", (err) => {
  console.error("[Server] http server error:", err?.code || err?.message || err);
});
httpServer.on("clientError", (err, socket) => {
  console.error("[Server] clientError:", err?.code || err?.message, "socket writable:", socket?.writable);
});

// Debug: log uncaught errors so first-time login crashes are visible
process.on("uncaughtException", (err) => {
  console.error("[Server] uncaughtException:", err?.message || err);
  if (err?.stack) console.error(err.stack);
});
process.on("unhandledRejection", (reason, promise) => {
  console.error("[Server] unhandledRejection:", reason);
  if (reason && typeof reason === "object" && reason.stack) console.error(reason.stack);
});

function onListen() {
  console.log(`CMS API listening on http://localhost:${PORT}`);
  const ifaces = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name]) {
      if (iface.family === "IPv4" && !iface.internal) ips.push(iface.address);
    }
  }
  if (ips.length) {
    ips.forEach((ip) => console.log(`  (LAN: http://${ip}:${PORT})`));
  } else if (HOST === "0.0.0.0") {
    console.log(`  (LAN: bind 0.0.0.0 - no non-internal IPv4 found)`);
  }
}

async function start() {
  // Listen immediately so healthcheck can reach the process (avoids "service unavailable" on Railway)
  httpServer.listen(PORT, HOST, onListen);

  try {
    await migrate();
    app.locals.ready = true;
    console.log("Migrations complete; /health will now return 200.");
  } catch (err) {
    console.error("Startup migration failed:", err);
    process.exit(1);
  }
}

start();
