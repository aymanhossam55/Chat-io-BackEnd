const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

process.env.NODE_ENV = "test";
const app = require("../app");

test("GET /health returns service status", async () => {
  const response = await request(app).get("/health");

  assert.equal(response.status, 200);
  assert.equal(response.body.status, "ok");
  assert.ok(["connected", "disconnected"].includes(response.body.database));
});

test("unknown routes return a JSON 404", async () => {
  const response = await request(app).get("/api/does-not-exist");

  assert.equal(response.status, 404);
  assert.equal(response.body.status, "fail");
  assert.match(response.body.message, /Can't find/);
});

