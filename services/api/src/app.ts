// Does not listen, so the unit tests can drive the app on a port of their own.
import type { LoggerService, LogLevel } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import type { DataSource } from 'typeorm'
import { AppModule } from './app.module.js'
import { ApiExceptionFilter } from './common/errors/api-exception.filter.js'
import { jsonBody } from './common/http/json-body.js'
import { requestLogger } from './common/http/request-logger.js'
import { isTokenRequest } from './modules/auth/token/token-body.middleware.js'
import { isImageUpload } from './modules/images/upload-image/image-body.middleware.js'
import { setUpOpenApi } from './openapi.js'

export type AppOptions = { dataSource: DataSource; logger?: LoggerService | LogLevel[] | false }

export async function createApp({ dataSource, logger = false }: AppOptions): Promise<NestExpressApplication> {
  // Nest's parser is off: jsonBody reads JSON by the API's own rules, imageBody (images/upload-image/) an upload, and
  // tokenBody (auth/token/) the form-encoded OAuth2 token request.
  const app = await NestFactory.create<NestExpressApplication>(AppModule.forRoot(dataSource), { bodyParser: false, logger })
  // The API is reached only through nginx (docker-compose.yml publishes no API port), which sets
  // X-Forwarded-For to the player's address. Trusting exactly that one hop makes @Ip() the player's address,
  // so the PIN and sign-in limits count each player rather than nginx (a few wrong PINs would otherwise lock a
  // whole class out), and never an address a client wrote into the header itself.
  app.set('trust proxy', 1)
  app.disable('x-powered-by')
  // app.use runs before any module's middleware, so jsonBody has to skip the bodies those two read.
  app.use(requestLogger, jsonBody((request) => isImageUpload(request) || isTokenRequest(request)))
  app.useGlobalFilters(new ApiExceptionFilter())
  setUpOpenApi(app)
  await app.init()
  return app
}
