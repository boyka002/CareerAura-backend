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

export class AdminLoginDto {
  @ApiProperty()
  @IsString()
  username: string;

  @ApiProperty()
  @IsString()
  password: string;
}

export class AdminLoginResponseDto {
  @ApiProperty()
  token: string;

  @ApiProperty()
  expiresIn: string;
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

export class AdminStatsResponseDto {
  @ApiProperty()
  totalUsers: number;

  @ApiProperty()
  newUsersToday: number;

  @ApiProperty()
  monthlyRevenue: number;

  @ApiProperty()
  revenueGrowth: number;

  @ApiProperty()
  activeSubscriptions: number;

  @ApiProperty()
  subscriptionGrowth: number;

  @ApiProperty()
  apiRequests24h: number;

  @ApiProperty()
  apiGrowth: number;
}

export class SystemHealthMetricDto {
  @ApiProperty()
  status: string;

  @ApiProperty({ required: false })
  responseTime?: number;

  @ApiProperty({ required: false })
  usage?: number;

  @ApiProperty({ required: false })
  errorRate?: number;

  @ApiProperty({ required: false })
  details?: Record<string, any>;
}

export class SystemHealthResponseDto {
  @ApiProperty()
  status: 'healthy' | 'warning' | 'critical';

  @ApiProperty({ type: SystemHealthMetricDto })
  database: SystemHealthMetricDto;

  @ApiProperty({ type: SystemHealthMetricDto })
  redis: SystemHealthMetricDto;

  @ApiProperty({ type: SystemHealthMetricDto })
  storage: SystemHealthMetricDto;

  @ApiProperty({ type: SystemHealthMetricDto })
  api: SystemHealthMetricDto;

  @ApiProperty()
  checkedAt: Date;
}

export class SystemLogDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  level: 'info' | 'warning' | 'error';

  @ApiProperty()
  message: string;

  @ApiProperty()
  source: string;

  @ApiProperty()
  timestamp: Date;

  @ApiProperty({ required: false, type: Object })
  metadata?: Record<string, any>;
}
