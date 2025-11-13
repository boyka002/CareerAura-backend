import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsEnum, IsArray, IsOptional, IsNumber } from 'class-validator';

export class StartInterviewDto {
  @ApiProperty()
  @IsString()
  jobRole: string;

  @ApiProperty({ enum: ['easy', 'medium', 'hard', 'mixed'] })
  @IsEnum(['easy', 'medium', 'hard', 'mixed'])
  difficulty: 'easy' | 'medium' | 'hard' | 'mixed';

  @ApiProperty({ enum: ['fresher', 'junior', 'mid', 'senior', 'lead'] })
  @IsEnum(['fresher', 'junior', 'mid', 'senior', 'lead'])
  experience: 'fresher' | 'junior' | 'mid' | 'senior' | 'lead';

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  categories?: string[];

  @ApiProperty({ required: false, default: 10 })
  @IsOptional()
  @IsNumber()
  questionCount?: number;
}

export class SubmitAnswerDto {
  @ApiProperty()
  @IsString()
  sessionId: string;

  @ApiProperty()
  @IsString()
  questionId: string;

  @ApiProperty()
  @IsString()
  answer: string;
}

export class InterviewQuestionDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  question: string;

  @ApiProperty()
  category: string;

  @ApiProperty()
  difficulty: string;
}

export class InterviewAnswerDto {
  @ApiProperty()
  questionId: string;

  @ApiProperty()
  answer: string;

  @ApiProperty({ required: false })
  score?: number;

  @ApiProperty({ required: false })
  feedback?: string;

  @ApiProperty()
  answeredAt: Date;
}

export class InterviewFeedbackDto {
  @ApiProperty({ type: [String] })
  strengths: string[];

  @ApiProperty({ type: [String] })
  improvements: string[];

  @ApiProperty({ type: [String] })
  recommendations: string[];
}

export class InterviewResponseDto {
  @ApiProperty()
  _id: string;

  @ApiProperty()
  sessionId: string;

  @ApiProperty()
  jobRole: string;

  @ApiProperty({ enum: ['beginner', 'intermediate', 'advanced'] })
  difficulty: string;

  @ApiProperty({ type: [String] })
  categories: string[];

  @ApiProperty({ type: [InterviewQuestionDto] })
  questions: InterviewQuestionDto[];

  @ApiProperty({ type: [InterviewAnswerDto] })
  answers: InterviewAnswerDto[];

  @ApiProperty({ enum: ['active', 'completed', 'abandoned'] })
  status: string;

  @ApiProperty({ required: false })
  overallScore?: number;

  @ApiProperty({ required: false, type: InterviewFeedbackDto })
  feedback?: InterviewFeedbackDto;

  @ApiProperty({ required: false })
  duration?: number;

  @ApiProperty({ required: false })
  completedAt?: Date;

  @ApiProperty()
  createdAt: Date;
}
