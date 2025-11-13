import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type InterviewScheduleDocument = InterviewSchedule & Document;

export enum InterviewStatus {
  SCHEDULED = 'scheduled',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  RESCHEDULED = 'rescheduled',
  MISSED = 'missed',
}

export enum InterviewType {
  PHONE_SCREEN = 'phone_screen',
  TECHNICAL = 'technical',
  BEHAVIORAL = 'behavioral',
  SYSTEM_DESIGN = 'system_design',
  CODING = 'coding',
  HR_ROUND = 'hr_round',
  FINAL_ROUND = 'final_round',
  OTHER = 'other',
}

export enum ReminderType {
  EMAIL = 'email',
  PUSH = 'push',
}

export interface Reminder {
  type: ReminderType;
  sentAt?: Date;
  scheduledFor: Date;
  sent: boolean;
}

@Schema({ timestamps: true })
export class InterviewSchedule {
  @Prop({ type: String, required: true, index: true })
  userId: string; // Firebase UID

  // Company & Position Details
  @Prop({ required: true, trim: true })
  companyName: string;

  @Prop({ required: true, trim: true })
  position: string;

  @Prop({ trim: true })
  companyWebsite?: string;

  @Prop({ trim: true })
  jobDescription?: string;

  // Interview Details
  @Prop({ required: true, type: Date, index: true })
  scheduledDate: Date;

  @Prop({ required: true })
  duration: number; // in minutes

  @Prop({ 
    type: String, 
    enum: Object.values(InterviewType),
    default: InterviewType.OTHER 
  })
  interviewType: InterviewType;

  @Prop({ 
    type: String, 
    enum: Object.values(InterviewStatus),
    default: InterviewStatus.SCHEDULED,
    index: true
  })
  status: InterviewStatus;

  // Contact Information
  @Prop({ trim: true })
  interviewerName?: string;

  @Prop({ trim: true })
  interviewerEmail?: string;

  @Prop({ trim: true })
  interviewerPhone?: string;

  // Meeting Details
  @Prop({ trim: true })
  meetingLink?: string;

  @Prop({ trim: true })
  location?: string;

  @Prop({ trim: true })
  meetingPlatform?: string; // Zoom, Google Meet, Teams, etc.

  // Preparation & Notes
  @Prop({ type: [String], default: [] })
  preparationNotes: string[];

  @Prop({ type: [String], default: [] })
  researchLinks: string[];

  @Prop({ type: [String], default: [] })
  keyTopics: string[];

  @Prop({ trim: true })
  additionalNotes?: string;

  // Reminders
  @Prop({
    type: [Object],
    default: []
  })
  reminders: Reminder[];

  @Prop({ default: true })
  emailReminder: boolean;

  @Prop({ default: true })
  pushReminder: boolean;

  // Post-Interview
  @Prop({ type: Date })
  completedAt?: Date;

  @Prop({ trim: true })
  feedback?: string;

  @Prop({ min: 1, max: 5 })
  performanceRating?: number;

  @Prop({ trim: true })
  outcome?: string; // 'passed', 'rejected', 'pending', 'next_round'

  // Linked Practice Session
  @Prop({ type: Types.ObjectId, ref: 'InterviewSession' })
  practiceSessionId?: Types.ObjectId;

  // Metadata
  @Prop({ default: false })
  isDeleted: boolean;

  @Prop({ type: Date })
  deletedAt?: Date;
}

export const InterviewScheduleSchema = SchemaFactory.createForClass(InterviewSchedule);

// Indexes for better query performance
InterviewScheduleSchema.index({ userId: 1, scheduledDate: 1 });
InterviewScheduleSchema.index({ userId: 1, status: 1 });
InterviewScheduleSchema.index({ scheduledDate: 1, status: 1 });
InterviewScheduleSchema.index({ 'reminders.scheduledFor': 1, 'reminders.sent': 1 });

