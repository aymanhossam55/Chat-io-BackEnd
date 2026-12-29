const express = require("express");
const {
  register,
  login,
  allUsers,
  deleteUser,
  forgotPassword,
  resetPassword,
  verifyEmail,
  logout,
  updateUser,
  uploadUserAvatar,
  updatePassword,
  updateLastSeenVisibility
} = require("../controllers/userController");
const router = express.Router();
const authMiddleware = require("../middlewares/authMiddleware");
const { uploadAvatar } = require("../middlewares/uploadMiddleware");
const {
  forgotPasswordValidator
} = require("../validators/forgotPasswordValidator");
const { loginValidator } = require("../validators/loginValidator");
const { RegisterValidator } = require("../validators/RegisterValidator");
const { updatePasswordValidator } = require("../validators/updatePasswordValidator");
const { updateUserValidator } = require("../validators/updateUserValidator");

router.post("/register", RegisterValidator, register);
router.post("/login", loginValidator, login);
router.post("/forgot-password", forgotPasswordValidator, forgotPassword);
router.post("/verify", verifyEmail);
router.post("/reset-password/:resetToken", resetPassword);
router.get("/logout", authMiddleware, logout);

router.put("/change-password", authMiddleware,updatePasswordValidator ,updatePassword);
router.put("/last-seen", authMiddleware, updateLastSeenVisibility);
router.post("/avatar", authMiddleware, uploadAvatar, uploadUserAvatar);


router
  .route("/")
  .put(authMiddleware, updateUserValidator, updateUser)
  .delete(authMiddleware, deleteUser)
  .get(authMiddleware, allUsers);

module.exports = router;
