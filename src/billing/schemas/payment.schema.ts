import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { Transform } from 'class-transformer';

export type PaymentDocument = Payment & Document;

@Schema({ timestamps: true })
export class Payment {
  @Transform(({ value }) => value.toString())
  _id: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ required: true, unique: true })
  cashfreeOrderId: string;

  @Prop()
  cashfreePaymentId?: string;

  @Prop()
  paymentSessionId?: string;

  @Prop({ required: true })
  amount: number; // in paise (INR)

  @Prop({ required: true, default: 'INR' })
  currency: string;

  @Prop({ required: true, enum: ['subscription', 'one-time', 'credits'] })
  type: 'subscription' | 'one-time' | 'credits';

  @Prop({ required: true, enum: ['ACTIVE', 'PAID', 'EXPIRED', 'FAILED', 'CANCELLED', 'REFUNDED'] })
  status: 'ACTIVE' | 'PAID' | 'EXPIRED' | 'FAILED' | 'CANCELLED' | 'REFUNDED';

  @Prop()
  plan?: 'basic' | 'pro';

  @Prop()
  planDuration?: 'monthly' | 'yearly';

  @Prop()
  creditsAmount?: number; // Number of credits purchased

  @Prop({ type: Object })
  metadata?: {
    description?: string;
    features?: string[];
    [key: string]: any;
  };

  @Prop()
  paymentMethod?: string; // UPI, CARD, NETBANKING, etc.

  @Prop()
  paymentTime?: Date;

  @Prop()
  refundId?: string;

  @Prop()
  refundAmount?: number;

  @Prop()
  refundReason?: string;

  @Prop()
  failureReason?: string;

  @Prop()
  processedAt?: Date;

  @Prop()
  refundedAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

export const PaymentSchema = SchemaFactory.createForClass(Payment);
