import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum, IsArray, IsObject, IsNotEmpty } from 'class-validator';
import { SearchDto } from '../../shared/dto/common.dto';

export class AnalyzeResumeDto {
  @ApiProperty()
  @IsString()
  resumeId: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  jobDescription?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  targetRole?: string;
}

export class ResumeAnalysisDto {
  @ApiProperty()
  score: number;

  @ApiProperty({ type: [String] })
  strengths: string[];

  @ApiProperty({ type: [String] })
  weaknesses: string[];

  @ApiProperty({ type: [String] })
  suggestions: string[];

  @ApiProperty({ type: [String] })
  keywords: string[];

  @ApiProperty()
  sections: {
    contact: boolean;
    summary: boolean;
    experience: boolean;
    education: boolean;
    skills: boolean;
  };

  @ApiProperty()
  atsCompatibility: number;

  @ApiProperty({ required: false })
  categoryScores?: {
    content: number;
    formatting: number;
    keywords: number;
    experience: number;
    education: number;
    skills: number;
  };

  @ApiProperty({ required: false })
  keywordAnalysis?: {
    found: string[];
    missing: string[];
    suggestions: string[];
  };

  @ApiProperty({ required: false, type: [Object] })
  sectionFeedback?: Array<{
    name: string;
    status: 'complete' | 'incomplete' | 'missing';
    feedback: string;
  }>;

  @ApiProperty({ required: false, type: [Object] })
  recommendations?: Array<{
    priority: 'high' | 'medium' | 'low';
    title: string;
    description: string;
    action: string;
  }>;
}

export class ResumeContentDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  summary?: string;

  @ApiProperty({ required: false, type: [Object] })
  @IsOptional()
  @IsArray()
  experience?: Array<{ company?: string; role?: string; startDate?: string; endDate?: string; description?: string[] }>;

  @ApiProperty({ required: false, type: [Object] })
  @IsOptional()
  @IsArray()
  education?: Array<{ institution?: string; degree?: string; startDate?: string; endDate?: string; details?: string[] }>;

  @ApiProperty({ required: false, type: [String] })
  @IsOptional()
  @IsArray()
  skills?: string[];

  @ApiProperty({ required: false, type: [Object] })
  @IsOptional()
  @IsArray()
  projects?: Array<{ name?: string; link?: string; description?: string[] }>;
}

export class UpdateResumeContentDto {
  @ApiProperty({ type: ResumeContentDto })
  @IsNotEmpty()
  @IsObject()
  content: ResumeContentDto;
}

export class UpdateResumeTemplateDto {
  @ApiProperty()
  @IsString()
  id: string;

  @ApiProperty({ required: false, type: Object })
  @IsOptional()
  options?: Record<string, any>;
}

export class ResumeResponseDto {
  @ApiProperty()
  _id: string;

  @ApiProperty()
  userId: string;

  @ApiProperty()
  fileName: string;

  @ApiProperty()
  fileUrl: string;

  @ApiProperty()
  fileSize: number;

  @ApiProperty({ enum: ['pdf', 'doc', 'docx'] })
  fileType: string;

  @ApiProperty({ required: false })
  content?: ResumeContentDto;

  @ApiProperty({ required: false })
  template?: UpdateResumeTemplateDto;

  @ApiProperty({ required: false, type: ResumeAnalysisDto })
  analysisResult?: ResumeAnalysisDto;

  @ApiProperty({ enum: ['pending', 'processing', 'completed', 'failed'] })
  status: string;

  @ApiProperty({ required: false })
  errorMessage?: string;

  @ApiProperty({ required: false })
  processedAt?: Date;

  @ApiProperty({ required: false })
  lastExportedAt?: Date;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class ResumeHistoryDto extends SearchDto {
  @ApiProperty({ required: false, enum: ['pending', 'processing', 'completed', 'failed'] })
  @IsOptional()
  @IsEnum(['pending', 'processing', 'completed', 'failed'])
  status?: string;
}
