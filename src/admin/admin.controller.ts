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
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import {
  AdminUserSearchDto,
  BlockUserDto,
  AdminUserResponseDto,
  AnalyticsResponseDto,
  AdminLoginDto,
  AdminLoginResponseDto,
  AdminStatsResponseDto,
  SystemHealthResponseDto,
  SystemLogDto,
} from './dto/admin.dto';
import { AdminGuard } from './guards/admin.guard';
import { ApiResponseDto, PaginationDto } from '../shared/dto/common.dto';
import { AdminAuthService } from './admin-auth.service';

@ApiTags('Admin')
@Controller('admin')
@UseInterceptors(ClassSerializerInterceptor)
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly adminAuthService: AdminAuthService,
  ) {}

  @Post('auth/login')
  @ApiOperation({ summary: 'Admin login' })
  @ApiResponse({ status: 200, description: 'Admin logged in successfully', type: AdminLoginResponseDto })
  async login(
    @Body() loginDto: AdminLoginDto,
  ): Promise<ApiResponseDto<AdminLoginResponseDto>> {
    const result = await this.adminAuthService.login(loginDto.username, loginDto.password);
    return {
      success: true,
      message: 'Admin logged in successfully',
      data: result,
    };
  }

  @Get('profile')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get admin profile' })
  async getProfile(@Req() req: any): Promise<ApiResponseDto<{ username: string }>> {
    return {
      success: true,
      message: 'Admin profile retrieved successfully',
      data: { username: req.admin.username },
    };
  }

  @Get('users')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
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
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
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
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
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
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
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
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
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

  @Get('stats')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get admin dashboard stats' })
  async getStats(): Promise<ApiResponseDto<AdminStatsResponseDto>> {
    const stats = await this.adminService.getAdminStats();
    return {
      success: true,
      message: 'Admin stats retrieved successfully',
      data: stats,
    };
  }

  @Get('system-health')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get system health status (Admin only)' })
  async getSystemHealth(): Promise<ApiResponseDto<SystemHealthResponseDto>> {
    const health = await this.adminService.getSystemHealth();
    return {
      success: true,
      message: 'System health retrieved successfully',
      data: health,
    };
  }

  @Get('health')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Legacy system health endpoint' })
  async getLegacyHealth(): Promise<ApiResponseDto<SystemHealthResponseDto>> {
    const health = await this.adminService.getSystemHealth();
    return {
      success: true,
      message: 'System health retrieved successfully',
      data: health,
    };
  }

  @Get('logs')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get recent system logs (Admin only)' })
  async getLogs(
    @Query() query: PaginationDto,
  ): Promise<ApiResponseDto<SystemLogDto[]>> {
    const result = await this.adminService.getSystemLogs(query.page, query.limit);
    return {
      success: true,
      message: 'System logs retrieved successfully',
      data: result.logs,
      meta: {
        page: query.page,
        limit: query.limit,
        total: result.total,
        totalPages: Math.ceil(result.total / query.getLimit()),
      },
    };
  }
}
