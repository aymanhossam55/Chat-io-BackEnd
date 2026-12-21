const { check } = require("express-validator");
const validatorMiddleware = require("../middlewares/validatorMiddleware");

exports.updateUserValidator = [
  check("name").optional().trim().isLength({ min: 2, max: 80 }).withMessage("Full name must be between 2 and 80 characters"),
  check("username").optional().trim().isLength({ min: 3, max: 30 }).matches(/^[a-zA-Z0-9_.-]+$/).withMessage("Username can contain only letters, numbers, dots, underscores, and hyphens"),
  check("email").optional().trim().isEmail().normalizeEmail().withMessage("Please enter a valid email address"),
  check("phone").optional().trim().matches(/^01[0125][0-9]{8}$/).withMessage("Please enter a valid Egyptian phone number"),
  validatorMiddleware
];
