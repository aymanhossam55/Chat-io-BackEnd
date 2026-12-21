const expressAsyncHandler = require("express-async-handler");
const User = require("../models/userModel");
const jwt = require("jsonwebtoken");
const ApiError = require("../utils/ApiError");

const authMiddleware = expressAsyncHandler(async (req, res, next) => {
  const token = req.cookies.token || req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) {
    throw new ApiError("You are not authenticated", 401);
  }
  let id;
  try {
    ({ id } = jwt.verify(token, process.env.JWT_SECRET));
  } catch {
    throw new ApiError("Invalid or expired authentication token", 401);
  }
  const user = await User.findById(id);
  if (!user) {
    return res
      .clearCookie("token")
      .status(401)
      .json({ message: "User not found" });
  }
  req.user = user;
  next();
});

module.exports = authMiddleware;
