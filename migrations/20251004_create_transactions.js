/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.schema.createTable('transactions', (t) => {
    t.bigIncrements('id').primary();
    t.string('txid').unique().nullable();
    t.string('phone').nullable().index();
    t.decimal('amount', 14, 2).nullable();
    t.string('paybill').nullable().index();
    t.string('account_ref').nullable();
    t.string('business').nullable();
    t.string('source').notNullable().defaultTo('sms'); // 'sms' | 'daraja' | 'manual'
    t.jsonb('raw').nullable();
    t.timestamp('timestamp').nullable();
    t.string('status').notNullable().defaultTo('pending'); // pending | confirmed | mismatch
    t.timestamp('created_at').defaultTo(knex.fn.now());
    t.timestamp('updated_at').defaultTo(knex.fn.now());
  });
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await knex.schema.dropTableIfExists('transactions');
}
