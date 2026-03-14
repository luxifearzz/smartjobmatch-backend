import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { EnumsController } from './enums.controller';
import { EnumsService } from './enums.service';

@Module({
  imports: [PrismaModule],
  controllers: [EnumsController],
  providers: [EnumsService],
  exports: [EnumsService],
})
export class EnumsModule {}
