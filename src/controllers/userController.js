const User = require("../models/userModel");
const bcrypt = require("bcryptjs");
const expressAsyncHandler = require("express-async-handler");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { sendMail } = require("../utils/Mailer");
const ApiError = require("../utils/ApiError");
const Chat = require("../models/chatModel");
const Message = require("../models/messageModel");
const Notification = require("../models/notificationModel");

//api/user/?search=keyword
exports.allUsers = expressAsyncHandler(async (req, res) => {
  //req.query.search this like useParams

  let filter = {
    _id: { $ne: req.user._id }
  };
  const { search } = req.query;
  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter = {
      ...filter,
      $or: [
        //option "i" to make it case insensitive
        { username: { $regex: escapedSearch, $options: "i" } },
        { email: { $regex: escapedSearch, $options: "i" } },
        { phone: { $regex: escapedSearch, $options: "i" } }
      ]
    };
  }

  const users = await User.find(filter)
    .limit(50)
    .select(
    "-password -verificationCode -isVerified -resetToken -resetTokenExpire"
  );
  res.json(users);
});

// Register a new user
exports.register = async (req, res) => {
  const { username, email, password, phone, name } = req.body;
  const normalizedEmail = email.toLowerCase().trim();
  const normalizedUsername = username.toLowerCase().trim();
  const normalizedPhone = phone.trim();

  try {
    const existingEmail = await User.findOne({ email: normalizedEmail });
    if (existingEmail) {
      return res.status(409).json({
        status: "fail",
        message: "Email is already registered",
        errors: [{ field: "email", message: "Email is already registered" }]
      });
    }
    const existingPhone = await User.findOne({ phone: normalizedPhone });
    if (existingPhone) {
      return res.status(409).json({
        status: "fail",
        message: "Phone number is already registered",
        errors: [{ field: "phone", message: "Phone number is already registered" }]
      });
    }
    const existingUsername = await User.findOne({ username: normalizedUsername });
    if (existingUsername) {
      return res.status(409).json({
        status: "fail",
        message: "Username is already taken",
        errors: [{ field: "username", message: "Username is already taken" }]
      });
    }

    // Hash the password
    const saltRounds = Number(process.env.SALT_ROUNDS) || 12;
    const salt = await bcrypt.genSalt(saltRounds);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Generate verification code
    const verificationCode = crypto
      .randomBytes(3)
      .toString("hex")
      .toUpperCase(); // 6-character verification code

    // Create new user
    const newUser = new User({
      name,
      username: normalizedUsername,
      email: normalizedEmail,
      password: hashedPassword,
      phone: normalizedPhone,
      verificationCode,
      verificationCodeExpires: new Date(Date.now() + 15 * 60 * 1000),
      isVerified: false
    });

    await newUser.save();

    const subject = "Verify your Email";
    const message = `<p>Your verification code is:</p><h2>${verificationCode}</h2><p>This code expires in 15 minutes.</p>`;

    try {
      await sendMail(email, subject, message);
    } catch (mailError) {
      await User.findByIdAndDelete(newUser._id);
      throw mailError;
    }

    delete newUser._doc.password;
    delete newUser._doc.verificationCode;
    delete newUser._doc.isVerified;
    delete newUser._doc.resetToken;
    delete newUser._doc.resetTokenExpire;
    res.status(201).json({
      message:
        "User registered successfully, check your email for verification code",
      user: newUser._doc
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      status: error.statusCode && error.statusCode < 500 ? "fail" : "error",
      message: process.env.NODE_ENV === "production" && !error.statusCode
        ? "Internal server error"
        : error.message
    });
  }
};

// Login user
exports.login = async (req, res) => {
  const { email, password } = req.body;

  try {
    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({
      $or: [{ email: normalizedEmail }, { username: normalizedEmail }, { phone: normalizedEmail }]
    }).select("+password");
    if (!user) {
      return res.status(401).json({ status: "fail", message: "The email or password entered is incorrect." });
    }

    if (!user.isVerified) {
      return res.status(403).json({ status: "fail", message: "Verify your email before signing in." });
    }

    // Compare password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res
        .status(401)
        .json({ status: "fail", message: "The email or password entered is incorrect." });
    }

    // Generate JWT token
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRE
    });
    const others = { ...user._doc };
    delete others.password;
    delete others.resetToken;
    delete others.resetTokenExpire;
    delete others.verificationCode;
    delete others.isVerified;
    res
      .cookie("token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
        maxAge: Number(process.env.COOKIE_EXPIRE) || 30 * 24 * 60 * 60 * 1000
      })
      .json({ message: "Login successful", user: others });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      status: error.statusCode && error.statusCode < 500 ? "fail" : "error",
      message: process.env.NODE_ENV === "production" && !error.statusCode
        ? "Internal server error"
        : error.message
    });
  }
};

// Verify email
exports.verifyEmail = async (req, res) => {
  const { email, verificationCode } = req.body;

  try {
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select("+verificationCode +verificationCodeExpires");
    if (!user) {
      return res.status(400).json({ message: "User not found" });
    }
    if (user.isVerified) {
      return res.status(400).json({ message: "User already verified" });
    }

    if (!user.verificationCodeExpires || user.verificationCodeExpires <= new Date()) {
      return res.status(400).json({ status: "fail", message: "Verification code expired" });
    }

    const providedCode = Buffer.from(String(verificationCode));
    const storedCode = Buffer.from(String(user.verificationCode));
    const isValid = providedCode.length === storedCode.length &&
      crypto.timingSafeEqual(providedCode, storedCode);
    if (!isValid) {
      return res.status(400).json({ status: "fail", message: "Invalid verification code" });
    }

    user.isVerified = true;
    user.verificationCode = null;
    user.verificationCodeExpires = null;
    await user.save();

    res.json({ status: "success", message: "Email verified successfully" });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      status: error.statusCode && error.statusCode < 500 ? "fail" : "error",
      message: process.env.NODE_ENV === "production" && !error.statusCode
        ? "Internal server error"
        : error.message
    });
  }
};

exports.resendVerification = expressAsyncHandler(async (req, res) => {
  const email = String(req.body.email || "").toLowerCase().trim();
  const user = await User.findOne({ email }).select("+verificationCode");
  if (!user) {
    throw new ApiError("User not found", 404);
  }
  if (user.isVerified) {
    throw new ApiError("User already verified", 400);
  }

  const verificationCode = crypto.randomBytes(3).toString("hex").toUpperCase();
  user.verificationCode = verificationCode;
  user.verificationCodeExpires = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();

  await sendMail(
    user.email,
    "Verify your Email",
    `<p>Your verification code is:</p><h2>${verificationCode}</h2><p>This code expires in 15 minutes.</p>`
  );
  res.json({ status: "success", message: "Verification code sent" });
});
// delete user
exports.deleteUser = expressAsyncHandler(async (req, res) => {
  const user = await User.findByIdAndDelete(req.user._id);
  if (user) {
    await Promise.all([
      Chat.updateMany({ usersRef: req.user._id }, { $pull: { usersRef: req.user._id } }),
      Message.deleteMany({ sender: req.user._id }),
      Notification.deleteMany({
        $or: [{ sender: req.user._id }, { receiver: req.user._id }]
      })
    ]);
    res
      .clearCookie("token")
      .status(200)
      .json({ message: "User deleted successfully" });
  } else {
    res.status(404).json({ message: "User not found" });
  }
});

exports.forgotPassword = expressAsyncHandler(async (req, res, next) => {
  const { username } = req.body;

  const user = await User.findOne({
    email: String(username).toLowerCase().trim()
  });
  if (!user) {
    return res.json({
      status: "success",
      message: "If the email exists, a password reset link has been sent"
    });
  }
  // send email to user
  const resetLifetimeSeconds = Number(process.env.RESET_TOKEN_EXPIRE) || 3600;
  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
    expiresIn: resetLifetimeSeconds
  });
  user.resetToken = token;
  user.resetTokenExpire = new Date(Date.now() + resetLifetimeSeconds * 1000);
  await user.save();
  const subject = "Password Reset";
  const message = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6;">
      <h2 style="color: #333;">Password Reset</h2>
      <p>Dear ${user.username},</p>
      <p>You requested a password reset. Please click the link below to reset your password:</p>
      <a href="${process.env.CLIENT_URL}/reset-password/${user.resetToken}" style="color: #1a73e8;">Reset Password</a>
      <p>If you did not request this, please ignore this email.</p>
      <p>Thank you,</p>
      <p>Geeks3am</p>
    </div>
  `;
  await sendMail(user.email, subject, message);
  res.json({ message: "Email sent to user" });
});

exports.resetPassword = expressAsyncHandler(async (req, res) => {
  const { password } = req.body;
  const { resetToken } = req.params;
  if (!resetToken) {
    throw new ApiError("Invalid token", 400);
  }
  let decoded;
  try {
    decoded = jwt.verify(resetToken, process.env.JWT_SECRET);
  } catch {
    throw new ApiError("Invalid or expired reset token", 400);
  }
  const user = await User.findById(decoded.id);
  if (!user) {
    throw new ApiError("User not found", 404);
  }
  if (user.resetToken !== resetToken || !user.resetTokenExpire || user.resetTokenExpire <= new Date()) {
    throw new ApiError("Invalid or expired reset token", 400);
  }
  const saltRounds = Number(process.env.SALT_ROUNDS) || 12;
  const salt = await bcrypt.genSalt(saltRounds);
  const hashedPassword = await bcrypt.hash(password, salt);
  user.password = hashedPassword;
  user.resetToken = "";
  user.resetTokenExpire = null;
  await user.save();
  res.json({ message: "Password reset successful" });
});

// Update user info
exports.updateUser = expressAsyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { name, username, email, phone } = req.body;

  // Find the user by ID and update the fields
  const normalized = {
    name: name?.trim(),
    username: username?.toLowerCase().trim(),
    email: email?.toLowerCase().trim(),
    phone: phone?.trim()
  };
  const updatedUser = await User.findByIdAndUpdate(
    userId,
    normalized,
    { new: true, runValidators: true }
  );

  if (!updatedUser) {
    return res.status(404).json({ message: "User not found" });
  }

  const userInfo = { ...updatedUser._doc };
  delete userInfo.password;
  delete userInfo.verificationCode;
  delete userInfo.isVerified;
  delete userInfo.resetToken;
  delete userInfo.resetTokenExpire;
  res.json({ message: "User info updated successfully", user: userInfo });
});


// Update user password
exports.updatePassword = expressAsyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  const userId = req.user._id;

  // Find the user
  const user = await User.findById(userId).select("+password");
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  // Check if the old password is correct
  const isMatch = await bcrypt.compare(oldPassword, user.password);
  if (!isMatch) {
    return res.status(400).json({ message: "Old password is incorrect" });
  }
  const isSamePassword = await bcrypt.compare(newPassword, user.password);
  if (isSamePassword) {
    throw new ApiError("New password must be different from the old password", 400);
  }

  // Hash the new password and update
  const saltRounds = Number(process.env.SALT_ROUNDS) || 12;
  const salt = await bcrypt.genSalt(saltRounds);
  const hashedPassword = await bcrypt.hash(newPassword, salt);
  user.password = hashedPassword;
  await user.save();

  res.json({ message: "Password updated successfully" });
});


// Logout Controller
exports.logout = expressAsyncHandler((req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax"
  });
  res.status(200).json({
    status: "success",
    message: "Logged out successfully"
  });
});
