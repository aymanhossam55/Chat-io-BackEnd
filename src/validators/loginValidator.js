const { check } = require("express-validator");
const validatorMiddleware = require("../middlewares/validatorMiddleware");

exports.loginValidator = [
  check("email").trim().notEmpty().isLength({ max: 254 }).withMessage("Email, username, or phone is required"),
  check("password")
    .notEmpty()
    .withMessage("Password is required")
    .isLength({ min: 8, max: 128 })
    .withMessage("Password must be at least 8 characters"),
  validatorMiddleware
];
