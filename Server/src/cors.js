import cors from "cors";

const allowedOrigins = [
  "https://facebank.up.railway.app",
  "http://localhost:3000",
  "http://localhost:3001", // Vite dev server (see Client/vite.config.ts)
  "http://localhost:5173",
  "http://127.0.0.1:3001",
  "http://127.0.0.1:5173",
];

export const corsOptions = {
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    cb(new Error("Not allowed by CORS"));
  },
  credentials: true,
};

export default cors(corsOptions);
