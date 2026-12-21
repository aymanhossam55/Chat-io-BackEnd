const { check } = require("express-validator");
const validatorMiddleware = require("../middlewares/validatorMiddleware");

exports.resendVerificationValidator = [
  check("email").trim().isEmail().normalizeEmail().withMessage("Valid email is required"),
  validatorMiddleware
];
