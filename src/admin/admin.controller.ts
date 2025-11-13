import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
  ClassSerializerInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import {
  AdminUserSearchDto,
  BlockUserDto,
  AdminUserResponseDto,
  AnalyticsResponseDto,
} from './dto/admin.dto';
import { FirebaseAuthGuard } from '../shared/guards/firebase-auth.guard';
import { AdminGuard } from './guards/admin.guard';
import { ApiResponseDto } from '../shared/dto/common.dto';

@ApiTags('Admin')
@Controller('admin')
@UseGuards(FirebaseAuthGuard, AdminGuard)
@ApiBearerAuth('firebase-auth')
@UseInterceptors(ClassSerializerInterceptor)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('users')
  @ApiOperation({ summary: 'Get all users (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Users retrieved successfully',
    type: [AdminUserResponseDto],
  })
  async getAllUsers(
    @Query() query: AdminUserSearchDto,
  ): Promise<ApiResponseDto<AdminUserResponseDto[]>> {
    const { users, total } = await this.adminService.getAllUsers(
      query.page,
      query.limit,
      {
        tier: query.tier,
        subscriptionPlan: query.subscriptionPlan,
        search: query.search,
        createdAfter: query.createdAfter,
        createdBefore: query.createdBefore,
      },
    );

    const totalPages = Math.ceil(total / query.getLimit());

    const userDtos = users.map(user => ({
      ...(user as any).toObject(),
      subscriptionPlan: user.subscriptionPlan || undefined,
    }));

    return {
      success: true,
      message: 'Users retrieved successfully',
      data: userDtos,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    };
  }

  @Get('users/:id')
  @ApiOperation({ summary: 'Get user details (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'User details retrieved successfully',
  })
  async getUserDetails(@Param('id') id: string): Promise<ApiResponseDto<any>> {
    const userDetails = await this.adminService.getUserDetails(id);

    return {
      success: true,
      message: 'User details retrieved successfully',
      data: userDetails,
    };
  }

  @Post('users/:id/block')
  @ApiOperation({ summary: 'Block a user (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'User blocked successfully',
  })
  async blockUser(
    @Param('id') id: string,
    @Body() blockUserDto: BlockUserDto,
  ): Promise<ApiResponseDto<AdminUserResponseDto>> {
    const user = await this.adminService.blockUser(id, blockUserDto.reason);

    const userDto = {
      ...(user as any).toObject(),
      subscriptionPlan: user.subscriptionPlan || undefined,
    };

    return {
      success: true,
      message: 'User blocked successfully',
      data: userDto,
    };
  }

  @Post('users/:id/unblock')
  @ApiOperation({ summary: 'Unblock a user (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'User unblocked successfully',
  })
  async unblockUser(@Param('id') id: string): Promise<ApiResponseDto<AdminUserResponseDto>> {
    const user = await this.adminService.unblockUser(id);

    const userDto = {
      ...(user as any).toObject(),
      subscriptionPlan: user.subscriptionPlan || undefined,
    };

    return {
      success: true,
      message: 'User unblocked successfully',
      data: userDto,
    };
  }

  @Get('analytics')
  @ApiOperation({ summary: 'Get platform analytics (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Analytics retrieved successfully',
    type: AnalyticsResponseDto,
  })
  async getAnalytics(): Promise<ApiResponseDto<AnalyticsResponseDto>> {
    const analytics = await this.adminService.getAnalytics();

    return {
      success: true,
      message: 'Analytics retrieved successfully',
      data: analytics,
    };
  }

  @Get('health')
  @ApiOperation({ summary: 'Get system health status (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'System health retrieved successfully',
  })
  async getSystemHealth(): Promise<ApiResponseDto<any>> {
    const health = await this.adminService.getSystemHealth();

    return {
      success: true,
      message: 'System health retrieved successfully',
      data: health,
    };
  }
}
