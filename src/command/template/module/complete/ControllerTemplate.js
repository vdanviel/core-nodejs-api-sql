import { Op } from 'sequelize';
import { __TitleModuleName__ } from '../model/__ModuleName__.js';
import { ApiError } from '../contracts/Error.js';

class Controller {

	async create(value1, value2, value3) {

    const existing__TitleModuleName__ = await __TitleModuleName__.findOne({
      where: { value_1: value1 }
    });

    if (existing__TitleModuleName__) {
        throw ApiError.validation('__TitleModuleName__ is already being used.', 409);
    }

		return __TitleModuleName__.create({
      value_1: value1,
      value_2: value2,
      value_3: value3
    });
	}

	async findAll(page = 1, size = 10, search = '') {
		page = Math.max(1, parseInt(page, 10) || 1);
		size = Math.max(1, parseInt(size, 10) || 10);
		search = typeof search === 'string' ? search.trim() : '';

		const searchableFields = Object.entries(__TitleModuleName__.rawAttributes)
			.filter(([, attribute]) => attribute.type?.key === 'STRING')
			.map(([field]) => field);
		const where = search && searchableFields.length > 0 ? {
			[Op.or]: searchableFields.map(field => ({
				[field]: { [Op.like]: `%${search}%` }
			}))
		} : {};

		const { rows, count: total } = await __TitleModuleName__.findAndCountAll({
			where,
			offset: (page - 1) * size,
			limit: size,
			order: [['created_at', 'DESC']]
		});

		return {
			data: rows,
			total,
			quantity: rows.length,
			totalPages: Math.ceil(total / size)
		};
	}

	async find(id) {
		const record = await __TitleModuleName__.findByPk(id);
		if (!record) {
			throw ApiError.notFound('__TitleModuleName__ not found.');
		}
		return record;
	}

	async update(id, value1, value2, value3) {
		const record = await this.find(id);

		record.value_1 = value1;
		record.value_2 = value2;
		record.value_3 = value3;
		record.updated_at = new Date();

		await record.save();

		return record;
	}

	async toggleStatus(id, status) {
		const record = await this.find(id);

		if (!['draft', 'active', 'archived'].includes(status)) {
			throw ApiError.validation("Status must be 'draft', 'active' or 'archived'.");
		}

		record.status = status;

		await record.save();

		return record;
	}

	async delete(id) {
		const record = await this.find(id);

		await record.destroy();

		return record;
	}
}

const __TitleModuleName__Controller = new Controller();
export { __TitleModuleName__Controller };