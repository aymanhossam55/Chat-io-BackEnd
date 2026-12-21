const { check } = require("express-validator");
const validatorMiddleware = require("../middlewares/validatorMiddleware");

exports.messageValidator = [
  check("content").trim().notEmpty().withMessage("content is required").isLength({ max: 5000 }).withMessage("content is too long"),
  check("contentType").optional().isIn(["text", "image", "file", "audio", "video"]).withMessage("invalid contentType"),
  check("chatId")
    .notEmpty()
    .withMessage("chatId is required")
    .isMongoId()
    .withMessage("invalid chatId"),
  validatorMiddleware
];
