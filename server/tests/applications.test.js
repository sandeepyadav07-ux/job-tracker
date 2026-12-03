import request from "supertest";
import app from "../src/app.js";
import { cleanup, createUser, bearer, disconnect } from "./helpers.js";

let alice;
let bob;
let appId;

beforeAll(async () => {
  alice = await createUser("alice");
  bob = await createUser("bob");
});

afterAll(async () => {
  await cleanup();
  await disconnect();
});

// These tests run in order: each one builds on the previous one
describe("applications (owner)", () => {
  test("rejects requests without a token", async () => {
    const res = await request(app).get("/api/applications");
    expect(res.status).toBe(401);
  });

  test("creates an application", async () => {
    const res = await request(app)
      .post("/api/applications")
      .set(bearer(alice.token))
      .send({ company: "Google", role: "SDE-1", status: "APPLIED" });

    expect(res.status).toBe(201);
    expect(res.body.application.status).toBe("APPLIED");
    expect(res.body.application.position).toBe(0);
    appId = res.body.application.id;
  });

  test("rejects an empty company and an invalid status", async () => {
    const empty = await request(app)
      .post("/api/applications")
      .set(bearer(alice.token))
      .send({ company: "", role: "SDE" });
    expect(empty.status).toBe(400);

    const badStatus = await request(app)
      .post("/api/applications")
      .set(bearer(alice.token))
      .send({ company: "Acme", role: "SDE", status: "HIRED" });
    expect(badStatus.status).toBe(400);
  });

  test("lists the application", async () => {
    const res = await request(app)
      .get("/api/applications")
      .set(bearer(alice.token));
    expect(res.status).toBe(200);
    expect(res.body.applications).toHaveLength(1);
  });

  test("records a history row on creation", async () => {
    const res = await request(app)
      .get(`/api/applications/${appId}/history`)
      .set(bearer(alice.token));
    expect(res.status).toBe(200);
    expect(res.body.history).toHaveLength(1);
    expect(res.body.history[0].oldStatus).toBeNull();
    expect(res.body.history[0].newStatus).toBe("APPLIED");
  });

  test("moves the card and records the move", async () => {
    const move = await request(app)
      .patch(`/api/applications/${appId}/status`)
      .set(bearer(alice.token))
      .send({ status: "INTERVIEW", position: 0 });
    expect(move.status).toBe(200);
    expect(move.body.application.status).toBe("INTERVIEW");

    const history = await request(app)
      .get(`/api/applications/${appId}/history`)
      .set(bearer(alice.token));
    expect(history.body.history).toHaveLength(2);
    expect(history.body.history[0].oldStatus).toBe("APPLIED");
    expect(history.body.history[0].newStatus).toBe("INTERVIEW");
  });

  test("edits the notes", async () => {
    const res = await request(app)
      .put(`/api/applications/${appId}`)
      .set(bearer(alice.token))
      .send({ notes: "Referred by a friend" });
    expect(res.status).toBe(200);
    expect(res.body.application.notes).toBe("Referred by a friend");
  });

  test("logs an interview round", async () => {
    const res = await request(app)
      .post(`/api/applications/${appId}/interviews`)
      .set(bearer(alice.token))
      .send({ round: 1, type: "TECHNICAL", feedback: "Went well" });
    expect(res.status).toBe(201);
  });
});

describe("ownership: Bob cannot touch Alice's data", () => {
  test("does not see Alice's applications in his list", async () => {
    const res = await request(app)
      .get("/api/applications")
      .set(bearer(bob.token));
    expect(res.status).toBe(200);
    expect(res.body.applications).toHaveLength(0);
  });

  test("cannot read her history", async () => {
    const res = await request(app)
      .get(`/api/applications/${appId}/history`)
      .set(bearer(bob.token));
    expect(res.status).toBe(404);
  });

  test("cannot edit her application", async () => {
    const res = await request(app)
      .put(`/api/applications/${appId}`)
      .set(bearer(bob.token))
      .send({ notes: "hacked" });
    expect(res.status).toBe(404);
  });

  test("cannot move her application", async () => {
    const res = await request(app)
      .patch(`/api/applications/${appId}/status`)
      .set(bearer(bob.token))
      .send({ status: "REJECTED", position: 0 });
    expect(res.status).toBe(404);
  });

  test("cannot add an interview to it", async () => {
    const res = await request(app)
      .post(`/api/applications/${appId}/interviews`)
      .set(bearer(bob.token))
      .send({ round: 2, type: "HR" });
    expect(res.status).toBe(404);
  });

  test("cannot delete her application", async () => {
    const res = await request(app)
      .delete(`/api/applications/${appId}`)
      .set(bearer(bob.token));
    expect(res.status).toBe(404);
  });

  test("her application is unchanged", async () => {
    const res = await request(app)
      .get("/api/applications")
      .set(bearer(alice.token));
    expect(res.body.applications[0].status).toBe("INTERVIEW");
    expect(res.body.applications[0].notes).toBe("Referred by a friend");
  });
});

describe("delete", () => {
  test("Alice can delete her own application", async () => {
    const res = await request(app)
      .delete(`/api/applications/${appId}`)
      .set(bearer(alice.token));
    expect(res.status).toBe(200);
  });
});