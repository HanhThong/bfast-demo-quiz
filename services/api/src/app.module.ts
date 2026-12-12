import { Module, type DynamicModule } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import type { DataSource } from 'typeorm'
import { AttemptsModule } from './modules/attempts/attempts.module.js'
import { AuthModule } from './modules/auth/auth.module.js'
import { HealthModule } from './modules/health/health.module.js'
import { ImagesModule } from './modules/images/images.module.js'
import { QuizzesModule } from './modules/quizzes/quizzes.module.js'

@Module({})
export class AppModule {
  /**
   * `dataSource` is connected and migrated already (main.ts), so TypeOrmModule takes it as it is rather than
   * building its own; closing the app closes it.
   */
  static forRoot(dataSource: DataSource): DynamicModule {
    return {
      module: AppModule,
      imports: [
        TypeOrmModule.forRootAsync({ useFactory: () => dataSource.options, dataSourceFactory: async () => dataSource }),
        AuthModule,
        QuizzesModule,
        AttemptsModule,
        ImagesModule,
        HealthModule,
      ],
    }
  }
}
