import { Logger, type LogLevel } from '@nestjs/common'
import { createApp } from './app.js'
import { jwtSecret, PORT } from './config/config.js'
import { connect, dataSource, migrate } from './database/data-source.js'
import { seedIfEmpty } from './database/seed/seed.js'

const levels: LogLevel[] =
  process.env.LOG_LEVEL === 'debug' ? ['log', 'warn', 'error', 'debug', 'verbose'] : ['log', 'warn', 'error', 'fatal']
Logger.overrideLogger(levels)
const logger = new Logger('Bootstrap')

try {
  jwtSecret() // a JWT_SECRET too short to use stops the start here, not at the first sign-in
  await connect(dataSource, logger)
  await migrate(dataSource, logger)
  // Opt-in: the demo account's password is published, so a production database must never get it by default.
  if (process.env.SEED_DEMO === '1') await seedIfEmpty(dataSource, logger)
  const app = await createApp({ dataSource, logger: levels })
  await app.listen(PORT, '0.0.0.0')
  logger.log(`listening on port ${PORT}`)

  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      logger.log(`shutting down (${signal})`)
      // Closing the app closes the DataSource (TypeOrmModule's shutdown hook).
      void app.close().finally(() => process.exit(0))
    })
  }
} catch (error) {
  logger.error(error instanceof Error ? (error.stack ?? error.message) : String(error), 'start failed')
  process.exit(1)
}
