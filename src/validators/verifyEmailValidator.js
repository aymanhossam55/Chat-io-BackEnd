const { check } = require("express-validator");
const validatorMiddleware = require("../middlewares/validatorMiddleware");

exports.verifyEmailValidator = [
  check("email").trim().isEmail().normalizeEmail().withMessage("Valid email is required"),
  check("verificationCode")
    .exists()
    .trim()
    .matches(/^[A-F0-9]{6}$/)
    .withMessage("Verification code must be 6 characters"),
  validatorMiddleware
];
