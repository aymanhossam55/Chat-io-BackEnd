const { check } = require("express-validator");
const validatorMiddleware = require("../middlewares/validatorMiddleware");

exports.forgotPasswordValidator = [
  check("username")
    .trim()
    .notEmpty()
    .withMessage("Email is required")
    .bail()
    .isEmail()
    .normalizeEmail()
    .withMessage("Please enter a valid email address"),
  validatorMiddleware
];
