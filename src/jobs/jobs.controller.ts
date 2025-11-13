import {
  Controller,
  Get,
  Post,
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
import { JobsService } from './jobs.service';
import { CreateJobDto, UpdateJobDto, AddNoteDto, JobSearchDto } from './dto/job.dto';
import { FirebaseAuthGuard } from '../shared/guards/firebase-auth.guard';
import { User, type AuthenticatedUser } from '../shared/decorators/user.decorator';
import { ApiResponseDto } from '../shared/dto/common.dto';
import { Job } from './schemas/job.schema';

@ApiTags('Jobs')
@Controller('jobs')
@UseGuards(FirebaseAuthGuard)
@ApiBearerAuth('firebase-auth')
@UseInterceptors(ClassSerializerInterceptor)
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new job entry' })
  @ApiResponse({
    status: 201,
    description: 'Job created successfully',
  })
  async create(
    @User() user: AuthenticatedUser,
    @Body() createJobDto: CreateJobDto,
  ): Promise<ApiResponseDto<Job>> {
    const job = await this.jobsService.create(user.uid, createJobDto);

    return {
      success: true,
      message: 'Job created successfully',
      data: job,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get all jobs for the current user' })
  @ApiResponse({
    status: 200,
    description: 'Jobs retrieved successfully',
  })
  async findAll(
    @User() user: AuthenticatedUser,
    @Query() query: JobSearchDto,
  ): Promise<ApiResponseDto<Job[]>> {
    const { jobs, total } = await this.jobsService.findAll(
      user.uid,
      query.page,
      query.limit,
      {
        status: query.status,
        company: query.company,
        location: query.location,
        jobType: query.jobType,
        search: query.search,
        isArchived: query.isArchived,
      },
    );

    const totalPages = Math.ceil(total / query.getLimit());

    return {
      success: true,
      message: 'Jobs retrieved successfully',
      data: jobs,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    };
  }

  @Get('statistics')
  @ApiOperation({ summary: 'Get job application statistics' })
  @ApiResponse({
    status: 200,
    description: 'Statistics retrieved successfully',
  })
  async getStatistics(@User() user: AuthenticatedUser): Promise<ApiResponseDto<any>> {
    const statistics = await this.jobsService.getStatistics(user.uid);

    return {
      success: true,
      message: 'Statistics retrieved successfully',
      data: statistics,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific job by ID' })
  @ApiResponse({
    status: 200,
    description: 'Job retrieved successfully',
  })
  async findOne(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ApiResponseDto<Job>> {
    const job = await this.jobsService.findOne(user.uid, id);

    return {
      success: true,
      message: 'Job retrieved successfully',
      data: job,
    };
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a job' })
  @ApiResponse({
    status: 200,
    description: 'Job updated successfully',
  })
  async update(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() updateJobDto: UpdateJobDto,
  ): Promise<ApiResponseDto<Job>> {
    const job = await this.jobsService.update(user.uid, id, updateJobDto);

    return {
      success: true,
      message: 'Job updated successfully',
      data: job,
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a job' })
  @ApiResponse({
    status: 200,
    description: 'Job deleted successfully',
  })
  async remove(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ApiResponseDto<null>> {
    await this.jobsService.remove(user.uid, id);

    return {
      success: true,
      message: 'Job deleted successfully',
      data: null,
    };
  }

  @Post(':id/notes')
  @ApiOperation({ summary: 'Add a note to a job' })
  @ApiResponse({
    status: 201,
    description: 'Note added successfully',
  })
  async addNote(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() addNoteDto: AddNoteDto,
  ): Promise<ApiResponseDto<Job>> {
    const job = await this.jobsService.addNote(user.uid, id, addNoteDto);

    return {
      success: true,
      message: 'Note added successfully',
      data: job,
    };
  }

  @Delete(':id/notes/:noteId')
  @ApiOperation({ summary: 'Remove a note from a job' })
  @ApiResponse({
    status: 200,
    description: 'Note removed successfully',
  })
  async removeNote(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('noteId') noteId: string,
  ): Promise<ApiResponseDto<Job>> {
    const job = await this.jobsService.removeNote(user.uid, id, noteId);

    return {
      success: true,
      message: 'Note removed successfully',
      data: job,
    };
  }

  @Put(':id/archive')
  @ApiOperation({ summary: 'Archive a job' })
  @ApiResponse({
    status: 200,
    description: 'Job archived successfully',
  })
  async archive(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ApiResponseDto<Job>> {
    const job = await this.jobsService.archive(user.uid, id);

    return {
      success: true,
      message: 'Job archived successfully',
      data: job,
    };
  }

  @Put(':id/unarchive')
  @ApiOperation({ summary: 'Unarchive a job' })
  @ApiResponse({
    status: 200,
    description: 'Job unarchived successfully',
  })
  async unarchive(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ApiResponseDto<Job>> {
    const job = await this.jobsService.unarchive(user.uid, id);

    return {
      success: true,
      message: 'Job unarchived successfully',
      data: job,
    };
  }
}
