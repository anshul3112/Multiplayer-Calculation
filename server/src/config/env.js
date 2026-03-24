import dotenv from "dotenv";

dotenv.config();

const requiredVars = ["PORT", "MONGO_URI", "ACCESS_TOKEN_SECRET", "ACCESS_TOKEN_EXPIRY"];

for (const key of requiredVars) {
  if (!process.env[key]) {
    // Keep startup strict so missing env vars fail fast.
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

export const env = {
  port: Number(process.env.PORT) || 8000,
  mongoUri: process.env.MONGO_URI,
  accessTokenSecret: process.env.ACCESS_TOKEN_SECRET,
  accessTokenExpiry: process.env.ACCESS_TOKEN_EXPIRY,
  nodeEnv: process.env.NODE_ENV || "development",
};
