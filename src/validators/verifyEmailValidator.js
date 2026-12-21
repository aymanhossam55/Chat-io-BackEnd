const { check } = require("express-validator");
const validatorMiddleware = require("../middlewares/validatorMiddleware");

exports.verifyEmailValidator = [
  check("email").trim().notEmpty().withMessage("Email is required").bail().isEmail().normalizeEmail().withMessage("Please enter a valid email address"),
  check("verificationCode")
    .exists().withMessage("Verification code is required")
    .bail()
    .trim()
    .matches(/^[A-F0-9]{6}$/)
    .withMessage("Verification code must be 6 characters"),
  validatorMiddleware
];
