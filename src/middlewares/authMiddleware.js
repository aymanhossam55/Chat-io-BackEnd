const expressAsyncHandler = require("express-async-handler");
const User = require("../models/userModel");
const jwt = require("jsonwebtoken");

const authMiddleware = expressAsyncHandler(async (req, res, next) => {
  const authorization = req.get("authorization");
  const bearerToken =
    authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : null;
  const token = bearerToken || req.cookies?.token;
  if (!token) {
    return res.status(401).json({ message: "You are not authenticated" });
  }
  try {
    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(id);
    if (!user) {
      return res
        .clearCookie("token")
        .status(401)
        .json({ message: "User not found" });
    }
    req.user = user;
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        code: "TOKEN_EXPIRED",
        message: "Your session has expired. Please log in again"
      });
    }
    return res.status(401).json({
      code: "INVALID_TOKEN",
      message: "Invalid authentication token"
    });
  }
});

module.exports = authMiddleware;
