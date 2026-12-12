// The server listens only once migrations ran, so answering at all means the schema is there.
import { Controller, Get } from '@nestjs/common'
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger'
import { HealthDto } from './health.dto.js'

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Say the API is up, once migrations ran.' })
  @ApiOkResponse({ type: HealthDto, description: 'Up.' })
  check(): HealthDto {
    return { status: 'ok' }
  }
}
