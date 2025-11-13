import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsEnum, IsNumber, IsOptional, Min } from 'class-validator';

export class CreatePaymentIntentDto {
  @ApiProperty({ enum: ['subscription', 'one-time', 'credits'] })
  @IsEnum(['subscription', 'one-time', 'credits'])
  type: 'subscription' | 'one-time' | 'credits';

  @ApiProperty({ enum: ['basic', 'pro'], required: false })
  @IsOptional()
  @IsEnum(['basic', 'pro'])
  plan?: 'basic' | 'pro';

  @ApiProperty({ enum: ['monthly', 'yearly'], required: false })
  @IsOptional()
  @IsEnum(['monthly', 'yearly'])
  planDuration?: 'monthly' | 'yearly';

  @ApiProperty({ required: false, minimum: 1 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  creditsAmount?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  successUrl?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  cancelUrl?: string;
}

export class ConfirmPaymentDto {
  @ApiProperty()
  @IsString()
  paymentIntentId: string;
}

export class CreateSubscriptionDto {
  @ApiProperty({ enum: ['basic', 'pro'] })
  @IsEnum(['basic', 'pro'])
  plan: 'basic' | 'pro';

  @ApiProperty({ enum: ['monthly', 'yearly'] })
  @IsEnum(['monthly', 'yearly'])
  duration: 'monthly' | 'yearly';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  successUrl?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  cancelUrl?: string;
}

export class CancelSubscriptionDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class PurchaseCreditsDto {
  @ApiProperty({ minimum: 1 })
  @IsNumber()
  @Min(1)
  amount: number;
}

export class PaymentResponseDto {
  @ApiProperty()
  _id: string;

  @ApiProperty()
  cashfreeOrderId: string;

  @ApiProperty({ required: false })
  cashfreePaymentId?: string;

  @ApiProperty({ required: false })
  paymentSessionId?: string;

  @ApiProperty()
  amount: number;

  @ApiProperty()
  currency: string;

  @ApiProperty({ enum: ['subscription', 'one-time', 'credits'] })
  type: string;

  @ApiProperty({ enum: ['ACTIVE', 'PAID', 'EXPIRED', 'FAILED', 'CANCELLED', 'REFUNDED'] })
  status: string;

  @ApiProperty({ required: false })
  plan?: string;

  @ApiProperty({ required: false })
  planDuration?: string;

  @ApiProperty({ required: false })
  paymentMethod?: string;

  @ApiProperty({ required: false })
  paymentTime?: Date;

  @ApiProperty({ required: false })
  creditsAmount?: number;

  @ApiProperty({ required: false })
  receiptUrl?: string;

  @ApiProperty()
  createdAt: Date;
}

export class SubscriptionStatusDto {
  @ApiProperty()
  isActive: boolean;

  @ApiProperty({ required: false })
  plan?: string;

  @ApiProperty({ required: false })
  status?: string;

  @ApiProperty({ required: false })
  currentPeriodStart?: Date;

  @ApiProperty({ required: false })
  currentPeriodEnd?: Date;

  @ApiProperty({ required: false })
  cancelAtPeriodEnd?: boolean;
}

export class PricingPlanDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  description: string;

  @ApiProperty()
  monthlyPrice: number;

  @ApiProperty()
  yearlyPrice: number;

  @ApiProperty({ type: [String] })
  features: string[];

  @ApiProperty()
  resumeCredits: number;

  @ApiProperty()
  interviewSessions: number;

  @ApiProperty()
  portfolioTemplates: number;

  @ApiProperty()
  priority: boolean;
}
