import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';

export class SyncUserDto {
  @ApiProperty()
  @IsString()
  username: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  profilePicture?: string;
}

export class AuthResponseDto {
  @ApiProperty()
  _id: string;

  @ApiProperty()
  firebaseUid: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  username: string;

  @ApiProperty({ required: false })
  firstName?: string;

  @ApiProperty({ required: false })
  lastName?: string;

  @ApiProperty({ required: false })
  profilePicture?: string;

  @ApiProperty({ enum: ['free', 'premium'] })
  tier: 'free' | 'premium';

  @ApiProperty()
  resumeCredits: number;

  @ApiProperty()
  interviewCredits: number;

  @ApiProperty({ required: false })
  subscriptionPlan?: string;

  @ApiProperty({ required: false })
  subscriptionExpiry?: Date;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty()
  isNewUser: boolean;
}
