import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { Transform } from 'class-transformer';

export type ResumeDocument = Resume & Document;

@Schema({ timestamps: true })
export class Resume {
  @Transform(({ value }) => value.toString())
  _id: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ required: true })
  fileName: string;

  @Prop({ required: false })
  fileUrl?: string;

  @Prop({ required: false, default: 0 })
  fileSize: number;

  @Prop({ required: true, enum: ['pdf', 'doc', 'docx'], default: 'pdf' })
  fileType: string;

  @Prop({ required: false })
  fileKey?: string; // S3 object key

  @Prop({ type: Object })
  analysisResult?: {
    score: number;
    strengths: string[];
    weaknesses: string[];
    suggestions: string[];
    keywords: string[];
    sections: {
      contact: boolean;
      summary: boolean;
      experience: boolean;
      education: boolean;
      skills: boolean;
    };
    atsCompatibility: number;
    categoryScores?: {
      content: number;
      formatting: number;
      keywords: number;
      experience: number;
      education: number;
      skills: number;
    };
    keywordAnalysis?: {
      found: string[];
      missing: string[];
      suggestions: string[];
    };
    sectionFeedback?: Array<{
      name: string;
      status: 'complete' | 'incomplete' | 'missing';
      feedback: string;
    }>;
    recommendations?: Array<{
      priority: 'high' | 'medium' | 'low';
      title: string;
      description: string;
      action: string;
    }>;
  };

  @Prop({ type: Object })
  content?: {
    summary?: string;
    experience?: Array<{ company?: string; role?: string; startDate?: string; endDate?: string; description?: string[] }>;
    education?: Array<{ institution?: string; degree?: string; startDate?: string; endDate?: string; details?: string[] }>;
    skills?: string[];
    projects?: Array<{ name?: string; link?: string; description?: string[] }>;
  };

  @Prop({ type: Object })
  template?: {
    id: string;
    options?: Record<string, any>;
  };

  @Prop()
  exportFileKey?: string; // S3 key for exported PDF

  @Prop()
  lastExportedAt?: Date;

  @Prop({ default: 'pending', enum: ['pending', 'processing', 'completed', 'failed'] })
  status: 'pending' | 'processing' | 'completed' | 'failed';

  @Prop()
  errorMessage?: string;

  @Prop()
  processedAt?: Date;

  @Prop({ default: false })
  isAiEnhanced?: boolean; // Whether this resume was enhanced by AI

  @Prop({ type: Types.ObjectId, ref: 'Resume', required: false })
  originalResumeId?: Types.ObjectId; // Reference to original resume if this is AI-enhanced

  @Prop({ type: Types.ObjectId, ref: 'Resume', required: false })
  aiEnhancedResumeId?: Types.ObjectId; // Reference to AI-enhanced version if this is original

  @Prop({ enum: ['original', 'ai-enhanced'], default: 'original' })
  version?: 'original' | 'ai-enhanced';

  createdAt: Date;
  updatedAt: Date;
}

export const ResumeSchema = SchemaFactory.createForClass(Resume);
