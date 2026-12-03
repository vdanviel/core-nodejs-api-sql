import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import request from "supertest";
import express from "express";
import { errorHandler } from "../../src/middleware/errorHandler.js";

vi.mock("../../src/model/customer.js", () => ({
  Customer: {
    findOne: vi.fn(),
    create: vi.fn()
  }
}));

vi.mock("../../src/jobs/queue.js", () => ({
  emailQueue: {
    add: vi.fn()
  }
}));

import { Customer } from "../../src/model/customer.js";
import { emailQueue } from "../../src/jobs/queue.js";
import { customerRouter } from "../../src/router/customerRouter.js";

const app = express();
app.use(express.json());
app.use("/v1/customer", customerRouter);
app.use(errorHandler);

describe('/v1/customer/register', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    Customer.findOne.mockResolvedValue(null);
    Customer.create.mockImplementation(async (attributes) => ({
      get: () => ({ id: "customer-1", ...attributes })
    }));
    emailQueue.add.mockResolvedValue({ id: "welcome-job-1" });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('registers a customer with valid details', async () => {
    const email = `test-${Date.now()}@daosa.test`;

    const response = await request(app).post("/v1/customer/register")
    .send({
        name: "Test Customer",
        email,
        phone: "11987654321",
        password: "password"
    })
    .set("Content-type", "application/json");

    expect(response.status).toBe(200);
    expect(response.body).toEqual(expect.objectContaining({
      name: "Test Customer",
      email
    }));
    expect(response.body).not.toHaveProperty("password");
    expect(emailQueue.add).toHaveBeenCalledWith("send-welcome-email", {
      email,
      name: "Test Customer"
    });

  });

  it('returns a validation ApiError when the email is already registered', async () => {
    Customer.findOne.mockResolvedValue({ id: "existing-customer" });

    const response = await request(app)
      .post("/v1/customer/register")
      .send({
        name: "Test Customer",
        email: "existing@daosa.test",
        phone: "11987654321",
        password: "password"
      });

    expect(response.status).toBe(409);
    expect(response.body).toEqual(expect.objectContaining({
      type: "Validation",
      error: "Usuário já existe."
    }));
    expect(Customer.create).not.toHaveBeenCalled();
    expect(emailQueue.add).not.toHaveBeenCalled();
  });
});