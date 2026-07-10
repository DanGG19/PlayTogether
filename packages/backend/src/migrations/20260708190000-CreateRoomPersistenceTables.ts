import {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class CreateRoomPersistenceTables20260708190000
  implements MigrationInterface
{
  name = 'CreateRoomPersistenceTables20260708190000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`,
    );

    await queryRunner.query(`
      CREATE TABLE "rooms" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "code" varchar(6) NOT NULL,
        "name" varchar(80) NOT NULL,
        "host_user_id" uuid NOT NULL,
        "status" varchar(20) NOT NULL DEFAULT 'active',
        "control_mode" varchar(20) NOT NULL DEFAULT 'everyone',
        "skip_mode" varchar(20) NOT NULL DEFAULT 'vote',
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "archived_at" timestamptz,
        CONSTRAINT "PK_rooms_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_rooms_code" UNIQUE ("code"),
        CONSTRAINT "CHK_rooms_status" CHECK ("status" IN ('active', 'archived')),
        CONSTRAINT "CHK_rooms_control_mode" CHECK ("control_mode" IN ('everyone', 'host_only')),
        CONSTRAINT "CHK_rooms_skip_mode" CHECK ("skip_mode" IN ('vote', 'direct'))
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "room_members" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "room_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "role" varchar(20) NOT NULL DEFAULT 'member',
        "joined_at" timestamptz NOT NULL DEFAULT now(),
        "left_at" timestamptz,
        CONSTRAINT "PK_room_members_id" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_room_members_role" CHECK ("role" IN ('host', 'member'))
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "room_playlist_items" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "room_id" uuid NOT NULL,
        "spotify_track_id" varchar(22) NOT NULL,
        "uri" varchar(80) NOT NULL,
        "name" varchar(255) NOT NULL,
        "artists" jsonb NOT NULL,
        "album_name" varchar(255) NOT NULL,
        "image_url" text,
        "duration_ms" integer NOT NULL,
        "added_by_user_id" uuid NOT NULL,
        "added_at" timestamptz NOT NULL DEFAULT now(),
        "position" integer NOT NULL,
        "removed_at" timestamptz,
        CONSTRAINT "PK_room_playlist_items_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "room_queue_items" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "room_id" uuid NOT NULL,
        "source_playlist_item_id" uuid,
        "spotify_track_id" varchar(22) NOT NULL,
        "uri" varchar(80) NOT NULL,
        "name" varchar(255) NOT NULL,
        "artists" jsonb NOT NULL,
        "album_name" varchar(255) NOT NULL,
        "image_url" text,
        "duration_ms" integer NOT NULL,
        "added_by_user_id" uuid NOT NULL,
        "added_at" timestamptz NOT NULL DEFAULT now(),
        "position" integer NOT NULL,
        CONSTRAINT "PK_room_queue_items_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "room_history_items" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "room_id" uuid NOT NULL,
        "spotify_track_id" varchar(22) NOT NULL,
        "uri" varchar(80) NOT NULL,
        "name" varchar(255) NOT NULL,
        "artists" jsonb NOT NULL,
        "album_name" varchar(255) NOT NULL,
        "image_url" text,
        "duration_ms" integer NOT NULL,
        "added_by_user_id" uuid,
        "added_by_display_name" varchar(255),
        "playback_version" integer NOT NULL,
        "position" integer NOT NULL,
        "started_at" timestamptz,
        "ended_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_room_history_items_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "room_chat_messages" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "room_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "display_name_snapshot" varchar(255) NOT NULL,
        "avatar_url_snapshot" text,
        "message" varchar(500) NOT NULL,
        "sent_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_room_chat_messages_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "room_playback_state" (
        "room_id" uuid NOT NULL,
        "current_spotify_track_id" varchar(22),
        "current_uri" varchar(80),
        "current_track_snapshot" jsonb,
        "is_playing" boolean NOT NULL DEFAULT false,
        "position_ms" integer NOT NULL DEFAULT 0,
        "playback_version" integer NOT NULL DEFAULT 0,
        "last_updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_room_playback_state_room_id" PRIMARY KEY ("room_id")
      )
    `);

    await queryRunner.query(
      `CREATE INDEX "IDX_rooms_host_user_id" ON "rooms" ("host_user_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_rooms_status" ON "rooms" ("status")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_rooms_status_created_at" ON "rooms" ("status", "created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_room_members_room_id" ON "room_members" ("room_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_room_members_user_id" ON "room_members" ("user_id")`,
    );
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_room_members_active_room_user"
      ON "room_members" ("room_id", "user_id")
      WHERE "left_at" IS NULL
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_room_playlist_items_room_position" ON "room_playlist_items" ("room_id", "position")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_room_playlist_items_room_spotify_track" ON "room_playlist_items" ("room_id", "spotify_track_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_room_queue_items_room_position" ON "room_queue_items" ("room_id", "position")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_room_history_items_room_position" ON "room_history_items" ("room_id", "position")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_room_history_items_room_playback_version" ON "room_history_items" ("room_id", "playback_version")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_room_chat_messages_room_sent_at" ON "room_chat_messages" ("room_id", "sent_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_room_chat_messages_user_sent_at" ON "room_chat_messages" ("user_id", "sent_at")`,
    );

    await queryRunner.query(`
      ALTER TABLE "rooms"
      ADD CONSTRAINT "FK_rooms_host_user_id"
      FOREIGN KEY ("host_user_id") REFERENCES "users"("id")
      ON DELETE RESTRICT ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE "room_members"
      ADD CONSTRAINT "FK_room_members_room_id"
      FOREIGN KEY ("room_id") REFERENCES "rooms"("id")
      ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE "room_members"
      ADD CONSTRAINT "FK_room_members_user_id"
      FOREIGN KEY ("user_id") REFERENCES "users"("id")
      ON DELETE RESTRICT ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE "room_playlist_items"
      ADD CONSTRAINT "FK_room_playlist_items_room_id"
      FOREIGN KEY ("room_id") REFERENCES "rooms"("id")
      ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE "room_playlist_items"
      ADD CONSTRAINT "FK_room_playlist_items_added_by_user_id"
      FOREIGN KEY ("added_by_user_id") REFERENCES "users"("id")
      ON DELETE RESTRICT ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE "room_queue_items"
      ADD CONSTRAINT "FK_room_queue_items_room_id"
      FOREIGN KEY ("room_id") REFERENCES "rooms"("id")
      ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE "room_queue_items"
      ADD CONSTRAINT "FK_room_queue_items_source_playlist_item_id"
      FOREIGN KEY ("source_playlist_item_id") REFERENCES "room_playlist_items"("id")
      ON DELETE SET NULL ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE "room_queue_items"
      ADD CONSTRAINT "FK_room_queue_items_added_by_user_id"
      FOREIGN KEY ("added_by_user_id") REFERENCES "users"("id")
      ON DELETE RESTRICT ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE "room_history_items"
      ADD CONSTRAINT "FK_room_history_items_room_id"
      FOREIGN KEY ("room_id") REFERENCES "rooms"("id")
      ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE "room_history_items"
      ADD CONSTRAINT "FK_room_history_items_added_by_user_id"
      FOREIGN KEY ("added_by_user_id") REFERENCES "users"("id")
      ON DELETE SET NULL ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE "room_chat_messages"
      ADD CONSTRAINT "FK_room_chat_messages_room_id"
      FOREIGN KEY ("room_id") REFERENCES "rooms"("id")
      ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE "room_chat_messages"
      ADD CONSTRAINT "FK_room_chat_messages_user_id"
      FOREIGN KEY ("user_id") REFERENCES "users"("id")
      ON DELETE RESTRICT ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE "room_playback_state"
      ADD CONSTRAINT "FK_room_playback_state_room_id"
      FOREIGN KEY ("room_id") REFERENCES "rooms"("id")
      ON DELETE CASCADE ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "room_playback_state" DROP CONSTRAINT "FK_room_playback_state_room_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "room_chat_messages" DROP CONSTRAINT "FK_room_chat_messages_user_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "room_chat_messages" DROP CONSTRAINT "FK_room_chat_messages_room_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "room_history_items" DROP CONSTRAINT "FK_room_history_items_added_by_user_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "room_history_items" DROP CONSTRAINT "FK_room_history_items_room_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "room_queue_items" DROP CONSTRAINT "FK_room_queue_items_added_by_user_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "room_queue_items" DROP CONSTRAINT "FK_room_queue_items_source_playlist_item_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "room_queue_items" DROP CONSTRAINT "FK_room_queue_items_room_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "room_playlist_items" DROP CONSTRAINT "FK_room_playlist_items_added_by_user_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "room_playlist_items" DROP CONSTRAINT "FK_room_playlist_items_room_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "room_members" DROP CONSTRAINT "FK_room_members_user_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "room_members" DROP CONSTRAINT "FK_room_members_room_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "rooms" DROP CONSTRAINT "FK_rooms_host_user_id"`,
    );

    await queryRunner.query(
      `DROP INDEX "IDX_room_chat_messages_user_sent_at"`,
    );
    await queryRunner.query(
      `DROP INDEX "IDX_room_chat_messages_room_sent_at"`,
    );
    await queryRunner.query(
      `DROP INDEX "IDX_room_history_items_room_playback_version"`,
    );
    await queryRunner.query(
      `DROP INDEX "IDX_room_history_items_room_position"`,
    );
    await queryRunner.query(
      `DROP INDEX "IDX_room_queue_items_room_position"`,
    );
    await queryRunner.query(
      `DROP INDEX "IDX_room_playlist_items_room_spotify_track"`,
    );
    await queryRunner.query(
      `DROP INDEX "IDX_room_playlist_items_room_position"`,
    );
    await queryRunner.query(
      `DROP INDEX "UQ_room_members_active_room_user"`,
    );
    await queryRunner.query(
      `DROP INDEX "IDX_room_members_user_id"`,
    );
    await queryRunner.query(
      `DROP INDEX "IDX_room_members_room_id"`,
    );
    await queryRunner.query(
      `DROP INDEX "IDX_rooms_status_created_at"`,
    );
    await queryRunner.query(`DROP INDEX "IDX_rooms_status"`);
    await queryRunner.query(
      `DROP INDEX "IDX_rooms_host_user_id"`,
    );

    await queryRunner.query(`DROP TABLE "room_playback_state"`);
    await queryRunner.query(`DROP TABLE "room_chat_messages"`);
    await queryRunner.query(`DROP TABLE "room_history_items"`);
    await queryRunner.query(`DROP TABLE "room_queue_items"`);
    await queryRunner.query(`DROP TABLE "room_playlist_items"`);
    await queryRunner.query(`DROP TABLE "room_members"`);
    await queryRunner.query(`DROP TABLE "rooms"`);
  }
}
