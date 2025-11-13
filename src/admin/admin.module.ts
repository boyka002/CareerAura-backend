import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminGuard } from './guards/admin.guard';
import { User, UserSchema } from '../users/schemas/user.schema';
import { Resume, ResumeSchema } from '../resumes/schemas/resume.schema';
import { Interview, InterviewSchema } from '../interviews/schemas/interview.schema';
import { Portfolio, PortfolioSchema } from '../portfolios/schemas/portfolio.schema';
import { Job, JobSchema } from '../jobs/schemas/job.schema';
import { Payment, PaymentSchema } from '../billing/schemas/payment.schema';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Resume.name, schema: ResumeSchema },
      { name: Interview.name, schema: InterviewSchema },
      { name: Portfolio.name, schema: PortfolioSchema },
      { name: Job.name, schema: JobSchema },
      { name: Payment.name, schema: PaymentSchema },
    ]),
    UsersModule,
  ],
  controllers: [AdminController],
  providers: [AdminService, AdminGuard],
  exports: [AdminService],
})
export class AdminModule {}
