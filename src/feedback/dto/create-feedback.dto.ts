import { IsEnum, IsNotEmpty, IsString } from 'class-validator';

export class CreateFeedbackDto {
    @IsEnum(['bug', 'feedback', 'feature_request'])
    @IsNotEmpty()
    type: string;

    @IsString()
    @IsNotEmpty()
    title: string;

    @IsString()
    @IsNotEmpty()
    description: string;
}
