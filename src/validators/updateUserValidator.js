const { check } = require("express-validator");
const validatorMiddleware = require("../middlewares/validatorMiddleware");

exports.updateUserValidator = [
  check("avatar")
    .optional()
    .isString()
    .withMessage("Avatar must be a string")
    .bail()
    .custom((value) => {
      if (value === "") return true;
      let parsed;
      try {
        parsed = new URL(value);
      } catch {
        throw new Error("Invalid avatar URL");
      }
      if (!["http:", "https:"].includes(parsed.protocol)) {
        throw new Error("Avatar URL must use http or https");
      }
      return true;
    }),
  validatorMiddleware
];
