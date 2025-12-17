import knex from "../db/knex.js";

export const User = {
  async create(data) {
    const [user] = await knex("users")
      .insert(data)
      .returning(["id", "name", "email", "created_at"]);
    return user;
  },

  async findByEmail(email) {
    return await knex("users").where({ email }).first();
  },

  async findById(id) {
    return await knex("users").where({ id }).first();
  },

  // ✅ Add this method
  async findByPhone(phone) {
    return await knex("users").where({ phone }).first();
  },
};
