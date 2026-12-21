const { check } = require("express-validator");
const validatorMiddleware = require("../middlewares/validatorMiddleware");

exports.messageValidator = [
  check("content").trim().notEmpty().withMessage("Message cannot be empty").bail().isLength({ max: 5000 }).withMessage("Message is too long"),
  check("contentType").optional().isIn(["text", "image", "file", "audio", "video"]).withMessage("Unsupported message type"),
  check("chatId")
    .notEmpty()
    .withMessage("chatId is required")
    .isMongoId()
    .withMessage("invalid chatId"),
  validatorMiddleware
];
