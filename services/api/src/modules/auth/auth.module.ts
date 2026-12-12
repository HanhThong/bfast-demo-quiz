import { Module, RequestMethod, type MiddlewareConsumer, type NestModule } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { User } from './entities/user.entity.js'
import { RegisterController } from './register/register.controller.js'
import { RegisterHandler } from './register/register.handler.js'
import { signInLimits } from './sign-in/sign-in-limits.js'
import { SignInController } from './sign-in/sign-in.controller.js'
import { SignInHandler } from './sign-in/sign-in.handler.js'
import { tokenBody } from './token/token-body.middleware.js'
import { TokenController } from './token/token.controller.js'

// Exports no provider: other modules use the guards and @CurrentUser from session/ directly, and those need only
// the DataSource (see session.guard.ts).
@Module({
  imports: [TypeOrmModule.forFeature([User])],
  controllers: [RegisterController, SignInController, TokenController],
  providers: [RegisterHandler, SignInHandler, ...signInLimits],
})
export class AuthModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(tokenBody).forRoutes({ path: 'auth/token', method: RequestMethod.POST })
  }
}
