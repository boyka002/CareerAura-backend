import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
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
import { AdminAuthService, parseAdminTokenExpiresIn } from './admin-auth.service';

@Module({
  imports: [
    ConfigModule,
    JwtModule.registerAsync({
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('admin.jwtSecret'),
        signOptions: {
          expiresIn: parseAdminTokenExpiresIn(
            configService.get<string>('admin.tokenExpiresIn'),
          ),
        },
      }),
      inject: [ConfigService],
    }),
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
  providers: [AdminService, AdminGuard, AdminAuthService],
  exports: [AdminService, AdminAuthService],
})
export class AdminModule {}
