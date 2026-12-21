const { check } = require("express-validator");
const validatorMiddleware = require("../middlewares/validatorMiddleware");

exports.updateUserValidator = [
  check("name").optional().trim().isLength({ min: 2, max: 80 }).withMessage("Name must be 2-80 characters"),
  check("username").optional().trim().isLength({ min: 3, max: 30 }).matches(/^[a-zA-Z0-9_.-]+$/).withMessage("Invalid username"),
  check("email").optional().trim().isEmail().normalizeEmail().withMessage("Invalid email"),
  check("phone").optional().trim().matches(/^01[0125][0-9]{8}$/).withMessage("Invalid phone number"),
  validatorMiddleware
];
