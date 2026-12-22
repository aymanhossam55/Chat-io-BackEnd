const nodemailer = require("nodemailer");
const ApiError = require("./ApiError");

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: parseInt(process.env.SMTP_PORT || "465"),
  secure: (process.env.SMTP_SECURE || "true") === "true",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  },
  connectionTimeout: 15000,
  greetingTimeout: 15000,
  socketTimeout: 20000
});

// send email to user
exports.sendMail = async (email, subject, message) => {
  if (process.env.MAIL_PROVIDER === "brevo") {
    if (!process.env.BREVO_API_KEY) {
      throw new ApiError("BREVO_API_KEY is not configured", 500);
    }

    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        sender: {
          name: process.env.BREVO_SENDER_NAME || "Chat-io",
          email: process.env.BREVO_SENDER_EMAIL || "aymanhossam669@gmail.com"
        },
        to: [{ email }],
        subject,
        htmlContent: message
      })
    });

    if (!response.ok) {
      const result = await response.json().catch(() => null);
      throw new ApiError(
        result?.message || "The email provider could not send the email",
        502
      );
    }
    return;
  }

  if (process.env.MAIL_PROVIDER === "resend") {
    if (!process.env.RESEND_API_KEY) {
      throw new ApiError("RESEND_API_KEY is not configured", 500);
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "Chat-io <onboarding@resend.dev>",
        to: [email],
        subject,
        html: message
      })
    });

    if (!response.ok) {
      const result = await response.text();
      throw new ApiError(`Email provider error: ${result}`, 502);
    }
    return;
  }

  await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to: email,
    subject,
    html: message
  });
};
