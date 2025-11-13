import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum, IsDateString } from 'class-validator';
import { SearchDto } from '../../shared/dto/common.dto';

export class AdminUserSearchDto extends SearchDto {
  @ApiProperty({ enum: ['free', 'premium'], required: false })
  @IsOptional()
  @IsEnum(['free', 'premium'])
  tier?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  subscriptionPlan?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  createdAfter?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  createdBefore?: string;
}

export class BlockUserDto {
  @ApiProperty()
  @IsString()
  reason: string;
}

export class AdminUserResponseDto {
  @ApiProperty()
  _id: string;

  @ApiProperty()
  firebaseUid: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  username: string;

  @ApiProperty({ required: false })
  firstName?: string;

  @ApiProperty({ required: false })
  lastName?: string;

  @ApiProperty({ enum: ['free', 'premium'] })
  tier: string;

  @ApiProperty()
  resumeCredits: number;

  @ApiProperty({ required: false })
  subscriptionPlan?: string;

  @ApiProperty({ required: false })
  subscriptionExpiry?: Date;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty()
  isBlocked: boolean;

  @ApiProperty({ required: false })
  lastLoginAt?: Date;

  @ApiProperty()
  createdAt: Date;
}

export class AnalyticsResponseDto {
  @ApiProperty()
  totalUsers: number;

  @ApiProperty()
  activeUsers: number;

  @ApiProperty()
  premiumUsers: number;

  @ApiProperty()
  totalResumes: number;

  @ApiProperty()
  totalInterviews: number;

  @ApiProperty()
  totalPortfolios: number;

  @ApiProperty()
  totalJobs: number;

  @ApiProperty()
  totalRevenue: number;

  @ApiProperty()
  monthlyRevenue: number;

  @ApiProperty()
  userGrowth: {
    thisMonth: number;
    lastMonth: number;
    growthRate: number;
  };

  @ApiProperty()
  subscriptionBreakdown: {
    free: number;
    basic: number;
    pro: number;
  };

  @ApiProperty()
  recentActivity: {
    newUsers: number;
    resumesAnalyzed: number;
    interviewsCompleted: number;
    portfoliosCreated: number;
  };
}
