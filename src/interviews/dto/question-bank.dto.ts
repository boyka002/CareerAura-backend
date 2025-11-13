import {
  IsString,
  IsEnum,
  IsOptional,
  IsNumber,
  Min,
  Max,
  IsBoolean,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { QuestionType, QuestionFormat, ExperienceLevel } from '../schemas/user-question-bank.schema';

export class CreateQuestionBankDto {
  @IsOptional()
  @IsString()
  jobRole?: string;

  @IsOptional()
  @IsEnum(ExperienceLevel)
  experienceLevel?: ExperienceLevel;

  @IsEnum(QuestionType)
  questionType: QuestionType;

  @IsOptional()
  @IsString()
  customTopic?: string;

  @IsOptional()
  @IsEnum(QuestionFormat)
  questionFormat?: QuestionFormat;

  @IsNumber()
  @Min(5)
  @Max(50)
  questionCount: number;
}

export class UpdateQuestionBankDto {
  @IsOptional()
  @IsString()
  title?: string;
}

export class UpdateQuestionDto {
  @IsString()
  questionId: string;

  @IsOptional()
  @IsBoolean()
  isLearned?: boolean;

  @IsOptional()
  @IsBoolean()
  isImportant?: boolean;

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}

export class QuestionNoteDto {
  @IsString()
  questionId: string;

  @IsString()
  content: string;
}

export class GetQuestionBanksQueryDto {
  @IsOptional()
  @IsEnum(QuestionType)
  questionType?: QuestionType;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  page?: number = 1;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  limit?: number = 10;

  @IsOptional()
  @IsString()
  search?: string;
}

export class QuestionBankResponseDto {
  _id: string;
  userId: string;
  title: string;
  jobRole?: string;
  experienceLevel?: ExperienceLevel;
  questionType: QuestionType;
  customTopic?: string;
  questionFormat?: QuestionFormat;
  totalQuestions: number;
  learnedCount: number;
  importantCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export class QuestionResponseDto {
  id: string;
  question: string;
  answer: string;
  explanation?: string;
  codeSnippet?: string;
  codeLanguage?: string;
  type: QuestionType;
  isLearned: boolean;
  isImportant: boolean;
  note?: {
    content: string;
    createdAt: Date;
    updatedAt: Date;
  };
  tags: string[];
}

export class QuestionBankDetailResponseDto extends QuestionBankResponseDto {
  questions: QuestionResponseDto[];
}

export class AllNotesResponseDto {
  bankId: string;
  bankTitle: string;
  questionId: string;
  question: string;
  note: {
    content: string;
    createdAt: Date;
    updatedAt: Date;
  };
}

