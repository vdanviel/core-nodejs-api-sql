import { Customer } from "../model/customer.js";
import { PersonalAccessTokenController } from "./access/PersonalAccessTokenController.js";
import { authController } from "./access/AuthController.js";
import { roleController } from "./access/RoleController.js";

import Util from "../util/Util.js";
import { emailQueue } from "../jobs/queue.js";
import { ApiError } from "../contracts/Error.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from 'uuid';
import { Op } from 'sequelize';
import Env from "../util/Env.js";

class Controller {

    async find(customerId){
        try {
            const foundCustomer = await Customer.findByPk(customerId);
            
            if (!foundCustomer) {
                throw ApiError.notFound("Não há usuário.");
            }
            
            // Remove a senha do objeto retornado
            const { password, ...customerWithoutPassword } = foundCustomer.get({ plain: true });
            return customerWithoutPassword;
            
        } catch (error) {
            if (error instanceof ApiError) throw error;
            throw ApiError.internal("ID inválido.");
        }
    }

    async all(page = 1, size = 10, search = '') {

        page = Math.max(1, parseInt(page, 10) || 1);
        size = Math.max(1, parseInt(size, 10) || 10);
        const where = search ? {
            [Op.or]: [
                { name: { [Op.like]: `%${search}%` } },
                { email: { [Op.like]: `%${search}%` } },
                { phone: { [Op.like]: `%${search}%` } }
            ]
        } : {};
        const { rows, count: total } = await Customer.findAndCountAll({
            where,
            attributes: { exclude: ['password'] },
            offset: (page - 1) * size,
            limit: size
        });
        const customer = rows;

		return {
			data: customer,
			total: total,
            quantity: customer.length,
           	totalPages: Math.ceil(total / size)
		};

    }

    async register(name, email, password, phone){
        // Verifica se email já existe
        if (email) {
            const existingCustomer = await Customer.findOne({ where: { email } });
            if (existingCustomer) {
                throw ApiError.validation("Usuário já existe.", 409);
            }
        }

        // Cria hash da senha
        let hash = null;
        if (password) {
            const salt = bcrypt.genSaltSync(10);
            hash = bcrypt.hashSync(password, salt);
        }

        const newCustomer = await Customer.create({
            name: name || null,
            email: email || null,
            phone: phone,
            password: hash,
            status: true,
        });

        // Envia email de boas vindas se foi fornecido email
        if (email) {
            try {
                await emailQueue.add("send-welcome-email", { email, name });
            } catch (error) {
                console.error('Erro ao adicionar email de boas-vindas à fila:', error);
                // Não falha a criação do usuário se o email falhar
            }
        }

        // Remove password antes de retornar
        const { password: savedPassword, ...customerWithoutPassword } = newCustomer.get({ plain: true });
        return customerWithoutPassword;
    }

    async login(email, password, ip, userAgent){
        const foundCustomer = await Customer.unscoped().findOne({ where: { email } });
        
        if (!foundCustomer) {
            throw ApiError.unauthorized("Usuário não existe.");
        }
        
        if (!bcrypt.compareSync(password, foundCustomer.password)) {
            throw ApiError.unauthorized("A senha é inválida.");
        }

        //gerando o auth ataul..
        const currentAuth = await authController.create(
            foundCustomer.id,
            ip,
            userAgent,
            "customer-login"
        )

        //achar as roles associada ao tipo de usuário (customer) que no caso é "customer-role"
        const role = await roleController.find("customer-role");

        //aqui ele vai criar o objeto "data" a partir do auth ou seja quem será armazenado e acessado em customerRouter é o própio objeto auth
        const encodedJwt = jwt.sign(
        {
            data: currentAuth,
            scope: Array.isArray(role && role.permissions) ? role.permissions : []
        }
        ,Env.getJwtSecret(), { expiresIn: '168h' });

        return { access_token: encodedJwt };
    }

    async update(customerId, name, phone){
        try {
            const [updatedCount] = await Customer.update(
                { name, phone, updated_at: new Date() },
                { where: { id: customerId } }
            );

            if (updatedCount === 0) {
                throw ApiError.notFound("Usuário não existe.");
            }

            return await this.find(customerId);
        } catch (error) {
            if (error instanceof ApiError) throw error;
            throw ApiError.internal("ID inválido.");
        }
    }

    async findByEmail(customerEmail){
        const foundCustomer = await Customer.findOne({ where: { email: customerEmail } });
        
        if (!foundCustomer) {
            throw ApiError.notFound("Não há usuário.");
        }
        
        const { password, ...customerWithoutPassword } = foundCustomer.get({ plain: true });
        return customerWithoutPassword;
    }

    async toggleStatus(customerId) {
        try {
            const customer = await Customer.findByPk(customerId);
            
            if (!customer) {
                throw ApiError.notFound("Usuário não encontrado.");
            }

            const newStatus = !customer.status;

            await customer.update({ status: newStatus, updated_at: new Date() });

            return { message: `Usuário ${newStatus ? 'ativado' : 'desativado'} com sucesso.` };
        } catch (error) {
            if (error instanceof ApiError) throw error;
            throw ApiError.internal("ID inválido.");
        }
    }

    //enviar email com código para recuperação de senha
    async sendForgotPasswordCode(email) {
        const customer = await Customer.findOne({ where: { email } });
        
        if (!customer) {
            throw ApiError.notFound("Usuário não existe.");
        }

        const generatedCode = Util.generateCode(5);
        const secretWord = uuidv4();
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1hr

        await PersonalAccessTokenController.register(
            "customer_forgot_password", 
            customer.id, 
            customer.name, 
            secretWord, 
            generatedCode, 
            null, 
            Date.now(), 
            expiresAt
        );

        try {
            await emailQueue.add("send-password-reset-email", {
                email: customer.email,
                name: customer.name,
                code: generatedCode
            });
        } catch (error) {
            console.error('Erro ao adicionar email de redefinição de senha à fila:', error);
            throw ApiError.internal('Falha ao adicionar email de redefinição de senha à fila');
        }

        return { message: "O código de redefinição de senha foi enviado!" };
    }

    async changePassword(oldPassword, newPassword, code, secret) {

        const personalAT = await PersonalAccessTokenController.verifyByCode(code);        

        //se o secret for diferente não pode mudar
        if (personalAT.secret !== secret) {
            throw ApiError.forbidden("Falha na validação de segurança. (SCRT)");
        }

        const customer = await Customer.unscoped().findByPk(personalAT.tokenable_id);

        if(customer == null){
            throw ApiError.notFound("Usuário não existe.");
        }

        if(bcrypt.compareSync(oldPassword, customer.password) == true){

            const salt = bcrypt.genSaltSync(10);
            const hash = bcrypt.hashSync(newPassword, salt);

            await customer.update({ password: hash, updated_at: new Date() });

            //deletar codigo de recuperação antes de retornar para usuario..
            await PersonalAccessTokenController.deleteAllRelated(customer.id);

            return {
                message: "Senha alterada com sucesso."
            };

        }else{
            throw ApiError.unauthorized("A senha antiga é inválida.");
        }

    }

    // envia email com código para mudança de email
    async sendChangeEmailCode(customerId, newEmail) {
        const customer = await Customer.findByPk(customerId);

        if (!customer) {
            throw ApiError.notFound("Usuário não existe.");
        }

        // Verifica se o novo email já está em uso
        const emailExists = await Customer.findOne({ where: { email: newEmail } });
        if (emailExists) {
            throw ApiError.validation("Este email já está em uso.", 409);
        }

        const generatedCode = Util.generateCode(5);
        const secretWord = uuidv4();
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1hr

        await PersonalAccessTokenController.register(
            "customer_change_email",
            customer.id,
            newEmail,
            secretWord,
            generatedCode,
            null,
            Date.now(),
            expiresAt
        );

        try {
            await emailQueue.add("send-email-change-confirmation", {
                email: newEmail,
                name: customer.name,
                code: generatedCode,
                secret: secretWord
            });
        } catch (error) {
            console.error('Erro ao adicionar email de confirmação de mudança à fila:', error);
            throw ApiError.internal('Falha ao adicionar email de confirmação de mudança à fila');
        }

        return { message: "O código de confirmação foi enviado!" };
    }

    // altera o email do usuário após validação
    async changeEmail(currentCustomerId ,email, code, secret) {

        const personalAT = await PersonalAccessTokenController.verifyByCode(code);

        if (personalAT.secret !== secret) {
            throw ApiError.forbidden("Falha na validação de segurança. (SCRT)");
        }

        const customer = await Customer.findByPk(personalAT.tokenable_id);

        if (!customer) {
            throw ApiError.notFound("Usuário não existe.");
        }
        if (String(customer.id) !== String(currentCustomerId)) {
            throw ApiError.forbidden("Identity not confirmed.");
        }

        const newEmail = email;

        // Verifica se o novo email já está em uso
        const emailExists = await Customer.findOne({ where: { email: newEmail } });
        if (emailExists) {
            throw ApiError.validation("Este email já está em uso.", 409);
        }

        await customer.update({ email: newEmail, updated_at: new Date() });

        await PersonalAccessTokenController.deleteAllRelated(customer.id);

        return { message: "Email alterado com sucesso." };
    }


}

const CustomerController = new Controller();
export { CustomerController };