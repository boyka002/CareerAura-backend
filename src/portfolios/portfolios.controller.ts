import {
  Controller,
  Post,
  Get,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ClassSerializerInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { PortfoliosService } from './portfolios.service';
import { CreatePortfolioDto, UpdatePortfolioDto } from './dto/portfolio.dto';
import { FirebaseAuthGuard } from '../shared/guards/firebase-auth.guard';
import { User, type AuthenticatedUser } from '../shared/decorators/user.decorator';
import { ApiResponseDto, SearchDto } from '../shared/dto/common.dto';
import { Portfolio } from './schemas/portfolio.schema';

@ApiTags('Portfolios')
@Controller('portfolios')
@UseInterceptors(ClassSerializerInterceptor)
export class PortfoliosController {
  constructor(private readonly portfoliosService: PortfoliosService) {}

  @Post()
  @UseGuards(FirebaseAuthGuard)
  @ApiBearerAuth('firebase-auth')
  @ApiOperation({ summary: 'Create a new portfolio' })
  @ApiResponse({
    status: 201,
    description: 'Portfolio created successfully',
  })
  async create(
    @User() user: AuthenticatedUser,
    @Body() createPortfolioDto: CreatePortfolioDto,
  ): Promise<ApiResponseDto<Portfolio>> {
    const portfolio = await this.portfoliosService.create(user.uid, createPortfolioDto);

    return {
      success: true,
      message: 'Portfolio created successfully',
      data: portfolio,
    };
  }

  @Get('me')
  @UseGuards(FirebaseAuthGuard)
  @ApiBearerAuth('firebase-auth')
  @ApiOperation({ summary: 'Get current user portfolio' })
  @ApiResponse({
    status: 200,
    description: 'Portfolio retrieved successfully',
  })
  async getMyPortfolio(@User() user: AuthenticatedUser): Promise<ApiResponseDto<Portfolio>> {
    const portfolio = await this.portfoliosService.findUserPortfolio(user.uid);

    return {
      success: true,
      message: 'Portfolio retrieved successfully',
      data: portfolio,
    };
  }

  @Put('me')
  @UseGuards(FirebaseAuthGuard)
  @ApiBearerAuth('firebase-auth')
  @ApiOperation({ summary: 'Update current user portfolio' })
  @ApiResponse({
    status: 200,
    description: 'Portfolio updated successfully',
  })
  async update(
    @User() user: AuthenticatedUser,
    @Body() updatePortfolioDto: UpdatePortfolioDto,
  ): Promise<ApiResponseDto<Portfolio>> {
    const portfolio = await this.portfoliosService.update(user.uid, updatePortfolioDto);

    return {
      success: true,
      message: 'Portfolio updated successfully',
      data: portfolio,
    };
  }

  @Delete('me')
  @UseGuards(FirebaseAuthGuard)
  @ApiBearerAuth('firebase-auth')
  @ApiOperation({ summary: 'Delete current user portfolio' })
  @ApiResponse({
    status: 200,
    description: 'Portfolio deleted successfully',
  })
  async delete(@User() user: AuthenticatedUser): Promise<ApiResponseDto<null>> {
    await this.portfoliosService.delete(user.uid);

    return {
      success: true,
      message: 'Portfolio deleted successfully',
      data: null,
    };
  }

  @Put('me/publish')
  @UseGuards(FirebaseAuthGuard)
  @ApiBearerAuth('firebase-auth')
  @ApiOperation({ summary: 'Publish current user portfolio' })
  @ApiResponse({
    status: 200,
    description: 'Portfolio published successfully',
  })
  async publish(@User() user: AuthenticatedUser): Promise<ApiResponseDto<Portfolio>> {
    const portfolio = await this.portfoliosService.publish(user.uid);

    return {
      success: true,
      message: 'Portfolio published successfully',
      data: portfolio,
    };
  }

  @Put('me/unpublish')
  @UseGuards(FirebaseAuthGuard)
  @ApiBearerAuth('firebase-auth')
  @ApiOperation({ summary: 'Unpublish current user portfolio' })
  @ApiResponse({
    status: 200,
    description: 'Portfolio unpublished successfully',
  })
  async unpublish(@User() user: AuthenticatedUser): Promise<ApiResponseDto<Portfolio>> {
    const portfolio = await this.portfoliosService.unpublish(user.uid);

    return {
      success: true,
      message: 'Portfolio unpublished successfully',
      data: portfolio,
    };
  }

  @Get('templates')
  @ApiOperation({ summary: 'Get available portfolio templates' })
  @ApiResponse({
    status: 200,
    description: 'Templates retrieved successfully',
  })
  async getTemplates(): Promise<ApiResponseDto<any[]>> {
    const templates = await this.portfoliosService.getTemplates();

    return {
      success: true,
      message: 'Templates retrieved successfully',
      data: templates,
    };
  }

  @Get('featured')
  @ApiOperation({ summary: 'Get featured portfolios' })
  @ApiResponse({
    status: 200,
    description: 'Featured portfolios retrieved successfully',
  })
  async getFeatured(@Query('limit') limit?: number): Promise<ApiResponseDto<Portfolio[]>> {
    const portfolios = await this.portfoliosService.getFeaturedPortfolios(limit);

    return {
      success: true,
      message: 'Featured portfolios retrieved successfully',
      data: portfolios,
    };
  }

  @Get('search')
  @ApiOperation({ summary: 'Search portfolios' })
  @ApiResponse({
    status: 200,
    description: 'Search results retrieved successfully',
  })
  async search(@Query() query: SearchDto): Promise<ApiResponseDto<Portfolio[]>> {
    const { portfolios, total } = await this.portfoliosService.searchPortfolios(
      query.search || '',
      query.page,
      query.limit,
    );

    const totalPages = Math.ceil(total / query.getLimit());

    return {
      success: true,
      message: 'Search results retrieved successfully',
      data: portfolios,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    };
  }

  @Get(':username')
  @ApiOperation({ summary: 'Get portfolio by username' })
  @ApiResponse({
    status: 200,
    description: 'Portfolio retrieved successfully',
  })
  async getByUsername(@Param('username') username: string): Promise<ApiResponseDto<Portfolio>> {
    const portfolio = await this.portfoliosService.findByUsername(username);

    return {
      success: true,
      message: 'Portfolio retrieved successfully',
      data: portfolio,
    };
  }
}
