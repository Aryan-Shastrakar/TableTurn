import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { Pool } from "pg";
import { createClient } from "redis";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

const PORT = Number(process.env.PORT) || 5000;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const redisClient = createClient({
  url: process.env.REDIS_URL,
});

redisClient.on("error", (error) => {
  console.error("Redis client error:", error);
});

app.get("/health", async (_req, res) => {
  let database = "disconnected";
  let redis = "disconnected";

  try {
    await pool.query("SELECT 1");
    database = "connected";

    if (!redisClient.isReady) {
      throw new Error("Redis is not ready");
    }

    await redisClient.ping();
    redis = "connected";

    return res.status(200).json({
      status: "success",
      message: "TableTurn API is running",
      checks: {
        database,
        redis,
      },
      uptimeSeconds: Math.floor(process.uptime()),
      version: process.env.npm_package_version || "1.0.0",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Health check failed:", error);

    return res.status(503).json({
      status: "error",
      message: "One or more dependencies are unavailable",
      checks: {
        database,
        redis,
      },
      timestamp: new Date().toISOString(),
    });
  }
});

async function startServer() {
  try {
    await redisClient.connect();
    await pool.query("SELECT 1");

    app.listen(PORT, () => {
      console.log(`TableTurn API running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to connect to dependencies:", error);
    process.exit(1);
  }
}

startServer();
