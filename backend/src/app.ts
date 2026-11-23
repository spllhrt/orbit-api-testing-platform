import "dotenv/config";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { errorHandler } from "./middleware/error-handler.js";
import authRoutes from "./modules/auth/auth.routes.js";
import requestExecutionRoutes from "./modules/request-execution/request-execution.routes.js";
import collectionsRoutes from "./modules/collections/collections.routes.js";

export const app = express();

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    credentials: true,
  }),
);
app.use(cookieParser());

app.get("/api/health", (_request, response) => {
  response.json({ success: true, message: "API server is running." });
});

app.use("/api/requests", requestExecutionRoutes);
app.use("/api/collections", collectionsRoutes);
app.use(express.json({ limit: "10kb" }));
app.use("/api/auth", authRoutes);

app.use((_request, response) => {
  response.status(404).json({
    success: false,
    error: { code: "NOT_FOUND", message: "The requested route was not found." },
  });
});

app.use(errorHandler);
