import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { Transform } from 'class-transformer';

export type InterviewDocument = Interview & Document;

@Schema({ timestamps: true })
export class Interview {
  @Transform(({ value }) => value.toString())
  _id: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ required: true, unique: true })
  sessionId: string;

  @Prop({ required: true })
  jobRole: string;

  @Prop({ required: true })
  difficulty: 'easy' | 'medium' | 'hard' | 'mixed';

  @Prop({ required: true })
  experience: 'fresher' | 'junior' | 'mid' | 'senior' | 'lead';

  @Prop({ type: [String], default: [] })
  categories: string[];

  @Prop({ type: Array, default: [] })
  questions: {
    id: string;
    question: string;
    category: string;
    difficulty: string;
    expectedAnswer?: string;
    hint?: string;
  }[];

  @Prop({ type: Array, default: [] })
  answers: {
    questionId: string;
    answer: string;
    score?: number;
    feedback?: string;
    answeredAt: Date;
  }[];

  @Prop({ default: 'active', enum: ['active', 'completed', 'abandoned'] })
  status: 'active' | 'completed' | 'abandoned';

  @Prop()
  overallScore?: number;

  @Prop({ type: Object })
  feedback?: {
    strengths: string[];
    improvements: string[];
    recommendations: string[];
  };

  @Prop()
  duration?: number; // in minutes

  @Prop()
  completedAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

export const InterviewSchema = SchemaFactory.createForClass(Interview);
