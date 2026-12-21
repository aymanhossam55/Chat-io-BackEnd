const { check } = require("express-validator");
const validatorMiddleware = require("../middlewares/validatorMiddleware");

exports.createGroupChatValidator = [
  check("users.*")
    .notEmpty()
    .withMessage("users is empty")
    .isMongoId()
    .withMessage("invalid MongoId"),
  check("chatName").trim().notEmpty().withMessage("Group name is required").bail().isLength({ max: 80 }).withMessage("Group name is too long"),
  validatorMiddleware
];

exports.privateChatValidator = [
  check("userId").notEmpty().withMessage("userId is required").isMongoId().withMessage("invalid MongoId"),
  validatorMiddleware
];

exports.groupActionValidator = [
  check("chatId").notEmpty().isMongoId().withMessage("invalid chatId"),
  check("userId").notEmpty().isMongoId().withMessage("invalid userId"),
  validatorMiddleware
];

exports.renameGroupValidator = [
  check("chatId").notEmpty().isMongoId().withMessage("invalid chatId"),
  check("chatName").trim().notEmpty().isLength({ min: 1, max: 80 }).withMessage("chatName must be 1-80 characters"),
  validatorMiddleware
];
