const nodemailer = require("nodemailer");
const ApiError = require("./ApiError");

const MAIL_UNAVAILABLE_MESSAGE = "Email service is temporarily unavailable";

function createServiceUnavailableError(cause) {
  const err = new ApiError(MAIL_UNAVAILABLE_MESSAGE, 503);
  err.isOperational = true;
  if (cause) err.cause = cause;
  return err;
}

async function sendMail(to, subject, html) {
  const user = process.env.EMAIL_USER?.trim();
  const pass = process.env.EMAIL_PASS?.trim();

  if (!user || !pass) {
    throw createServiceUnavailableError();
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000
  });

  try {
    return await transporter.sendMail({
      from: `"Chat-io" <${user}>`,
      to,
      subject,
      html
    });
  } catch (error) {
    throw createServiceUnavailableError(error);
  }
}

module.exports = { sendMail };
