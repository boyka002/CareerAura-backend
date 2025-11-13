import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { InterviewsController } from './interviews.controller';
import { InterviewsService } from './interviews.service';
import { InterviewScheduleService } from './interview-schedule.service';
import { QuestionBankService } from './services/question-bank.service';
import { QuestionBankController } from './controllers/question-bank.controller';
import { ReminderService } from '../shared/services/reminder.service';
import { Interview, InterviewSchema } from './schemas/interview.schema';
import { QuestionBank, QuestionBankSchema } from './schemas/question-bank.schema';
import { UserQuestionBank, UserQuestionBankSchema } from './schemas/user-question-bank.schema';
import { InterviewSchedule, InterviewScheduleSchema } from './schemas/interview-schedule.schema';
import { User, UserSchema } from '../users/schemas/user.schema';
import { UsersModule } from '../users/users.module';
import { SharedModule } from '../shared/shared.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Interview.name, schema: InterviewSchema },
      { name: QuestionBank.name, schema: QuestionBankSchema },
      { name: UserQuestionBank.name, schema: UserQuestionBankSchema },
      { name: InterviewSchedule.name, schema: InterviewScheduleSchema },
      { name: User.name, schema: UserSchema },
    ]),
    UsersModule,
    SharedModule,
  ],
  controllers: [InterviewsController, QuestionBankController],
  providers: [InterviewsService, InterviewScheduleService, QuestionBankService, ReminderService],
  exports: [InterviewsService, InterviewScheduleService, QuestionBankService, ReminderService],
})
export class InterviewsModule {}
