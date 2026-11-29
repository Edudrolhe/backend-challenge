import { Migration } from "@mikro-orm/migrations";
class Migration004CreateInboxOutbox extends Migration {
  async up() {
    this.addSql(`
      CREATE TABLE inbox_messages (
        id uuid PRIMARY KEY,
        message_id varchar(128) NOT NULL,
        consumer_name varchar(64) NOT NULL,
        payload_hash varchar(64) NOT NULL,
        received_at timestamptz NOT NULL,
        processed_at timestamptz,
        CONSTRAINT inbox_consumer_message_unique UNIQUE (consumer_name, message_id)
      );
    `);
    this.addSql(`
      CREATE TABLE outbox_messages (
        id uuid PRIMARY KEY,
        aggregate_id varchar(128) NOT NULL,
        event_type varchar(64) NOT NULL,
        payload jsonb NOT NULL,
        occurred_at timestamptz NOT NULL,
        attempts int NOT NULL DEFAULT 0,
        next_attempt_at timestamptz,
        published_at timestamptz
      );
    `);
  }
  async down() {
    this.addSql(`DROP TABLE outbox_messages;`);
    this.addSql(`DROP TABLE inbox_messages;`);
  }
}
export {
  Migration004CreateInboxOutbox
};
