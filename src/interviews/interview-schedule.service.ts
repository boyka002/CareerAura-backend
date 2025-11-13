import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { InterviewSchedule, InterviewScheduleDocument, InterviewStatus } from './schemas/interview-schedule.schema';
import { CreateInterviewScheduleDto, UpdateInterviewScheduleDto, QueryInterviewScheduleDto } from './dto/schedule-interview.dto';

@Injectable()
export class InterviewScheduleService {
  private readonly logger = new Logger(InterviewScheduleService.name);

  constructor(
    @InjectModel(InterviewSchedule.name) private interviewScheduleModel: Model<InterviewScheduleDocument>,
  ) {}

  /**
   * Create a new interview schedule
   */
  async create(userId: string, createDto: CreateInterviewScheduleDto): Promise<InterviewScheduleDocument> {
    try {
      this.logger.log(`Creating interview schedule for user ${userId}:`, JSON.stringify(createDto));

      // Validate scheduled date is in the future
      const scheduledDate = new Date(createDto.scheduledDate);
      const now = new Date();

      this.logger.log(`Scheduled date: ${scheduledDate.toISOString()}, Now: ${now.toISOString()}`);

      if (scheduledDate <= now) {
        throw new BadRequestException(`Scheduled date must be in the future. Provided: ${scheduledDate.toISOString()}, Current: ${now.toISOString()}`);
      }

      const interview = new this.interviewScheduleModel({
        ...createDto,
        userId: userId, // Use string directly
        status: InterviewStatus.SCHEDULED,
        reminders: [],
      });

      const saved = await interview.save();
      this.logger.log(`Interview scheduled: ${saved._id} for user ${userId}`);

      return saved;
    } catch (error) {
      this.logger.error('Error creating interview schedule:', error.message || error);
      if (error.name === 'ValidationError') {
        this.logger.error('Validation errors:', JSON.stringify(error.errors));
      }
      throw error;
    }
  }

  /**
   * Get all interviews for a user with filters
   */
  async findAll(userId: string, query: QueryInterviewScheduleDto) {
    const { status, interviewType, startDate, endDate, page = 1, limit = 10 } = query;

    const filter: any = {
      userId: userId, // Use string directly
      isDeleted: false,
    };

    if (status) {
      filter.status = status;
    }

    if (interviewType) {
      filter.interviewType = interviewType;
    }

    if (startDate || endDate) {
      filter.scheduledDate = {};
      if (startDate) {
        filter.scheduledDate.$gte = new Date(startDate);
      }
      if (endDate) {
        filter.scheduledDate.$lte = new Date(endDate);
      }
    }

    const skip = (page - 1) * limit;

    const [interviews, total] = await Promise.all([
      this.interviewScheduleModel
        .find(filter)
        .sort({ scheduledDate: 1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.interviewScheduleModel.countDocuments(filter).exec(),
    ]);

    return {
      interviews,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get upcoming interviews (next 30 days)
   */
  async getUpcoming(userId: string, limit: number = 10) {
    const now = new Date();
    const next30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const interviews = await this.interviewScheduleModel
      .find({
        userId: userId, // Use string directly, Mongoose will handle conversion
        status: InterviewStatus.SCHEDULED,
        scheduledDate: { $gte: now, $lte: next30Days },
        isDeleted: false,
      })
      .sort({ scheduledDate: 1 })
      .limit(limit)
      .exec();

    return interviews;
  }

  /**
   * Get past interviews
   */
  async getPast(userId: string, limit: number = 10) {
    const now = new Date();

    const interviews = await this.interviewScheduleModel
      .find({
        userId: userId, // Use string directly
        $or: [
          { status: InterviewStatus.COMPLETED },
          { status: InterviewStatus.CANCELLED },
          { status: InterviewStatus.MISSED },
          { scheduledDate: { $lt: now }, status: InterviewStatus.SCHEDULED },
        ],
        isDeleted: false,
      })
      .sort({ scheduledDate: -1 })
      .limit(limit)
      .exec();

    return interviews;
  }

  /**
   * Get interview by ID
   */
  async findOne(userId: string, interviewId: string): Promise<InterviewScheduleDocument> {
    const interview = await this.interviewScheduleModel
      .findOne({
        _id: interviewId,
        userId: userId, // Use string directly
        isDeleted: false,
      })
      .exec();

    if (!interview) {
      throw new NotFoundException('Interview not found');
    }

    return interview;
  }

  /**
   * Update interview
   */
  async update(
    userId: string,
    interviewId: string,
    updateDto: UpdateInterviewScheduleDto,
  ): Promise<InterviewScheduleDocument> {
    const interview = await this.findOne(userId, interviewId);

    // If rescheduling, validate new date
    if (updateDto.scheduledDate && new Date(updateDto.scheduledDate) <= new Date()) {
      throw new BadRequestException('Scheduled date must be in the future');
    }

    // If rescheduling, update status
    if (updateDto.scheduledDate && updateDto.scheduledDate !== interview.scheduledDate) {
      updateDto.status = InterviewStatus.RESCHEDULED;
      // Clear old reminders
      interview.reminders = [];
    }

    // If marking as completed, set completedAt
    if (updateDto.status === InterviewStatus.COMPLETED && !interview.completedAt) {
      interview.completedAt = new Date();
    }

    Object.assign(interview, updateDto);
    const updated = await interview.save();

    this.logger.log(`Interview updated: ${interviewId}`);
    return updated;
  }

  /**
   * Delete interview (soft delete)
   */
  async remove(userId: string, interviewId: string): Promise<void> {
    const interview = await this.findOne(userId, interviewId);

    interview.isDeleted = true;
    interview.deletedAt = new Date();
    await interview.save();

    this.logger.log(`Interview deleted: ${interviewId}`);
  }

  /**
   * Mark interview as completed
   */
  async markAsCompleted(
    userId: string,
    interviewId: string,
    feedback?: string,
    rating?: number,
    outcome?: string,
  ): Promise<InterviewScheduleDocument> {
    const interview = await this.findOne(userId, interviewId);

    interview.status = InterviewStatus.COMPLETED;
    interview.completedAt = new Date();
    
    if (feedback) interview.feedback = feedback;
    if (rating) interview.performanceRating = rating;
    if (outcome) interview.outcome = outcome;

    const updated = await interview.save();
    this.logger.log(`Interview marked as completed: ${interviewId}`);
    
    return updated;
  }

  /**
   * Cancel interview
   */
  async cancel(userId: string, interviewId: string): Promise<InterviewScheduleDocument> {
    const interview = await this.findOne(userId, interviewId);

    interview.status = InterviewStatus.CANCELLED;
    const updated = await interview.save();

    this.logger.log(`Interview cancelled: ${interviewId}`);
    return updated;
  }

  /**
   * Get interview statistics
   */
  async getStatistics(userId: string) {
    const now = new Date();

    const [
      totalScheduled,
      upcomingCount,
      completedCount,
      cancelledCount,
      missedCount,
      thisMonthCount,
    ] = await Promise.all([
      this.interviewScheduleModel.countDocuments({
        userId: userId, // Use string directly
        isDeleted: false,
      }),
      this.interviewScheduleModel.countDocuments({
        userId: userId,
        status: InterviewStatus.SCHEDULED,
        scheduledDate: { $gte: now },
        isDeleted: false,
      }),
      this.interviewScheduleModel.countDocuments({
        userId: userId,
        status: InterviewStatus.COMPLETED,
        isDeleted: false,
      }),
      this.interviewScheduleModel.countDocuments({
        userId: userId,
        status: InterviewStatus.CANCELLED,
        isDeleted: false,
      }),
      this.interviewScheduleModel.countDocuments({
        userId: userId,
        status: InterviewStatus.MISSED,
        isDeleted: false,
      }),
      this.interviewScheduleModel.countDocuments({
        userId: userId,
        scheduledDate: {
          $gte: new Date(now.getFullYear(), now.getMonth(), 1),
          $lte: new Date(now.getFullYear(), now.getMonth() + 1, 0),
        },
        isDeleted: false,
      }),
    ]);

    // Get average performance rating
    const completedInterviews = await this.interviewScheduleModel.find({
      userId: userId,
      status: InterviewStatus.COMPLETED,
      performanceRating: { $exists: true, $ne: null },
      isDeleted: false,
    }).select('performanceRating').exec();

    const avgRating = completedInterviews.length > 0
      ? completedInterviews.reduce((sum, i) => sum + (i.performanceRating || 0), 0) / completedInterviews.length
      : 0;

    return {
      total: totalScheduled,
      upcoming: upcomingCount,
      completed: completedCount,
      cancelled: cancelledCount,
      missed: missedCount,
      thisMonth: thisMonthCount,
      averageRating: Math.round(avgRating * 10) / 10,
    };
  }
}

