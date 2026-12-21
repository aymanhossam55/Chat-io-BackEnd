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
  updatePassword,
  resendVerification
} = require("../controllers/userController");
const router = express.Router();
const authMiddleware = require("../middlewares/authMiddleware");
const {
  forgotPasswordValidator
} = require("../validators/forgotPasswordValidator");
const { loginValidator } = require("../validators/loginValidator");
const { RegisterValidator } = require("../validators/RegisterValidator");
const { updatePasswordValidator } = require("../validators/updatePasswordValidator");
const { verifyEmailValidator } = require("../validators/verifyEmailValidator");
const { resetPasswordValidator } = require("../validators/resetPasswordValidator");
const { updateUserValidator } = require("../validators/updateUserValidator");
const { resendVerificationValidator } = require("../validators/resendVerificationValidator");

router.post("/register", RegisterValidator, register);
router.post("/login", loginValidator, login);
router.post("/forgot-password", forgotPasswordValidator, forgotPassword);
router.post("/verify", verifyEmailValidator, verifyEmail);
router.post("/resend-verification", resendVerificationValidator, resendVerification);
router.post("/reset-password/:resetToken", resetPasswordValidator, resetPassword);
router.get("/logout", authMiddleware, logout);

router.put("/change-password", authMiddleware,updatePasswordValidator ,updatePassword);


router
  .route("/")
  .put(authMiddleware, updateUserValidator, updateUser)
  .delete(authMiddleware, deleteUser)
  .get(authMiddleware, allUsers);

module.exports = router;
