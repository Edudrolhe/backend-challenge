import { Migration } from '@mikro-orm/migrations';

export class Migration003CreateLedgerEntries extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      create table "wallet_ledger_entries" (
        "id" uuid not null,
        "wallet_id" uuid not null,
        "transaction_id" uuid not null,
        "direction" varchar(6) not null,
        "amount" numeric(20,2) not null,
        "currency" varchar(3) not null,
        "balance_before" numeric(20,2) not null,
        "balance_after" numeric(20,2) not null,
        "created_at" timestamptz not null,
        constraint "wallet_ledger_entries_pkey" primary key ("id"),
        constraint "ledger_tx_wallet_unique" unique ("transaction_id", "wallet_id"),
        constraint "ledger_amount_positive" check ("amount" > 0::numeric),
        constraint "ledger_direction_check" check ("direction" in ('DEBIT', 'CREDIT')),
        constraint "wallet_ledger_entries_wallet_id_fkey" foreign key ("wallet_id") references "wallets" ("id"),
        constraint "wallet_ledger_entries_transaction_id_fkey" foreign key ("transaction_id") references "wager_transactions" ("id")
      );
    `);

    this.addSql(`
      create or replace function ledger_immutable()
      returns trigger
      language plpgsql
      as $$
      begin
        raise exception 'wallet_ledger_entries is immutable';
      end;
      $$;
    `);

    this.addSql(`
      create trigger trg_ledger_immutable
      before delete or update on "wallet_ledger_entries"
      for each row execute function ledger_immutable();
    `);
  }

  override async down(): Promise<void> {
    this.addSql('drop trigger if exists trg_ledger_immutable on "wallet_ledger_entries";');
    this.addSql('drop function if exists ledger_immutable();');
    this.addSql('drop table if exists "wallet_ledger_entries" cascade;');
  }
}
