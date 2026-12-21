const nodemailer = require("nodemailer");
const ApiError = require("./ApiError");

const createTransporter = () => nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: String(process.env.EMAIL_USER || "").trim(),
    pass: String(process.env.EMAIL_PASS || "").replace(/\s/g, "")
  },
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 10000
});

// send email to user
exports.sendMail = async (email, subject, message) => {
<<<<<<< HEAD
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.error("Email service configuration error: EMAIL_USER or EMAIL_PASS is missing");
    throw new ApiError("Email service is temporarily unavailable", 503);
  }

  try {
    const transporter = createTransporter();
    await transporter.sendMail({
      from: String(process.env.EMAIL_USER).trim(),
      to: email,
      subject,
      html: message
    });
  } catch (error) {
    console.error("Email delivery failed:", {
      code: error.code || null,
      command: error.command || null
    });

    if (error.code === "EAUTH") {
      throw new ApiError(
        "Email service authentication failed. Please use a valid Gmail App Password",
        503
      );
    }

    throw new ApiError("Email service is temporarily unavailable", 503);
  }
=======
  transporter.sendMail(
    {
      from: process.env.EMAIL_USER,
      to: email,
      subject,
      html: message
    },
    (err, info) => {
      if (err) {
        throw new ApiError(err.message, 500);
      }
    }
  );
>>>>>>> parent of fa44f9a (enhance project)
};
