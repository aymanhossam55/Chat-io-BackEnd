const express = require("express");
const dotenv = require("dotenv");
const globalError = require("./src/middlewares/errorMiddleware.js");
const morgan = require("morgan");
const ApiError = require("./src/utils/ApiError.js");
const cors = require("cors");
const cookieParser = require("cookie-parser");
dotenv.config();
const mongoose = require("mongoose");
const { rateLimit } = require("express-rate-limit");
const helmet = require("helmet");

const userRoutes = require("./src/routes/userRoutes");
const chatRoutes = require("./src/routes/chatRoutes.js");
const messageRoutes = require("./src/routes/messageRoutes.js");
const notificationRoutes = require("./src/routes/notificationRoute.js");

const app = express();

app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    database: mongoose.connection.readyState === 1 ? "connected" : "disconnected"
  });
});

app.get("/", (_req, res) => {
  res.status(200).json({
    status: "success",
    message: "Chat-io API",
    health: "/health",
    api: "/api"
  });
});

// middlewares
app.use(helmet({ crossOriginResourcePolicy: false }));
app.set("trust proxy", 1);
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false
}));
app.use("/api/user/login", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { status: "fail", message: "Too many login attempts. Try again later." }
}));
const allowedOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable("x-powered-by");
app.use(cors({
  origin: allowedOrigins.length ? allowedOrigins : false,
  credentials: true
}));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
=======
app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

// middlewares
const allowedOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable("x-powered-by");
app.use(cors({
  origin: allowedOrigins.length ? allowedOrigins : false,
  credentials: true
}));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
>>>>>>> fa44f9a (enhance project)
app.use(cookieParser());

if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
} else {
  app.use(morgan("combined"));
}

// mount Routes
app.use("/api/user", userRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/message", messageRoutes);
app.use('/api/notifications', notificationRoutes); 

// Handle errors
app.all("*", (req, res, next) => {
  next(new ApiError(`Can't find ${req.originalUrl} on this server!`, 404));
});

app.use(globalError);


module.exports = app;
