import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorHandler } from "../../src/middleware/errorHandler.js";

describe("errorHandler", () => {
    beforeEach(() => {
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllEnvs();
    });

    const makeResponse = () => ({
        status: vi.fn(function() { return this; }),
        json: vi.fn()
    });

    it("retorna o status e a mensagem do erro", () => {
        const error = Object.assign(new Error("Validation failed"), {
            name: "ValidationError",
            status: 400
        });
        const response = makeResponse();

        errorHandler(error, { originalUrl: "/test", method: "GET" }, response);

        expect(response.status).toHaveBeenCalledWith(400);
        expect(response.json).toHaveBeenCalledWith(expect.objectContaining({
            type: "ValidationError",
            error: "Validation failed"
        }));
    });

    it("usa 500 quando o erro não tem status", () => {
        const response = makeResponse();

        errorHandler(
            new Error("Unexpected failure"),
            { originalUrl: "/test", method: "GET" },
            response
        );

        expect(response.status).toHaveBeenCalledWith(500);
    });

    it("inclui stack apenas no ambiente de desenvolvimento", () => {
        vi.stubEnv("CURRENT_ENVIRONMENT", "dev");
        const error = new Error("Development failure");
        const response = makeResponse();

        errorHandler(error, { originalUrl: "/test", method: "GET" }, response);

        expect(response.json).toHaveBeenCalledWith(expect.objectContaining({
            stack: error.stack
        }));
    });
});
