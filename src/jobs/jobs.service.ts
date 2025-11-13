import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Job, JobDocument } from './schemas/job.schema';
import { CreateJobDto, UpdateJobDto, AddNoteDto } from './dto/job.dto';
import { UsersService } from '../users/users.service';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class JobsService {
  constructor(
    @InjectModel(Job.name) private jobModel: Model<JobDocument>,
    private usersService: UsersService,
  ) {}

  async create(userId: string, createJobDto: CreateJobDto): Promise<Job> {
    const user = await this.usersService.findByFirebaseUid(userId);

    const job = new this.jobModel({
      userId: new Types.ObjectId(user._id),
      ...createJobDto,
      status: 'saved',
      priority: createJobDto.priority || 3,
    });

    return job.save();
  }

  async findAll(
    userId: string,
    page: number = 1,
    limit: number = 10,
    filters: any = {},
  ): Promise<{ jobs: Job[], total: number }> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const skip = (page - 1) * limit;

    const query: any = { userId: new Types.ObjectId(user._id) };

    // Apply filters
    if (filters.status) {
      query.status = filters.status;
    }

    if (filters.company) {
      query.company = { $regex: filters.company, $options: 'i' };
    }

    if (filters.location) {
      query.location = { $regex: filters.location, $options: 'i' };
    }

    if (filters.jobType) {
      query.jobType = filters.jobType;
    }

    if (filters.search) {
      query.$or = [
        { title: { $regex: filters.search, $options: 'i' } },
        { company: { $regex: filters.search, $options: 'i' } },
        { description: { $regex: filters.search, $options: 'i' } },
        { skills: { $in: [new RegExp(filters.search, 'i')] } },
      ];
    }

    if (filters.isArchived !== undefined) {
      query.isArchived = filters.isArchived;
    } else {
      query.isArchived = false; // Default to non-archived jobs
    }

    const [jobs, total] = await Promise.all([
      this.jobModel
        .find(query)
        .sort({ priority: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.jobModel.countDocuments(query).exec(),
    ]);

    return { jobs, total };
  }

  async findOne(userId: string, jobId: string): Promise<Job> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const job = await this.jobModel.findOne({
      _id: jobId,
      userId: new Types.ObjectId(user._id),
    });

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    return job;
  }

  async update(userId: string, jobId: string, updateJobDto: UpdateJobDto): Promise<Job> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const job = await this.jobModel.findOneAndUpdate(
      {
        _id: jobId,
        userId: new Types.ObjectId(user._id),
      },
      { ...updateJobDto },
      { new: true }
    );

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    return job;
  }

  async remove(userId: string, jobId: string): Promise<void> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const result = await this.jobModel.deleteOne({
      _id: jobId,
      userId: new Types.ObjectId(user._id),
    });

    if (result.deletedCount === 0) {
      throw new NotFoundException('Job not found');
    }
  }

  async addNote(userId: string, jobId: string, addNoteDto: AddNoteDto): Promise<Job> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const note = {
      id: uuidv4(),
      content: addNoteDto.content,
      createdAt: new Date(),
    };

    const job = await this.jobModel.findOneAndUpdate(
      {
        _id: jobId,
        userId: new Types.ObjectId(user._id),
      },
      { $push: { notes: note } },
      { new: true }
    );

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    return job;
  }

  async removeNote(userId: string, jobId: string, noteId: string): Promise<Job> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const job = await this.jobModel.findOneAndUpdate(
      {
        _id: jobId,
        userId: new Types.ObjectId(user._id),
      },
      { $pull: { notes: { id: noteId } } },
      { new: true }
    );

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    return job;
  }

  async getStatistics(userId: string): Promise<any> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const userId_obj = new Types.ObjectId(user._id);

    const [
      totalJobs,
      appliedJobs,
      interviewingJobs,
      offeredJobs,
      rejectedJobs,
      statusBreakdown,
    ] = await Promise.all([
      this.jobModel.countDocuments({ userId: userId_obj, isArchived: false }),
      this.jobModel.countDocuments({ userId: userId_obj, status: 'applied', isArchived: false }),
      this.jobModel.countDocuments({ userId: userId_obj, status: 'interviewing', isArchived: false }),
      this.jobModel.countDocuments({ userId: userId_obj, status: 'offered', isArchived: false }),
      this.jobModel.countDocuments({ userId: userId_obj, status: 'rejected', isArchived: false }),
      this.jobModel.aggregate([
        { $match: { userId: userId_obj, isArchived: false } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    return {
      totalJobs,
      appliedJobs,
      interviewingJobs,
      offeredJobs,
      rejectedJobs,
      statusBreakdown: statusBreakdown.reduce((acc, item) => {
        acc[item._id] = item.count;
        return acc;
      }, {}),
    };
  }

  async archive(userId: string, jobId: string): Promise<Job> {
    return this.update(userId, jobId, { isArchived: true });
  }

  async unarchive(userId: string, jobId: string): Promise<Job> {
    return this.update(userId, jobId, { isArchived: false });
  }

  async bulkUpdateStatus(
    userId: string,
    jobIds: string[],
    status: string,
  ): Promise<{ modifiedCount: number }> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const result = await this.jobModel.updateMany(
      {
        _id: { $in: jobIds },
        userId: new Types.ObjectId(user._id),
      },
      { status }
    );

    return { modifiedCount: result.modifiedCount };
  }
}
