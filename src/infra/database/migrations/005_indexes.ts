import { Migration } from '@mikro-orm/migrations';

export class Migration005Indexes extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      'create index "ledger_wallet_created_idx" on "wallet_ledger_entries" ("wallet_id", "created_at" desc, "id" desc);',
    );
    this.addSql(
      'create index "outbox_due_idx" on "outbox_messages" ("published_at", "next_attempt_at") where "published_at" is null;',
    );
    this.addSql(
      `create index "wt_pending_reference_idx" on "wager_transactions" ("status", "created_at") where "status" = 'PENDING_REFERENCE';`,
    );
    this.addSql(
      'create index "wt_reference_lookup_idx" on "wager_transactions" ("provider_id", "reference_external_transaction_id") where "reference_external_transaction_id" is not null;',
    );
  }

  override async down(): Promise<void> {
    this.addSql('drop index if exists "wt_reference_lookup_idx";');
    this.addSql('drop index if exists "wt_pending_reference_idx";');
    this.addSql('drop index if exists "outbox_due_idx";');
    this.addSql('drop index if exists "ledger_wallet_created_idx";');
  }
}
