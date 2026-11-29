import { Migration } from "@mikro-orm/migrations";
class Migration003CreateLedgerEntries extends Migration {
  async up() {
    this.addSql(`
      CREATE TABLE wallet_ledger_entries (
        id uuid PRIMARY KEY,
        wallet_id uuid NOT NULL REFERENCES wallets(id),
        transaction_id uuid NOT NULL REFERENCES wager_transactions(id),
        direction varchar(6) NOT NULL,
        amount numeric(20,2) NOT NULL,
        currency varchar(3) NOT NULL,
        balance_before numeric(20,2) NOT NULL,
        balance_after numeric(20,2) NOT NULL,
        created_at timestamptz NOT NULL,
        CONSTRAINT ledger_direction_check CHECK (direction IN ('DEBIT','CREDIT')),
        CONSTRAINT ledger_amount_positive CHECK (amount > 0),
        CONSTRAINT ledger_tx_wallet_unique UNIQUE (transaction_id, wallet_id)
      );
    `);
    this.addSql(`
      CREATE OR REPLACE FUNCTION ledger_immutable() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'wallet_ledger_entries is immutable';
      END;
      $$ LANGUAGE plpgsql;
    `);
    this.addSql(`
      CREATE TRIGGER trg_ledger_immutable
      BEFORE UPDATE OR DELETE ON wallet_ledger_entries
      FOR EACH ROW EXECUTE FUNCTION ledger_immutable();
    `);
  }
  async down() {
    this.addSql(`DROP TRIGGER IF EXISTS trg_ledger_immutable ON wallet_ledger_entries;`);
    this.addSql(`DROP FUNCTION IF EXISTS ledger_immutable;`);
    this.addSql(`DROP TABLE wallet_ledger_entries;`);
  }
}
export {
  Migration003CreateLedgerEntries
};
