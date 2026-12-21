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
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.error("Email service configuration error: EMAIL_USER or EMAIL_PASS is missing");
    throw new ApiError("Email service is temporarily unavailable", 503);
  }

  try {
    const transporter = createTransporter();
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject,
      html: message
<<<<<<< HEAD
    },
    (err, info) => {
      if (err) {
        throw new ApiError(err.message, 500);
      }
    }
  );
>>>>>>> parent of fa44f9a (enhance project)
=======
    });
  } catch (err) {
    throw new ApiError("Could not send email", 500);
  }
>>>>>>> fa44f9a (enhance project)
};
