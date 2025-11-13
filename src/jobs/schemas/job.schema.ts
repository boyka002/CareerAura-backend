import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { Transform } from 'class-transformer';

export type JobDocument = Job & Document;

@Schema({ timestamps: true })
export class Job {
  @Transform(({ value }) => value.toString())
  _id: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ required: true })
  title: string;

  @Prop({ required: true })
  company: string;

  @Prop()
  location?: string;

  @Prop()
  jobType: 'full-time' | 'part-time' | 'contract' | 'freelance' | 'internship';

  @Prop()
  workMode: 'remote' | 'hybrid' | 'on-site';

  @Prop({
    type: {
      min: Number,
      max: Number,
      currency: String,
      period: String,
    },
    required: false
  })
  salaryRange?: {
    min: number;
    max: number;
    currency: string;
    period: 'hourly' | 'monthly' | 'yearly';
  };

  @Prop()
  description?: string;

  @Prop()
  requirements?: string;

  @Prop({ type: [String], default: [] })
  skills: string[];

  @Prop()
  jobUrl?: string;

  @Prop()
  applicationUrl?: string;

  @Prop({ default: 'saved', enum: ['saved', 'applied', 'interviewing', 'offered', 'rejected', 'withdrawn'] })
  status: 'saved' | 'applied' | 'interviewing' | 'offered' | 'rejected' | 'withdrawn';

  @Prop()
  appliedDate?: Date;

  @Prop()
  deadline?: Date;

  @Prop({ type: Array, default: [] })
  notes: {
    id: string;
    content: string;
    createdAt: Date;
  }[];

  @Prop({ type: Array, default: [] })
  interviews: {
    id: string;
    type: 'phone' | 'video' | 'in-person' | 'technical' | 'final';
    scheduledAt: Date;
    duration?: number;
    interviewer?: string;
    notes?: string;
    status: 'scheduled' | 'completed' | 'cancelled';
    feedback?: string;
  }[];

  @Prop({ type: Array, default: [] })
  documents: {
    id: string;
    name: string;
    type: 'resume' | 'cover-letter' | 'portfolio' | 'other';
    url: string;
    uploadedAt: Date;
  }[];

  @Prop({ default: 1 })
  priority: number; // 1-5, 5 being highest

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop()
  source?: string; // Where the job was found (LinkedIn, Indeed, etc.)

  @Prop({
    type: {
      name: String,
      email: String,
      phone: String,
      position: String,
    },
    required: false
  })
  contactPerson?: {
    name: string;
    email?: string;
    phone?: string;
    position?: string;
  };

  @Prop({ default: false })
  isArchived: boolean;

  createdAt: Date;
  updatedAt: Date;
}

export const JobSchema = SchemaFactory.createForClass(Job);
