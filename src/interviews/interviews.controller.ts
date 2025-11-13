import {
  Controller,
  Post,
  Get,
  Put,
  Delete,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  ClassSerializerInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { InterviewsService } from './interviews.service';
import { InterviewScheduleService } from './interview-schedule.service';
import {
  StartInterviewDto,
  SubmitAnswerDto,
  InterviewResponseDto,
} from './dto/interview.dto';
import {
  CreateInterviewScheduleDto,
  UpdateInterviewScheduleDto,
  QueryInterviewScheduleDto,
} from './dto/schedule-interview.dto';
import { FirebaseAuthGuard } from '../shared/guards/firebase-auth.guard';
import { User, type AuthenticatedUser } from '../shared/decorators/user.decorator';
import { ApiResponseDto, PaginationDto } from '../shared/dto/common.dto';

@ApiTags('Interviews')
@Controller('interviews')
@UseGuards(FirebaseAuthGuard)
@ApiBearerAuth('firebase-auth')
@UseInterceptors(ClassSerializerInterceptor)
export class InterviewsController {
  constructor(
    private readonly interviewsService: InterviewsService,
    private readonly scheduleService: InterviewScheduleService,
  ) {}

  // Helper to convert Mongoose document to plain object with string _id
  private toPlainObject(doc: any): any {
    const plain = doc.toObject();
    return {
      ...plain,
      _id: doc._id.toString(),
    };
  }

  @Get('test-gemini')
  @ApiOperation({ summary: 'Test Gemini AI integration' })
  @ApiResponse({
    status: 200,
    description: 'Gemini test results',
  })
  async testGemini(): Promise<any> {
    return await this.interviewsService.testGeminiIntegration();
  }

  @Post('start')
  @ApiOperation({ summary: 'Start a new mock interview session' })
  @ApiResponse({
    status: 201,
    description: 'Interview session started successfully',
    type: InterviewResponseDto,
  })
  async startInterview(
    @User() user: AuthenticatedUser,
    @Body() startInterviewDto: StartInterviewDto,
  ): Promise<ApiResponseDto<InterviewResponseDto>> {
    const interview = await this.interviewsService.startInterview(
      user.uid,
      startInterviewDto,
    );

    return {
      success: true,
      message: 'Interview session started successfully',
      data: interview,
    };
  }

  @Post('answer')
  @ApiOperation({ summary: 'Submit an answer to an interview question' })
  @ApiResponse({
    status: 200,
    description: 'Answer submitted successfully',
    type: InterviewResponseDto,
  })
  async submitAnswer(
    @User() user: AuthenticatedUser,
    @Body() submitAnswerDto: SubmitAnswerDto,
  ): Promise<ApiResponseDto<InterviewResponseDto>> {
    const interview = await this.interviewsService.submitAnswer(
      user.uid,
      submitAnswerDto,
    );

    return {
      success: true,
      message: 'Answer submitted successfully',
      data: interview,
    };
  }

  @Get('session/:sessionId')
  @ApiOperation({ summary: 'Get interview session details' })
  @ApiResponse({
    status: 200,
    description: 'Interview session retrieved successfully',
    type: InterviewResponseDto,
  })
  async getSession(
    @User() user: AuthenticatedUser,
    @Param('sessionId') sessionId: string,
  ): Promise<ApiResponseDto<InterviewResponseDto>> {
    const interview = await this.interviewsService.getInterviewSession(
      user.uid,
      sessionId,
    );

    return {
      success: true,
      message: 'Interview session retrieved successfully',
      data: interview,
    };
  }

  @Get('history')
  @ApiOperation({ summary: 'Get user interview history' })
  @ApiResponse({
    status: 200,
    description: 'Interview history retrieved successfully',
    type: [InterviewResponseDto],
  })
  async getHistory(
    @User() user: AuthenticatedUser,
    @Query() query: PaginationDto,
  ): Promise<ApiResponseDto<InterviewResponseDto[]>> {
    const { interviews, total } = await this.interviewsService.getUserInterviews(
      user.uid,
      query.page,
      query.limit,
    );

    const totalPages = Math.ceil(total / query.getLimit());

    return {
      success: true,
      message: 'Interview history retrieved successfully',
      data: interviews,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    };
  }

  @Put('session/:sessionId/abandon')
  @ApiOperation({ summary: 'Abandon an active interview session' })
  @ApiResponse({
    status: 200,
    description: 'Interview session abandoned successfully',
    type: InterviewResponseDto,
  })
  async abandonSession(
    @User() user: AuthenticatedUser,
    @Param('sessionId') sessionId: string,
  ): Promise<ApiResponseDto<InterviewResponseDto>> {
    const interview = await this.interviewsService.abandonInterview(
      user.uid,
      sessionId,
    );

    return {
      success: true,
      message: 'Interview session abandoned successfully',
      data: interview,
    };
  }

  @Post('session/:sessionId/end')
  @ApiOperation({ summary: 'Complete an interview session' })
  @ApiResponse({
    status: 200,
    description: 'Interview session completed successfully',
    type: InterviewResponseDto,
  })
  async endSession(
    @User() user: AuthenticatedUser,
    @Param('sessionId') sessionId: string,
  ): Promise<ApiResponseDto<InterviewResponseDto>> {
    const interview = await this.interviewsService.completeInterview(
      user.uid,
      sessionId,
    );

    return {
      success: true,
      message: 'Interview session completed successfully',
      data: interview,
    };
  }

  @Get('analytics')
  @ApiOperation({ summary: 'Get interview analytics and performance statistics' })
  @ApiResponse({
    status: 200,
    description: 'Interview analytics retrieved successfully',
  })
  async getAnalytics(
    @User() user: AuthenticatedUser,
  ): Promise<ApiResponseDto<any>> {
    const analytics = await this.interviewsService.getInterviewAnalytics(user.uid);

    return {
      success: true,
      message: 'Interview analytics retrieved successfully',
      data: analytics,
    };
  }

  // ==================== INTERVIEW SCHEDULE ENDPOINTS ====================

  @Post('schedule')
  @ApiOperation({ summary: 'Schedule a new interview' })
  @ApiResponse({ status: 201, description: 'Interview scheduled successfully' })
  async scheduleInterview(
    @User() user: AuthenticatedUser,
    @Body() createDto: CreateInterviewScheduleDto,
  ): Promise<ApiResponseDto<any>> {
    const interview = await this.scheduleService.create(user.uid, createDto);

    return {
      success: true,
      message: 'Interview scheduled successfully',
      data: this.toPlainObject(interview),
    };
  }

  @Get('schedule')
  @ApiOperation({ summary: 'Get all scheduled interviews' })
  @ApiResponse({ status: 200, description: 'Interviews retrieved successfully' })
  async getAllScheduledInterviews(
    @User() user: AuthenticatedUser,
    @Query() query: QueryInterviewScheduleDto,
  ): Promise<ApiResponseDto<any>> {
    const result = await this.scheduleService.findAll(user.uid, query);

    return {
      success: true,
      message: 'Interviews retrieved successfully',
      data: result.interviews.map(i => this.toPlainObject(i)),
      meta: result.pagination,
    };
  }

  @Get('schedule/upcoming')
  @ApiOperation({ summary: 'Get upcoming interviews (next 30 days)' })
  @ApiResponse({ status: 200, description: 'Upcoming interviews retrieved successfully' })
  async getUpcomingInterviews(
    @User() user: AuthenticatedUser,
    @Query('limit') limit?: number,
  ): Promise<ApiResponseDto<any>> {
    const interviews = await this.scheduleService.getUpcoming(user.uid, limit);

    return {
      success: true,
      message: 'Upcoming interviews retrieved successfully',
      data: interviews.map(i => this.toPlainObject(i)),
    };
  }

  @Get('schedule/past')
  @ApiOperation({ summary: 'Get past interviews' })
  @ApiResponse({ status: 200, description: 'Past interviews retrieved successfully' })
  async getPastInterviews(
    @User() user: AuthenticatedUser,
    @Query('limit') limit?: number,
  ): Promise<ApiResponseDto<any>> {
    const interviews = await this.scheduleService.getPast(user.uid, limit);

    return {
      success: true,
      message: 'Past interviews retrieved successfully',
      data: interviews.map(i => this.toPlainObject(i)),
    };
  }

  @Get('schedule/statistics')
  @ApiOperation({ summary: 'Get interview schedule statistics' })
  @ApiResponse({ status: 200, description: 'Statistics retrieved successfully' })
  async getScheduleStatistics(
    @User() user: AuthenticatedUser,
  ): Promise<ApiResponseDto<any>> {
    const stats = await this.scheduleService.getStatistics(user.uid);

    return {
      success: true,
      message: 'Statistics retrieved successfully',
      data: stats,
    };
  }

  @Get('schedule/:id')
  @ApiOperation({ summary: 'Get interview by ID' })
  @ApiResponse({ status: 200, description: 'Interview retrieved successfully' })
  async getScheduledInterview(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ApiResponseDto<any>> {
    const interview = await this.scheduleService.findOne(user.uid, id);

    return {
      success: true,
      message: 'Interview retrieved successfully',
      data: this.toPlainObject(interview),
    };
  }

  @Put('schedule/:id')
  @ApiOperation({ summary: 'Update scheduled interview' })
  @ApiResponse({ status: 200, description: 'Interview updated successfully' })
  async updateScheduledInterview(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() updateDto: UpdateInterviewScheduleDto,
  ): Promise<ApiResponseDto<any>> {
    const interview = await this.scheduleService.update(user.uid, id, updateDto);

    return {
      success: true,
      message: 'Interview updated successfully',
      data: this.toPlainObject(interview),
    };
  }

  @Patch('schedule/:id/complete')
  @ApiOperation({ summary: 'Mark interview as completed' })
  @ApiResponse({ status: 200, description: 'Interview marked as completed' })
  async completeInterview(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { feedback?: string; rating?: number; outcome?: string },
  ): Promise<ApiResponseDto<any>> {
    const interview = await this.scheduleService.markAsCompleted(
      user.uid,
      id,
      body.feedback,
      body.rating,
      body.outcome,
    );

    return {
      success: true,
      message: 'Interview marked as completed',
      data: this.toPlainObject(interview),
    };
  }

  @Patch('schedule/:id/cancel')
  @ApiOperation({ summary: 'Cancel scheduled interview' })
  @ApiResponse({ status: 200, description: 'Interview cancelled successfully' })
  async cancelInterview(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ApiResponseDto<any>> {
    const interview = await this.scheduleService.cancel(user.uid, id);

    return {
      success: true,
      message: 'Interview cancelled successfully',
      data: this.toPlainObject(interview),
    };
  }

  @Delete('schedule/:id')
  @ApiOperation({ summary: 'Delete scheduled interview' })
  @ApiResponse({ status: 200, description: 'Interview deleted successfully' })
  async deleteScheduledInterview(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ApiResponseDto<any>> {
    await this.scheduleService.remove(user.uid, id);

    return {
      success: true,
      message: 'Interview deleted successfully',
      data: null,
    };
  }
}
