const test = require("node:test");
const assert = require("node:assert/strict");

test("sendMail returns a service-unavailable error when SMTP credentials are missing", async () => {
  const previousUser = process.env.EMAIL_USER;
  const previousPass = process.env.EMAIL_PASS;
  delete process.env.EMAIL_USER;
  delete process.env.EMAIL_PASS;

  try {
    const { sendMail } = require("../src/utils/Mailer");
    await assert.rejects(
      () => sendMail("test@example.com", "Test", "<p>Test</p>"),
      (error) => error.statusCode === 503 && error.message === "Email service is temporarily unavailable"
    );
  } finally {
    if (previousUser === undefined) delete process.env.EMAIL_USER;
    else process.env.EMAIL_USER = previousUser;
    if (previousPass === undefined) delete process.env.EMAIL_PASS;
    else process.env.EMAIL_PASS = previousPass;
  }
});
