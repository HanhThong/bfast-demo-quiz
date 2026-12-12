// Constraints keep the names Postgres gives them (users_pkey, quizzes_owner_id_fkey, …), and the entities name
// the same ones, so `pnpm migration:check` finds nothing to change. The indexes on lower(email) and the DESC ones
// are beyond what an entity can describe, so they live only here.
import type { MigrationInterface, QueryRunner } from 'typeorm'

export class InitialSchema1767225600000 implements MigrationInterface {
  name = 'InitialSchema1767225600000'

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE users (
        id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email         text NOT NULL,
        password_hash text NOT NULL,
        display_name  text NOT NULL,
        created_at    timestamptz NOT NULL DEFAULT now()
      )
    `)
    await queryRunner.query(`CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email))`)

    await queryRunner.query(`
      CREATE TABLE images (
        id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        owner_id     uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        content_type text NOT NULL CHECK (content_type IN ('image/png', 'image/jpeg', 'image/webp', 'image/gif')),
        bytes        bytea NOT NULL,
        created_at   timestamptz NOT NULL DEFAULT now()
      )
    `)
    await queryRunner.query(`CREATE INDEX images_owner_idx ON images (owner_id)`)

    await queryRunner.query(`
      CREATE TABLE quizzes (
        id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        owner_id           uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        title              text NOT NULL,
        description        text NOT NULL DEFAULT '',
        visibility         text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
        pin                text CHECK (pin ~ '^[0-9]{6}$'),
        time_limit_seconds integer CHECK (time_limit_seconds BETWEEN 10 AND 3600),
        created_at         timestamptz NOT NULL DEFAULT now(),
        updated_at         timestamptz NOT NULL DEFAULT now(),
        topic              text NOT NULL DEFAULT 'general'
                           CONSTRAINT quizzes_topic_check
                           CHECK (topic IN ('general', 'math', 'science', 'geography', 'history', 'languages'))
      )
    `)
    // A public quiz has no PIN, and NULLs are distinct.
    await queryRunner.query(`CREATE UNIQUE INDEX quizzes_pin_key ON quizzes (pin)`)
    await queryRunner.query(`CREATE INDEX quizzes_owner_idx ON quizzes (owner_id)`)
    await queryRunner.query(`CREATE INDEX quizzes_topic_idx ON quizzes (topic)`)
    // The home page: public quizzes newest first, of every topic or of one.
    await queryRunner.query(`CREATE INDEX quizzes_public_newest_idx ON quizzes (visibility, created_at DESC, id)`)
    await queryRunner.query(`CREATE INDEX quizzes_public_topic_newest_idx ON quizzes (visibility, topic, created_at DESC, id)`)

    // `text` is the plain text of `content`, written with it on every save.
    await queryRunner.query(`
      CREATE TABLE questions (
        id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        quiz_id  uuid NOT NULL REFERENCES quizzes (id) ON DELETE CASCADE,
        position integer NOT NULL,
        text     text NOT NULL,
        content  jsonb NOT NULL,
        image_id uuid REFERENCES images (id) ON DELETE SET NULL
      )
    `)
    await queryRunner.query(`CREATE INDEX questions_quiz_idx ON questions (quiz_id, position)`)
    await queryRunner.query(`CREATE INDEX questions_image_idx ON questions (image_id) WHERE image_id IS NOT NULL`)

    await queryRunner.query(`
      CREATE TABLE options (
        id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        question_id uuid NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
        position    integer NOT NULL,
        text        text NOT NULL,
        correct     boolean NOT NULL DEFAULT false
      )
    `)
    await queryRunner.query(`CREATE INDEX options_question_idx ON options (question_id, position)`)

    await queryRunner.query(`
      CREATE TABLE attempts (
        id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        quiz_id      uuid NOT NULL REFERENCES quizzes (id) ON DELETE CASCADE,
        user_id      uuid REFERENCES users (id) ON DELETE SET NULL,
        name         text NOT NULL,
        is_guest     boolean NOT NULL,
        started_at   timestamptz NOT NULL,
        deadline     timestamptz,
        submitted_at timestamptz,
        score        integer,
        total        integer,
        timed_out    boolean NOT NULL DEFAULT false
      )
    `)
    await queryRunner.query(`CREATE INDEX attempts_quiz_idx ON attempts (quiz_id, submitted_at DESC)`)

    // The primary key leads with attempt_id; the other two foreign keys need their own index, or every question
    // or option a quiz edit deletes makes Postgres scan this whole table for answers to cascade.
    await queryRunner.query(`
      CREATE TABLE attempt_answers (
        attempt_id  uuid NOT NULL REFERENCES attempts (id) ON DELETE CASCADE,
        question_id uuid NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
        option_id   uuid NOT NULL REFERENCES options (id) ON DELETE CASCADE,
        PRIMARY KEY (attempt_id, option_id)
      )
    `)
    await queryRunner.query(`CREATE INDEX attempt_answers_question_idx ON attempt_answers (question_id)`)
    await queryRunner.query(`CREATE INDEX attempt_answers_option_idx ON attempt_answers (option_id)`)
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE attempt_answers`)
    await queryRunner.query(`DROP TABLE attempts`)
    await queryRunner.query(`DROP TABLE options`)
    await queryRunner.query(`DROP TABLE questions`)
    await queryRunner.query(`DROP TABLE quizzes`)
    await queryRunner.query(`DROP TABLE images`)
    await queryRunner.query(`DROP TABLE users`)
  }
}
