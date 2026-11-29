import { Migration } from "@mikro-orm/migrations";
class Migration001CreateWallets extends Migration {
  async up() {
    this.addSql(`
      CREATE TABLE wallets (
        id uuid PRIMARY KEY,
        player_id uuid NOT NULL,
        currency varchar(3) NOT NULL,
        balance numeric(20,2) NOT NULL DEFAULT 0,
        version int NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT wallets_balance_nonneg CHECK (balance >= 0),
        CONSTRAINT wallets_player_currency_unique UNIQUE (player_id, currency)
      );
    `);
  }
  async down() {
    this.addSql(`DROP TABLE wallets;`);
  }
}
export {
  Migration001CreateWallets
};
