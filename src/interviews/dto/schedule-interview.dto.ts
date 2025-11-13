import { 
  IsString, 
  IsNotEmpty, 
  IsDate, 
  IsNumber, 
  IsEnum, 
  IsOptional, 
  IsArray, 
  IsBoolean, 
  IsUrl,
  Min,
  Max,
  IsEmail
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InterviewType, InterviewStatus } from '../schemas/interview-schedule.schema';

export class CreateInterviewScheduleDto {
  @ApiProperty({ description: 'Company name', example: 'Google' })
  @IsString()
  @IsNotEmpty()
  companyName: string;

  @ApiProperty({ description: 'Position/Role', example: 'Senior Software Engineer' })
  @IsString()
  @IsNotEmpty()
  position: string;

  @ApiPropertyOptional({ description: 'Company website', example: 'https://google.com' })
  @IsOptional()
  @IsUrl({}, { message: 'Company website must be a valid URL' })
  companyWebsite?: string;

  @ApiPropertyOptional({ description: 'Job description' })
  @IsOptional()
  @IsString()
  jobDescription?: string;

  @ApiProperty({ description: 'Scheduled date and time', example: '2025-10-15T10:00:00Z' })
  @Type(() => Date)
  @IsDate()
  scheduledDate: Date;

  @ApiProperty({ description: 'Duration in minutes', example: 60 })
  @IsNumber()
  @Min(15)
  @Max(480)
  duration: number;

  @ApiProperty({ 
    description: 'Type of interview', 
    enum: InterviewType,
    example: InterviewType.TECHNICAL 
  })
  @IsEnum(InterviewType)
  interviewType: InterviewType;

  @ApiPropertyOptional({ description: 'Interviewer name', example: 'John Doe' })
  @IsOptional()
  @IsString()
  interviewerName?: string;

  @ApiPropertyOptional({ description: 'Interviewer email', example: 'john@google.com' })
  @IsOptional()
  @IsEmail()
  interviewerEmail?: string;

  @ApiPropertyOptional({ description: 'Interviewer phone', example: '+1234567890' })
  @IsOptional()
  @IsString()
  interviewerPhone?: string;

  @ApiPropertyOptional({ description: 'Meeting link', example: 'https://meet.google.com/abc-defg-hij' })
  @IsOptional()
  @IsUrl({}, { message: 'Meeting link must be a valid URL' })
  meetingLink?: string;

  @ApiPropertyOptional({ description: 'Physical location', example: 'Google Office, Building 40' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'Meeting platform', example: 'Google Meet' })
  @IsOptional()
  @IsString()
  meetingPlatform?: string;

  @ApiPropertyOptional({ description: 'Preparation notes', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  preparationNotes?: string[];

  @ApiPropertyOptional({ description: 'Research links', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  researchLinks?: string[];

  @ApiPropertyOptional({ description: 'Key topics to prepare', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  keyTopics?: string[];

  @ApiPropertyOptional({ description: 'Additional notes' })
  @IsOptional()
  @IsString()
  additionalNotes?: string;

  @ApiPropertyOptional({ description: 'Enable email reminder', default: true })
  @IsOptional()
  @IsBoolean()
  emailReminder?: boolean;

  @ApiPropertyOptional({ description: 'Enable push notification reminder', default: true })
  @IsOptional()
  @IsBoolean()
  pushReminder?: boolean;
}

export class UpdateInterviewScheduleDto {
  @ApiPropertyOptional({ description: 'Company name' })
  @IsOptional()
  @IsString()
  companyName?: string;

  @ApiPropertyOptional({ description: 'Position/Role' })
  @IsOptional()
  @IsString()
  position?: string;

  @ApiPropertyOptional({ description: 'Company website' })
  @IsOptional()
  @IsUrl({}, { message: 'Company website must be a valid URL' })
  companyWebsite?: string;

  @ApiPropertyOptional({ description: 'Job description' })
  @IsOptional()
  @IsString()
  jobDescription?: string;

  @ApiPropertyOptional({ description: 'Scheduled date and time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  scheduledDate?: Date;

  @ApiPropertyOptional({ description: 'Duration in minutes' })
  @IsOptional()
  @IsNumber()
  @Min(15)
  @Max(480)
  duration?: number;

  @ApiPropertyOptional({ description: 'Type of interview', enum: InterviewType })
  @IsOptional()
  @IsEnum(InterviewType)
  interviewType?: InterviewType;

  @ApiPropertyOptional({ description: 'Interview status', enum: InterviewStatus })
  @IsOptional()
  @IsEnum(InterviewStatus)
  status?: InterviewStatus;

  @ApiPropertyOptional({ description: 'Interviewer name' })
  @IsOptional()
  @IsString()
  interviewerName?: string;

  @ApiPropertyOptional({ description: 'Interviewer email' })
  @IsOptional()
  @IsEmail()
  interviewerEmail?: string;

  @ApiPropertyOptional({ description: 'Interviewer phone' })
  @IsOptional()
  @IsString()
  interviewerPhone?: string;

  @ApiPropertyOptional({ description: 'Meeting link' })
  @IsOptional()
  @IsUrl({}, { message: 'Meeting link must be a valid URL' })
  meetingLink?: string;

  @ApiPropertyOptional({ description: 'Physical location' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'Meeting platform' })
  @IsOptional()
  @IsString()
  meetingPlatform?: string;

  @ApiPropertyOptional({ description: 'Preparation notes', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  preparationNotes?: string[];

  @ApiPropertyOptional({ description: 'Research links', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  researchLinks?: string[];

  @ApiPropertyOptional({ description: 'Key topics to prepare', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  keyTopics?: string[];

  @ApiPropertyOptional({ description: 'Additional notes' })
  @IsOptional()
  @IsString()
  additionalNotes?: string;

  @ApiPropertyOptional({ description: 'Enable email reminder' })
  @IsOptional()
  @IsBoolean()
  emailReminder?: boolean;

  @ApiPropertyOptional({ description: 'Enable push notification reminder' })
  @IsOptional()
  @IsBoolean()
  pushReminder?: boolean;

  @ApiPropertyOptional({ description: 'Feedback after interview' })
  @IsOptional()
  @IsString()
  feedback?: string;

  @ApiPropertyOptional({ description: 'Performance rating (1-5)' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  performanceRating?: number;

  @ApiPropertyOptional({ description: 'Interview outcome' })
  @IsOptional()
  @IsString()
  outcome?: string;
}

export class QueryInterviewScheduleDto {
  @ApiPropertyOptional({ description: 'Filter by status', enum: InterviewStatus })
  @IsOptional()
  @IsEnum(InterviewStatus)
  status?: InterviewStatus;

  @ApiPropertyOptional({ description: 'Filter by interview type', enum: InterviewType })
  @IsOptional()
  @IsEnum(InterviewType)
  interviewType?: InterviewType;

  @ApiPropertyOptional({ description: 'Start date for range filter' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startDate?: Date;

  @ApiPropertyOptional({ description: 'End date for range filter' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endDate?: Date;

  @ApiPropertyOptional({ description: 'Page number', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ description: 'Items per page', default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number;
}

