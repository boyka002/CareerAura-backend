import { Module, Global } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { FirebaseService } from './services/firebase.service';
import { FirebaseAuthGuard } from './guards/firebase-auth.guard';
import { StorageService } from './services/storage.service';
import { AiService } from './services/ai.service';

@Global()
@Module({
  imports: [
    ScheduleModule.forRoot(),
  ],
  providers: [FirebaseService, FirebaseAuthGuard, StorageService, AiService],
  exports: [FirebaseService, FirebaseAuthGuard, StorageService, AiService],
})
export class SharedModule {}
