import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { Transform } from 'class-transformer';

export type PortfolioDocument = Portfolio & Document;

@Schema({ timestamps: true })
export class Portfolio {
  @Transform(({ value }) => value.toString())
  _id: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ required: true, unique: true })
  username: string;

  @Prop({ required: true })
  title: string;

  @Prop()
  description?: string;

  @Prop()
  tagline?: string;

  @Prop({ type: Object })
  personalInfo: {
    fullName: string;
    email: string;
    phone?: string;
    location?: string;
    website?: string;
    linkedin?: string;
    github?: string;
    twitter?: string;
  };

  @Prop({ type: Array, default: [] })
  skills: {
    name: string;
    level: 'beginner' | 'intermediate' | 'advanced' | 'expert';
    category: string;
  }[];

  @Prop({ type: Array, default: [] })
  projects: {
    id: string;
    title: string;
    description: string;
    technologies: string[];
    imageUrl?: string;
    liveUrl?: string;
    githubUrl?: string;
    featured: boolean;
    order: number;
  }[];

  @Prop({ type: Array, default: [] })
  experience: {
    id: string;
    company: string;
    position: string;
    startDate: Date;
    endDate?: Date;
    current: boolean;
    description: string;
    achievements: string[];
    order: number;
  }[];

  @Prop({ type: Array, default: [] })
  education: {
    id: string;
    institution: string;
    degree: string;
    field: string;
    startDate: Date;
    endDate?: Date;
    current: boolean;
    gpa?: string;
    achievements: string[];
    order: number;
  }[];

  @Prop({ type: Array, default: [] })
  certifications: {
    id: string;
    name: string;
    issuer: string;
    issueDate: Date;
    expiryDate?: Date;
    credentialId?: string;
    credentialUrl?: string;
    order: number;
  }[];

  @Prop({ default: 'modern', enum: ['modern', 'classic', 'creative', 'minimal'] })
  template: 'modern' | 'classic' | 'creative' | 'minimal';

  @Prop({ type: Object, default: {} })
  theme: {
    primaryColor?: string;
    secondaryColor?: string;
    backgroundColor?: string;
    textColor?: string;
    fontFamily?: string;
  };

  @Prop({ default: true })
  isPublic: boolean;

  @Prop({ default: false })
  isPublished: boolean;

  @Prop({ default: 0 })
  viewCount: number;

  @Prop()
  lastViewedAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

export const PortfolioSchema = SchemaFactory.createForClass(Portfolio);
