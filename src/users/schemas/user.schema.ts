import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { Exclude, Transform } from 'class-transformer';

export type UserDocument = User & Document;

@Schema({ timestamps: true })
export class User {
  @Transform(({ value }) => value.toString())
  _id: string;

  @Prop({ required: true, unique: true })
  firebaseUid: string;

  @Prop({ required: true })
  email: string;

  @Prop({ required: true, unique: true })
  username: string;

  @Prop()
  firstName?: string;

  @Prop()
  lastName?: string;

  @Prop()
  displayName?: string;

  @Prop()
  profilePicture?: string;

  @Prop()
  fcmToken?: string; // Firebase Cloud Messaging token for push notifications

  @Prop({ default: 'free', enum: ['free', 'premium'] })
  tier: 'free' | 'premium';

  @Prop({ default: 3 })
  resumeCredits: number;

  @Prop({ default: 3 })
  interviewCredits: number;

  @Prop({ default: 0 })
  aiResumesUsed: number; // Count of AI-enhanced resumes created

  @Prop({ type: String, enum: ['basic', 'pro', 'premium'], default: null })
  subscriptionPlan: string | null;

  @Prop({ type: Date, default: null })
  subscriptionExpiry: Date | null;

  @Prop({ type: Date, default: null })
  subscriptionCancelledAt: Date | null;

  @Prop({ default: true })
  isActive: boolean;

  @Prop({ default: false })
  isBlocked: boolean;

  @Prop()
  lastLoginAt?: Date;

  @Exclude()
  createdAt: Date;

  @Exclude()
  updatedAt: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
