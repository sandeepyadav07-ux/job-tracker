import request from "supertest";
import app from "../src/app.js";
import prisma from "../src/lib/prisma.js";

const PREFIX = "jest-";

function uniqueEmail(label) {
  const random = Math.random().toString(36).slice(2, 8);
  return `${PREFIX}${label}-${Date.now()}-${random}@example.test`;
}

// Registers a new user and returns their email, id and token
export async function createUser(label = "user") {
  const email = uniqueEmail(label);
  const password = "password123";
  const res = await request(app)
    .post("/api/auth/register")
    .send({ name: "Test User", email, password });

  return { email, password, id: res.body.user.id, token: res.body.token };
}

export function bearer(token) {
  return { Authorization: `Bearer ${token}` };
}

// Deletes every test user. Their applications are removed by cascade.
export async function cleanup() {
  await prisma.user.deleteMany({
    where: { email: { startsWith: PREFIX, endsWith: "@example.test" } },
  });
}

export async function disconnect() {
  await prisma.$disconnect();
}