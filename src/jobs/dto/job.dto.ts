import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsEnum,
  IsArray,
  IsNumber,
  IsDateString,
  IsUrl,
  IsBoolean,
  ValidateNested,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { SearchDto } from '../../shared/dto/common.dto';

export class SalaryRangeDto {
  @ApiProperty()
  @IsNumber()
  min: number;

  @ApiProperty()
  @IsNumber()
  max: number;

  @ApiProperty({ default: 'USD' })
  @IsString()
  currency: string;

  @ApiProperty({ enum: ['hourly', 'monthly', 'yearly'] })
  @IsEnum(['hourly', 'monthly', 'yearly'])
  period: 'hourly' | 'monthly' | 'yearly';
}

export class ContactPersonDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  email?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  position?: string;
}

export class CreateJobDto {
  @ApiProperty()
  @IsString()
  title: string;

  @ApiProperty()
  @IsString()
  company: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiProperty({ enum: ['full-time', 'part-time', 'contract', 'freelance', 'internship'], required: false })
  @IsOptional()
  @IsEnum(['full-time', 'part-time', 'contract', 'freelance', 'internship'])
  jobType?: 'full-time' | 'part-time' | 'contract' | 'freelance' | 'internship';

  @ApiProperty({ enum: ['remote', 'hybrid', 'on-site'], required: false })
  @IsOptional()
  @IsEnum(['remote', 'hybrid', 'on-site'])
  workMode?: 'remote' | 'hybrid' | 'on-site';

  @ApiProperty({ type: SalaryRangeDto, required: false })
  @IsOptional()
  @ValidateNested()
  @Type(() => SalaryRangeDto)
  salaryRange?: SalaryRangeDto;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  requirements?: string;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUrl()
  jobUrl?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUrl()
  applicationUrl?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  deadline?: Date;

  @ApiProperty({ required: false, minimum: 1, maximum: 5 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  priority?: number;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  source?: string;

  @ApiProperty({ type: ContactPersonDto, required: false })
  @IsOptional()
  @ValidateNested()
  @Type(() => ContactPersonDto)
  contactPerson?: ContactPersonDto;
}

export class UpdateJobDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  company?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiProperty({ enum: ['full-time', 'part-time', 'contract', 'freelance', 'internship'], required: false })
  @IsOptional()
  @IsEnum(['full-time', 'part-time', 'contract', 'freelance', 'internship'])
  jobType?: 'full-time' | 'part-time' | 'contract' | 'freelance' | 'internship';

  @ApiProperty({ enum: ['remote', 'hybrid', 'on-site'], required: false })
  @IsOptional()
  @IsEnum(['remote', 'hybrid', 'on-site'])
  workMode?: 'remote' | 'hybrid' | 'on-site';

  @ApiProperty({ type: SalaryRangeDto, required: false })
  @IsOptional()
  @ValidateNested()
  @Type(() => SalaryRangeDto)
  salaryRange?: SalaryRangeDto;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  requirements?: string;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUrl()
  jobUrl?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUrl()
  applicationUrl?: string;

  @ApiProperty({ enum: ['saved', 'applied', 'interviewing', 'offered', 'rejected', 'withdrawn'], required: false })
  @IsOptional()
  @IsEnum(['saved', 'applied', 'interviewing', 'offered', 'rejected', 'withdrawn'])
  status?: 'saved' | 'applied' | 'interviewing' | 'offered' | 'rejected' | 'withdrawn';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  appliedDate?: Date;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  deadline?: Date;

  @ApiProperty({ required: false, minimum: 1, maximum: 5 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  priority?: number;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  source?: string;

  @ApiProperty({ type: ContactPersonDto, required: false })
  @IsOptional()
  @ValidateNested()
  @Type(() => ContactPersonDto)
  contactPerson?: ContactPersonDto;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  isArchived?: boolean;
}

export class AddNoteDto {
  @ApiProperty()
  @IsString()
  content: string;
}

export class JobSearchDto extends SearchDto {
  @ApiProperty({ enum: ['saved', 'applied', 'interviewing', 'offered', 'rejected', 'withdrawn'], required: false })
  @IsOptional()
  @IsEnum(['saved', 'applied', 'interviewing', 'offered', 'rejected', 'withdrawn'])
  status?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  company?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiProperty({ enum: ['full-time', 'part-time', 'contract', 'freelance', 'internship'], required: false })
  @IsOptional()
  @IsEnum(['full-time', 'part-time', 'contract', 'freelance', 'internship'])
  jobType?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  isArchived?: boolean;
}
