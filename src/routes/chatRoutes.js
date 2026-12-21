const express = require("express");
const authMiddleware = require("../middlewares/authMiddleware");

const router = express.Router();

const {
  createPrivateChat,
  fetchPrivateChats,
  createGroupChat,
  renameGroup,
  removeFromGroup,
  addToGroup,
  fetchGroupChats
} = require("../controllers/chatController");
const { createGroupChatValidator, privateChatValidator, groupActionValidator, renameGroupValidator } = require("../validators/chatValidator");

router
  .route("/")
  .post(authMiddleware, privateChatValidator, createPrivateChat)
  .get(authMiddleware, fetchPrivateChats);

router
  .route("/group")
  .post(authMiddleware, createGroupChatValidator, createGroupChat)
  .get(authMiddleware, fetchGroupChats)
  .put(authMiddleware, renameGroupValidator, renameGroup);

router.route("/group-add").put(authMiddleware, groupActionValidator, addToGroup);
router.route("/group-remove").put(authMiddleware, groupActionValidator, removeFromGroup);

module.exports = router;
