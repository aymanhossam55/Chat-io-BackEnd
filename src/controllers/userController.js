const User = require("../models/userModel");
const bcrypt = require("bcryptjs");
const expressAsyncHandler = require("express-async-handler");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { sendMail } = require("../utils/Mailer");
const ApiError = require("../utils/ApiError");
const cloudinary = require("../config/cloudinary");

const sanitizeUser = (userDoc) => {
  const userInfo = { ...userDoc._doc };
  delete userInfo.password;
  delete userInfo.verificationCode;
  delete userInfo.isVerified;
  delete userInfo.resetToken;
  delete userInfo.resetTokenExpire;
  return userInfo;
};

const uploadBufferToCloudinary = (buffer, folder = "avatars") =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder },
      (error, result) => {
        if (error) {
          return reject(error);
        }
        resolve(result);
      }
    );
    stream.end(buffer);
  });

//api/user/?search=keyword
exports.allUsers = expressAsyncHandler(async (req, res) => {
  //req.query.search this like useParams

  let filter = {
    _id: { $ne: req.user._id }
  };
  const { search } = req.query;
  if (search) {
    filter = {
      ...filter,
      $or: [
        //option "i" to make it case insensitive
        { username: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { phone: { $regex: search, $options: "i" } }
      ]
    };
  }

  const users = await User.find(filter).select(
    "-password -verificationCode -isVerified -resetToken -resetTokenExpire"
  );
  res.json(users);
});

// Register a new user
exports.register = async (req, res) => {
  const { username, email, password, phone, name } = req.body;

  try {
    // Check if the user already exists
    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
      return res.status(400).json({ message: "email already exists" });
    }
    const existingPhone = await User.findOne({ phone });
    if (existingPhone) {
      return res.status(400).json({ message: "phone already exists" });
    }
    const existingUsername = await User.findOne({ username });
    if (existingUsername) {
      return res.status(400).json({ message: "username already exists" });
    }

    // Hash the password
    const salt = await bcrypt.genSalt(parseInt(process.env.SALT));
    const hashedPassword = await bcrypt.hash(password, salt);

    // Generate verification code
    const verificationCode = crypto
      .randomBytes(3)
      .toString("hex")
      .toUpperCase(); // 6-character verification code

    // Create new user
    const newUser = new User({
      name,
      username,
      email,
      password: hashedPassword,
      phone,
      verificationCode,
      isVerified: false
    });

    await newUser.save();

    const subject = "Verify your Email";
    const message = `Your verification code is: ${verificationCode}`;

    await sendMail(email, subject, message);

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
    res.status(500).json({ error: error.message });
  }
};

// Login user
exports.login = async (req, res) => {
  const { email, password } = req.body;
  const loginIdentity = email?.trim().toLowerCase();

  try {
    const user = await User.findOne({
      $or: [
        { email: loginIdentity },
        { username: loginIdentity },
        { phone: loginIdentity }
      ]
    });
    if (!user) {
      return res.status(400).json({ message: "User not found" });
    }

    if (!user.isVerified) {
      return res.status(400).json({ message: "Verify your email" });
    }

    // Compare password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res
        .status(400)
        .json({ message: "The email or password entered is incorrect." });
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
    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      maxAge: Number(process.env.COOKIE_EXPIRE || 2592000000),
      path: "/"
    };
    res
      .cookie("token", token, cookieOptions)
      .json({
        status: "success",
        message: "Login successful",
        token,
        user: others
      });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Verify email
exports.verifyEmail = async (req, res) => {
  const { email, verificationCode } = req.body;

  try {
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: "User not found" });
    }
    if (user.isVerified) {
      return res.status(400).json({ message: "User already verified" });
    }

    if (user.verificationCode !== verificationCode) {
      return res.status(400).json({ message: "Invalid verification code" });
    }

    user.isVerified = true;
    user.verificationCode = null;
    await user.save();

    res.json({ message: "Email verified successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
// delete user
exports.deleteUser = expressAsyncHandler(async (req, res) => {
  const user = await User.findByIdAndDelete(req.user._id);
  if (user) {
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
    email: username
  });
  if (!user) {
    throw new ApiError("User not found", 404);
  }
  // send email to user
  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
    expiresIn: Date.now() + eval(process.env.RESET_TOKEN_EXPIRE)
  });
  user.resetToken = token;
  user.resetTokenExpire = Date.now() + eval(process.env.RESET_TOKEN_EXPIRE);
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
  const decoded = jwt.verify(resetToken, process.env.JWT_SECRET);
  const user = await User.findById(decoded.id);
  if (!user) {
    throw new ApiError("User not found", 404);
  }
  const salt = await bcrypt.genSalt(parseInt(process.env.SALT));
  const hashedPassword = await bcrypt.hash(password, salt);
  user.password = hashedPassword;
  user.resetToken = "";
  user.resetTokenExpire = "";
  await user.save();
  res.json({ message: "Password reset successful" });
});

// Update user info
exports.updateUser = expressAsyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { name, username, email, phone, avatar } = req.body;

  const updateFields = {};
  if (name !== undefined) updateFields.name = name;
  if (username !== undefined) updateFields.username = username;
  if (email !== undefined) updateFields.email = email;
  if (phone !== undefined) updateFields.phone = phone;
  if (avatar !== undefined) updateFields.avatar = avatar;

  if (Object.keys(updateFields).length === 0) {
    throw new ApiError("No valid fields provided to update", 400);
  }

  // Find the user by ID and update the fields
  const updatedUser = await User.findByIdAndUpdate(userId, updateFields, {
    new: true,
    runValidators: true
  });

  if (!updatedUser) {
    return res.status(404).json({ message: "User not found" });
  }

  res.json({
    message: "User info updated successfully",
    user: sanitizeUser(updatedUser)
  });
});

// Upload user avatar to Cloudinary
exports.uploadUserAvatar = expressAsyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError("Please provide an avatar image file", 400);
  }

  if (
    !process.env.CLOUDINARY_CLOUD_NAME ||
    !process.env.CLOUDINARY_API_KEY ||
    !process.env.CLOUDINARY_API_SECRET
  ) {
    throw new ApiError("Cloudinary environment variables are not configured", 500);
  }

  const result = await uploadBufferToCloudinary(req.file.buffer, "avatars");

  const updatedUser = await User.findByIdAndUpdate(
    req.user._id,
    { avatar: result.secure_url },
    { new: true, runValidators: true }
  );

  if (!updatedUser) {
    return res.status(404).json({ message: "User not found" });
  }

  res.status(200).json({ user: sanitizeUser(updatedUser) });
});


// Update user password
exports.updatePassword = expressAsyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  const userId = req.user._id;

  // Find the user
  const user = await User.findById(userId);
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  // Check if the old password is correct
  const isMatch = await bcrypt.compare(oldPassword, user.password);
  if (!isMatch) {
    return res.status(400).json({ message: "Old password is incorrect" });
  }

  // Hash the new password and update
  const salt = await bcrypt.genSalt(parseInt(process.env.SALT));
  const hashedPassword = await bcrypt.hash(newPassword, salt);
  user.password = hashedPassword;
  await user.save();

  res.json({ message: "Password updated successfully" });
});

// Save Last Seen visibility
exports.updateLastSeenVisibility = expressAsyncHandler(async (req, res) => {
  const { lastSeenVisibility } = req.body;
  if (!["everyone", "nobody", "contacts"].includes(lastSeenVisibility)) {
    throw new ApiError(
      "lastSeenVisibility must be everyone, nobody, or contacts",
      400
    );
  }

  req.user.lastSeenVisibility = lastSeenVisibility;
  await req.user.save();

  res.status(200).json({
    status: "success",
    lastSeenVisibility: req.user.lastSeenVisibility
  });
});


// Logout Controller
exports.logout = expressAsyncHandler(async (req, res) => {
  req.user.isOnline = false;
  req.user.lastSeen = new Date();
  await req.user.save();
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    path: "/"
  });
  res.status(200).json({
    status: "success",
    message: "Logged out successfully"
  });
});
