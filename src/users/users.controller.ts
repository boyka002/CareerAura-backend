import {
  Controller,
  Get,
  Put,
  Body,
  UseGuards,
  ClassSerializerInterceptor,
  UseInterceptors,
  NotFoundException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { UpdateUserDto, UserResponseDto } from './dto/user.dto';
import { FirebaseAuthGuard } from '../shared/guards/firebase-auth.guard';
import { User, type AuthenticatedUser } from '../shared/decorators/user.decorator';
import { ApiResponseDto } from '../shared/dto/common.dto';

@ApiTags('Users')
@Controller('users')
@UseGuards(FirebaseAuthGuard)
@ApiBearerAuth('firebase-auth')
@UseInterceptors(ClassSerializerInterceptor)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('profile')
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({
    status: 200,
    description: 'User profile retrieved successfully',
    type: UserResponseDto,
  })
  async getProfile(@User() user: AuthenticatedUser): Promise<ApiResponseDto<UserResponseDto>> {
    const userProfile = await this.usersService.findByFirebaseUid(user.uid);
    
    if (!userProfile) {
      throw new NotFoundException('User profile not found');
    }

    const rawUser = (userProfile as any).toObject();
    const userDto = {
      ...rawUser,
      interviewCredits: rawUser.interviewCredits ?? 3,
      subscriptionPlan: userProfile.subscriptionPlan || undefined,
    };

    return {
      success: true,
      message: 'Profile retrieved successfully',
      data: userDto,
    };
  }

  @Put('profile')
  @ApiOperation({ summary: 'Update current user profile' })
  @ApiResponse({
    status: 200,
    description: 'User profile updated successfully',
    type: UserResponseDto,
  })
  async updateProfile(
    @User() user: AuthenticatedUser,
    @Body() updateUserDto: UpdateUserDto,
  ): Promise<ApiResponseDto<UserResponseDto>> {
    const updatedUser = await this.usersService.update(user.uid, updateUserDto);
    
    const rawUpdated = (updatedUser as any).toObject();
    const userDto = {
      ...rawUpdated,
      interviewCredits: rawUpdated.interviewCredits ?? 3,
      subscriptionPlan: updatedUser.subscriptionPlan || undefined,
    };

    return {
      success: true,
      message: 'Profile updated successfully',
      data: userDto,
    };
  }

  @Get('credits')
  @ApiOperation({ summary: 'Get current user credits' })
  @ApiResponse({
    status: 200,
    description: 'User credits retrieved successfully',
  })
  async getCredits(@User() user: AuthenticatedUser): Promise<ApiResponseDto<{ credits: number }>> {
    const userProfile = await this.usersService.findByFirebaseUid(user.uid);
    
    return {
      success: true,
      message: 'Credits retrieved successfully',
      data: { credits: userProfile?.resumeCredits || 0 },
    };
  }
}
