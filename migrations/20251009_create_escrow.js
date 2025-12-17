/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.schema.createTable("escrow", (t) => {
    t.increments("id").primary();
    t
      .integer("sender_id")
      .unsigned()
      .references("id")
      .inTable("users")
      .onDelete("CASCADE");
    t
      .integer("receiver_id")
      .unsigned()
      .references("id")
      .inTable("users")
      .onDelete("CASCADE");
    t.decimal("amount", 14, 2).notNullable();
    t.string("code").notNullable().index(); // verification code
    t
      .enu("status", ["pending", "completed", "cancelled"])
      .notNullable()
      .defaultTo("pending");
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
  });
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await knex.schema.dropTableIfExists("escrow");
}
