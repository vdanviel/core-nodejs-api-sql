import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/model/access/personalAccessToken.js", () => ({
    PersonalAccessToken: {
        findOne: vi.fn()
    }
}));

import { PersonalAccessToken } from "../../src/model/access/personalAccessToken.js";
import { PersonalAccessTokenController } from "../../src/controller/access/PersonalAccessTokenController.js";

describe("PersonalAccessTokenController.verifyByCode", () => {
    beforeEach(() => {
        vi.resetAllMocks();
    });

    it("throws a validation ApiError for an unknown code", async () => {
        PersonalAccessToken.findOne.mockResolvedValue(null);

        await expect(PersonalAccessTokenController.verifyByCode("invalid"))
            .rejects.toMatchObject({
                name: "Validation",
                status: 400,
                message: "Código de recuperação é inválido."
            });
    });

    it("throws a validation ApiError for an expired code", async () => {
        PersonalAccessToken.findOne.mockResolvedValue({
            expires_at: new Date(Date.now() - 1)
        });

        await expect(PersonalAccessTokenController.verifyByCode("expired"))
            .rejects.toMatchObject({
                name: "Validation",
                status: 400,
                message: "Código de recuperação expirado."
            });
    });
});
