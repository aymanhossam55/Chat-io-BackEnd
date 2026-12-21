const nodemailer = require("nodemailer");
const ApiError = require("./ApiError");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  },
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 10000
});

// send email to user
exports.sendMail = async (email, subject, message) => {
  transporter.sendMail(
    {
      from: process.env.EMAIL_USER,
      to: email,
      subject,
      html: message
    });
  } catch {
    throw new ApiError("Could not send email", 500);
  }
};
