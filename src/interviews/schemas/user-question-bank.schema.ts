import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type UserQuestionBankDocument = UserQuestionBank & Document;

export enum QuestionType {
  TECHNICAL = 'technical',
  BEHAVIORAL = 'behavioral',
  CUSTOM_TOPIC = 'custom_topic',
}

export enum QuestionFormat {
  TEXT = 'text',
  PROGRAMMING = 'programming',
  BOTH = 'both',
}

export enum ExperienceLevel {
  JUNIOR = 'junior',
  MID = 'mid',
  SENIOR = 'senior',
}

@Schema({ _id: false })
export class QuestionNote {
  @Prop({ required: true })
  content: string;

  @Prop({ type: Date, default: Date.now })
  createdAt: Date;

  @Prop({ type: Date, default: Date.now })
  updatedAt: Date;
}

const QuestionNoteSchema = SchemaFactory.createForClass(QuestionNote);

@Schema({ _id: false })
export class BankQuestion {
  @Prop({ required: true })
  id: string;

  @Prop({ required: true })
  question: string;

  @Prop({ required: true })
  answer: string;

  @Prop()
  explanation?: string;

  @Prop()
  codeSnippet?: string;

  @Prop()
  codeLanguage?: string;

  @Prop({ type: String, enum: QuestionType })
  type: QuestionType;

  @Prop({ default: false })
  isLearned: boolean;

  @Prop({ default: false })
  isImportant: boolean;

  @Prop({ type: QuestionNoteSchema })
  note?: QuestionNote;

  @Prop({ type: [String], default: [] })
  tags: string[];
}

const BankQuestionSchema = SchemaFactory.createForClass(BankQuestion);

@Schema({ timestamps: true })
export class UserQuestionBank {
  @Prop({ required: true, index: true })
  userId: string; // Firebase UID

  @Prop({ required: true })
  title: string;

  @Prop()
  jobRole?: string;

  @Prop({ type: String, enum: ExperienceLevel })
  experienceLevel?: ExperienceLevel;

  @Prop({ type: String, enum: QuestionType, required: true })
  questionType: QuestionType;

  @Prop()
  customTopic?: string;

  @Prop({ type: String, enum: QuestionFormat })
  questionFormat?: QuestionFormat;

  @Prop({ type: [BankQuestionSchema], default: [] })
  questions: BankQuestion[];

  @Prop({ default: 0 })
  totalQuestions: number;

  @Prop({ default: 0 })
  learnedCount: number;

  @Prop({ default: 0 })
  importantCount: number;

  @Prop({ default: false })
  isDeleted: boolean;

  @Prop({ type: Date })
  deletedAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

export const UserQuestionBankSchema = SchemaFactory.createForClass(UserQuestionBank);

// Indexes
UserQuestionBankSchema.index({ userId: 1, createdAt: -1 });
UserQuestionBankSchema.index({ userId: 1, isDeleted: 1 });
UserQuestionBankSchema.index({ userId: 1, questionType: 1 });

