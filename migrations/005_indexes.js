import { Migration } from "@mikro-orm/migrations";
class Migration005Indexes extends Migration {
  async up() {
    this.addSql(`
      CREATE INDEX wt_pending_reference_idx
        ON wager_transactions (status, created_at)
        WHERE status = 'PENDING_REFERENCE';
    `);
    this.addSql(`
      CREATE INDEX wt_reference_lookup_idx
        ON wager_transactions (provider_id, reference_external_transaction_id)
        WHERE reference_external_transaction_id IS NOT NULL;
    `);
    this.addSql(`
      CREATE INDEX outbox_due_idx
        ON outbox_messages (published_at, next_attempt_at)
        WHERE published_at IS NULL;
    `);
    this.addSql(`
      CREATE INDEX ledger_wallet_created_idx
        ON wallet_ledger_entries (wallet_id, created_at DESC, id DESC);
    `);
  }
  async down() {
    this.addSql(`DROP INDEX IF EXISTS ledger_wallet_created_idx;`);
    this.addSql(`DROP INDEX IF EXISTS outbox_due_idx;`);
    this.addSql(`DROP INDEX IF EXISTS wt_reference_lookup_idx;`);
    this.addSql(`DROP INDEX IF EXISTS wt_pending_reference_idx;`);
  }
}
export {
  Migration005Indexes
};
