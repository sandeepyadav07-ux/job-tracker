import request from "supertest";
import app from "../src/app.js";
import { cleanup, createUser, bearer, disconnect } from "./helpers.js";

let user;

beforeAll(async () => {
  user = await createUser("auth");
});

afterAll(async () => {
  await cleanup();
  await disconnect();
});

describe("POST /api/auth/register", () => {
  test("creates a user and never returns the password hash", async () => {
    const other = await createUser("register");
    expect(typeof other.token).toBe("string");

    const res = await request(app)
      .get("/api/auth/me")
      .set(bearer(other.token));
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(other.email);
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  test("rejects a duplicate email with 409", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Copy", email: user.email, password: "password123" });
    expect(res.status).toBe(409);
  });

  test("rejects a short password with 400", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Weak", email: "jest-weak@example.test", password: "123" });
    expect(res.status).toBe(400);
  });
});

describe("POST /api/auth/login", () => {
  test("logs in with the right password", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: user.email, password: user.password });
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe("string");
  });

  test("rejects a wrong password with 401", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: user.email, password: "wrong-password" });
    expect(res.status).toBe(401);
  });

  test("gives the same error for an unknown email", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.test", password: "password123" });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Invalid email or password");
  });
});

describe("GET /api/auth/me", () => {
  test("needs a token", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  test("rejects a fake token", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set(bearer("not-a-real-token"));
    expect(res.status).toBe(401);
  });
});