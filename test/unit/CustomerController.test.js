import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";

vi.mock("../../src/model/customer.js", () => ({
    Customer: {
        unscoped: vi.fn()
    }
}));

vi.mock("../../src/controller/access/PersonalAccessTokenController.js", () => ({
    PersonalAccessTokenController: {
        verifyByCode: vi.fn(),
        deleteAllRelated: vi.fn()
    }
}));

vi.mock("../../src/jobs/queue.js", () => ({
    emailQueue: {
        add: vi.fn()
    }
}));

import { Customer } from "../../src/model/customer.js";
import { PersonalAccessTokenController } from "../../src/controller/access/PersonalAccessTokenController.js";
import { CustomerController } from "../../src/controller/CustomerController.js";

describe("CustomerController.changePassword", () => {
    beforeEach(() => {
        vi.resetAllMocks();
    });

    it("loads the password outside the default scope before comparing it", async () => {
        const customer = {
            id: 42,
            password: bcrypt.hashSync("current-password", 10),
            update: vi.fn().mockResolvedValue(undefined)
        };
        const findByPk = vi.fn().mockResolvedValue(customer);

        PersonalAccessTokenController.verifyByCode.mockResolvedValue({
            secret: "recovery-secret",
            tokenable_id: customer.id
        });
        Customer.unscoped.mockReturnValue({ findByPk });

        const result = await CustomerController.changePassword(
            "current-password",
            "new-password",
            "recovery-code",
            "recovery-secret"
        );

        expect(Customer.unscoped).toHaveBeenCalledOnce();
        expect(findByPk).toHaveBeenCalledWith(customer.id);
        expect(customer.update).toHaveBeenCalledOnce();
        expect(bcrypt.compareSync("new-password", customer.update.mock.calls[0][0].password)).toBe(true);
        expect(PersonalAccessTokenController.deleteAllRelated).toHaveBeenCalledWith(customer.id);
        expect(result).toEqual({ message: "Senha alterada com sucesso." });
    });
});
