import {
  Controller,
  Post,
  Body,
  UseGuards,
  ClassSerializerInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { SyncUserDto, AuthResponseDto } from './dto/auth.dto';
import { FirebaseAuthGuard } from '../shared/guards/firebase-auth.guard';
import { User, type AuthenticatedUser } from '../shared/decorators/user.decorator';
import { ApiResponseDto } from '../shared/dto/common.dto';

@ApiTags('Authentication')
@Controller('auth')
@UseInterceptors(ClassSerializerInterceptor)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('sync')
  @UseGuards(FirebaseAuthGuard)
  @ApiBearerAuth('firebase-auth')
  @ApiOperation({ 
    summary: 'Sync user with Firebase authentication',
    description: 'Creates a new user profile or updates existing user login time'
  })
  @ApiResponse({
    status: 201,
    description: 'User synced successfully',
    type: AuthResponseDto,
  })
  @ApiResponse({
    status: 409,
    description: 'Username already taken',
  })
  async syncUser(
    @User() user: AuthenticatedUser,
    @Body() syncUserDto: SyncUserDto,
  ): Promise<ApiResponseDto<AuthResponseDto>> {
    const { user: syncedUser, isNewUser } = await this.authService.syncUser(
      user.uid,
      user.email,
      syncUserDto,
    );

    const rawUser = (syncedUser as any).toObject?.() || (syncedUser as any);
    const response: AuthResponseDto = {
      ...rawUser,
      interviewCredits: rawUser.interviewCredits ?? 3,
      isNewUser,
    };

    return {
      success: true,
      message: isNewUser ? 'User created successfully' : 'User synced successfully',
      data: response,
    };
  }
}
