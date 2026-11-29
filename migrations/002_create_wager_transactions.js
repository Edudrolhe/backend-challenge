import { Migration } from "@mikro-orm/migrations";
class Migration002CreateWagerTransactions extends Migration {
  async up() {
    this.addSql(`
      CREATE TABLE wager_transactions (
        id uuid PRIMARY KEY,
        provider_id varchar(64) NOT NULL,
        external_transaction_id varchar(128) NOT NULL,
        idempotency_key varchar(200) NOT NULL,
        payload_hash varchar(64) NOT NULL,
        wallet_id uuid NOT NULL REFERENCES wallets(id),
        player_id uuid NOT NULL,
        round_id varchar(128) NOT NULL,
        game_id varchar(128) NOT NULL,
        kind varchar(16) NOT NULL,
        amount numeric(20,2) NOT NULL,
        currency varchar(3) NOT NULL,
        reference_external_transaction_id varchar(128),
        reference_transaction_id uuid REFERENCES wager_transactions(id),
        status varchar(24) NOT NULL,
        failure_code varchar(64),
        created_at timestamptz NOT NULL,
        processed_at timestamptz,
        CONSTRAINT wt_kind_check CHECK (kind IN
          ('OPENING','BET','WIN','LOSS','REFUND','ROLLBACK')),
        CONSTRAINT wt_status_check CHECK (status IN
          ('PENDING','PENDING_REFERENCE','PROCESSED','REJECTED','FAILED')),
        CONSTRAINT wt_amount_positive CHECK (amount > 0),
        CONSTRAINT wt_provider_external_unique UNIQUE (provider_id, external_transaction_id),
        CONSTRAINT wt_idempotency_unique UNIQUE (idempotency_key)
      );
    `);
  }
  async down() {
    this.addSql(`DROP TABLE wager_transactions;`);
  }
}
export {
  Migration002CreateWagerTransactions
};
