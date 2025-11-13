import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type QuestionBankDocument = QuestionBank & Document;

@Schema({ timestamps: true })
export class QuestionBank {
  @Prop({ required: true, index: true })
  jobRole: string;

  @Prop({ required: true, enum: ['beginner', 'intermediate', 'advanced'] })
  difficulty: 'beginner' | 'intermediate' | 'advanced';

  @Prop({ required: true, enum: ['technical', 'behavioral'] })
  type: 'technical' | 'behavioral';

  @Prop({ required: true })
  question: string;

  @Prop()
  expectedAnswer?: string;

  @Prop({ type: [String], default: [] })
  keywords: string[];

  @Prop({ type: [String], default: [] })
  categories: string[];

  @Prop({ default: 0 })
  usageCount: number;

  @Prop({ default: true })
  isActive: boolean;

  createdAt: Date;
  updatedAt: Date;
}

export const QuestionBankSchema = SchemaFactory.createForClass(QuestionBank);

// Create compound index for efficient querying
QuestionBankSchema.index({ jobRole: 1, difficulty: 1, type: 1 });

