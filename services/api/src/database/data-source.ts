// The TypeORM CLI loads this file too and refuses one that exports two DataSources, so there is no default
// export. Only a migration changes the schema.
import { fileURLToPath } from 'node:url'
import { DataSource } from 'typeorm'
import { DATABASE_URL } from '../config/config.js'
import { AttemptAnswer } from '../modules/attempts/entities/attempt-answer.entity.js'
import { Attempt } from '../modules/attempts/entities/attempt.entity.js'
import { User } from '../modules/auth/entities/user.entity.js'
import { Image } from '../modules/images/entities/image.entity.js'
import { AnswerOption } from '../modules/quizzes/entities/answer-option.entity.js'
import { Question } from '../modules/quizzes/entities/question.entity.js'
import { Quiz } from '../modules/quizzes/entities/quiz.entity.js'

const ENTITIES = [User, Image, Quiz, Question, AnswerOption, Attempt, AttemptAnswer]

export type Log = { log(message: string): void; warn(message: string): void }

// src/database/migrations/*.ts under tsx and the CLI, dist/database/migrations/*.js once built. A
// migration generated or created into that folder is picked up without being listed anywhere.
const MIGRATIONS = fileURLToPath(new URL(`./migrations/*.${import.meta.url.endsWith('.ts') ? 'ts' : 'js'}`, import.meta.url))

export const dataSource = new DataSource({
  type: 'postgres',
  url: DATABASE_URL,
  entities: ENTITIES,
  migrations: [MIGRATIONS],
  migrationsTableName: 'migrations',
  // Each migration in its own transaction: one that fails leaves the ones before it applied.
  migrationsTransactionMode: 'each',
  synchronize: false,
  // Every id defaults to gen_random_uuid(), built into Postgres since 13.
  uuidExtension: 'pgcrypto',
  logging: process.env.LOG_LEVEL === 'debug' ? ['query'] : false,
  extra: { max: 10 },
})

/** Compose starts us once Postgres is healthy, but a restart may race it. */
export async function connect(source: DataSource, log: Log, attempts = 30): Promise<void> {
  for (let i = 1; ; i++) {
    try {
      await source.initialize()
      return
    } catch (error) {
      if (i >= attempts) throw error
      log.warn(`database not ready, retrying (attempt ${i})`)
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
  }
}

export async function migrate(source: DataSource, log: Log): Promise<void> {
  const applied = await source.runMigrations({ transaction: 'each' })
  for (const migration of applied) log.log(`migration applied: ${migration.name}`)
}
