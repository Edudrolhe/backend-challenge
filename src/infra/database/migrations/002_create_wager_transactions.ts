import { Migration } from '@mikro-orm/migrations';

export class Migration002CreateWagerTransactions extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      create table "wager_transactions" (
        "id" uuid not null,
        "provider_id" varchar(64) not null,
        "external_transaction_id" varchar(128) not null,
        "idempotency_key" varchar(200) not null,
        "payload_hash" varchar(64) not null,
        "wallet_id" uuid not null,
        "player_id" uuid not null,
        "round_id" varchar(128) not null,
        "game_id" varchar(128) not null,
        "kind" varchar(16) not null,
        "amount" numeric(20,2) not null,
        "currency" varchar(3) not null,
        "reference_external_transaction_id" varchar(128) null,
        "reference_transaction_id" uuid null,
        "status" varchar(24) not null,
        "failure_code" varchar(64) null,
        "created_at" timestamptz not null,
        "processed_at" timestamptz null,
        constraint "wager_transactions_pkey" primary key ("id"),
        constraint "wt_provider_external_unique" unique ("provider_id", "external_transaction_id"),
        constraint "wt_idempotency_unique" unique ("idempotency_key"),
        constraint "wt_amount_positive" check ("amount" > 0::numeric),
        constraint "wt_kind_check" check ("kind" in ('OPENING', 'BET', 'WIN', 'LOSS', 'REFUND', 'ROLLBACK')),
        constraint "wt_status_check" check ("status" in ('PENDING', 'PENDING_REFERENCE', 'PROCESSED', 'REJECTED', 'FAILED')),
        constraint "wager_transactions_wallet_id_fkey" foreign key ("wallet_id") references "wallets" ("id"),
        constraint "wager_transactions_reference_transaction_id_fkey" foreign key ("reference_transaction_id") references "wager_transactions" ("id")
      );
    `);
  }

  override async down(): Promise<void> {
    this.addSql('drop table if exists "wager_transactions" cascade;');
  }
}
