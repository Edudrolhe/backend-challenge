import { Migration } from '@mikro-orm/migrations';

export class Migration001CreateWallets extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      create table "wallets" (
        "id" uuid not null,
        "player_id" uuid not null,
        "currency" varchar(3) not null,
        "balance" numeric(20,2) not null default 0,
        "version" int not null default 1,
        "created_at" timestamptz not null,
        "updated_at" timestamptz not null,
        constraint "wallets_pkey" primary key ("id"),
        constraint "wallets_player_currency_unique" unique ("player_id", "currency"),
        constraint "wallets_balance_nonneg" check ("balance" >= 0::numeric)
      );
    `);
  }

  override async down(): Promise<void> {
    this.addSql('drop table if exists "wallets" cascade;');
  }
}
