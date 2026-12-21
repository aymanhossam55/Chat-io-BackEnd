const { check } = require("express-validator");
const validatorMiddleware = require("../middlewares/validatorMiddleware");

exports.loginValidator = [
  check("email").trim().notEmpty().isLength({ max: 254 }).withMessage("Email, username, or phone is required"),
  check("password").isLength({ min: 8, max: 128 }).withMessage("Password is required"),
  validatorMiddleware
];
