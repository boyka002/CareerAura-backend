import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User, UserDocument } from '../users/schemas/user.schema';
import { Resume, ResumeDocument } from '../resumes/schemas/resume.schema';
import { Interview, InterviewDocument } from '../interviews/schemas/interview.schema';
import { Portfolio, PortfolioDocument } from '../portfolios/schemas/portfolio.schema';
import { Job, JobDocument } from '../jobs/schemas/job.schema';
import { Payment, PaymentDocument } from '../billing/schemas/payment.schema';
import { UsersService } from '../users/users.service';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AdminService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(Resume.name) private resumeModel: Model<ResumeDocument>,
    @InjectModel(Interview.name) private interviewModel: Model<InterviewDocument>,
    @InjectModel(Portfolio.name) private portfolioModel: Model<PortfolioDocument>,
    @InjectModel(Job.name) private jobModel: Model<JobDocument>,
    @InjectModel(Payment.name) private paymentModel: Model<PaymentDocument>,
    private usersService: UsersService,
    private readonly configService: ConfigService,
  ) {}

  async getAllUsers(
    page: number = 1,
    limit: number = 10,
    filters: any = {},
  ): Promise<{ users: User[], total: number }> {
    const skip = (page - 1) * limit;
    const query: any = {};

    // Apply filters
    if (filters.tier) {
      query.tier = filters.tier;
    }

    if (filters.subscriptionPlan) {
      query.subscriptionPlan = filters.subscriptionPlan;
    }

    if (filters.search) {
      query.$or = [
        { email: { $regex: filters.search, $options: 'i' } },
        { username: { $regex: filters.search, $options: 'i' } },
        { firstName: { $regex: filters.search, $options: 'i' } },
        { lastName: { $regex: filters.search, $options: 'i' } },
      ];
    }

    if (filters.createdAfter || filters.createdBefore) {
      query.createdAt = {};
      if (filters.createdAfter) {
        query.createdAt.$gte = new Date(filters.createdAfter);
      }
      if (filters.createdBefore) {
        query.createdAt.$lte = new Date(filters.createdBefore);
      }
    }

    const [users, total] = await Promise.all([
      this.userModel
        .find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.userModel.countDocuments(query).exec(),
    ]);

    return { users, total };
  }

  async blockUser(userId: string, reason: string): Promise<User> {
    return this.usersService.blockUser(userId);
  }

  async unblockUser(userId: string): Promise<User> {
    return this.usersService.unblockUser(userId);
  }

  async getAdminStats(): Promise<{
    totalUsers: number;
    newUsersToday: number;
    monthlyRevenue: number;
    revenueGrowth: number;
    activeSubscriptions: number;
    subscriptionGrowth: number;
    apiRequests24h: number;
    apiGrowth: number;
  }> {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
    const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const previous24Start = new Date(last24Hours.getTime() - 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      newUsersToday,
      premiumUsers,
      monthlyRevenueAgg,
      lastMonthRevenueAgg,
      premiumThisMonth,
      premiumLastMonth,
      resumesToday,
      resumesPrevious,
      interviewsToday,
      interviewsPrevious,
      portfoliosToday,
      portfoliosPrevious,
      jobsToday,
      jobsPrevious,
      paymentsToday,
      paymentsPrevious,
    ] = await Promise.all([
      this.userModel.countDocuments(),
      this.userModel.countDocuments({ createdAt: { $gte: startOfDay } }),
      this.userModel.countDocuments({ tier: 'premium' }),
      this.paymentModel.aggregate([
        { $match: { status: 'PAID', createdAt: { $gte: startOfMonth } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      this.paymentModel.aggregate([
        { $match: { status: 'PAID', createdAt: { $gte: startOfLastMonth, $lte: endOfLastMonth } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      this.userModel.countDocuments({ tier: 'premium', createdAt: { $gte: startOfMonth } }),
      this.userModel.countDocuments({
        tier: 'premium',
        createdAt: { $gte: startOfLastMonth, $lte: endOfLastMonth },
      }),
      this.resumeModel.countDocuments({ createdAt: { $gte: last24Hours } }),
      this.resumeModel.countDocuments({ createdAt: { $gte: previous24Start, $lt: last24Hours } }),
      this.interviewModel.countDocuments({ createdAt: { $gte: last24Hours } }),
      this.interviewModel.countDocuments({ createdAt: { $gte: previous24Start, $lt: last24Hours } }),
      this.portfolioModel.countDocuments({ createdAt: { $gte: last24Hours } }),
      this.portfolioModel.countDocuments({ createdAt: { $gte: previous24Start, $lt: last24Hours } }),
      this.jobModel.countDocuments({ createdAt: { $gte: last24Hours } }),
      this.jobModel.countDocuments({ createdAt: { $gte: previous24Start, $lt: last24Hours } }),
      this.paymentModel.countDocuments({ createdAt: { $gte: last24Hours } }),
      this.paymentModel.countDocuments({ createdAt: { $gte: previous24Start, $lt: last24Hours } }),
    ]);

    const monthlyRevenue = monthlyRevenueAgg[0]?.total || 0;
    const lastRevenue = lastMonthRevenueAgg[0]?.total || 0;
    const apiRequests24h = resumesToday + interviewsToday + portfoliosToday + jobsToday + paymentsToday;
    const apiRequestsPrev = resumesPrevious + interviewsPrevious + portfoliosPrevious + jobsPrevious + paymentsPrevious;

    const revenueGrowth =
      lastRevenue > 0 ? ((monthlyRevenue - lastRevenue) / lastRevenue) * 100 : monthlyRevenue > 0 ? 100 : 0;
    const subscriptionGrowth =
      premiumLastMonth > 0
        ? ((premiumThisMonth - premiumLastMonth) / premiumLastMonth) * 100
        : premiumThisMonth > 0
          ? 100
          : 0;
    const apiGrowth =
      apiRequestsPrev > 0
        ? ((apiRequests24h - apiRequestsPrev) / apiRequestsPrev) * 100
        : apiRequests24h > 0
          ? 100
          : 0;

    return {
      totalUsers,
      newUsersToday,
      monthlyRevenue: Math.round((monthlyRevenue / 100) * 100) / 100,
      revenueGrowth: Math.round(revenueGrowth * 100) / 100,
      activeSubscriptions: premiumUsers,
      subscriptionGrowth: Math.round(subscriptionGrowth * 100) / 100,
      apiRequests24h,
      apiGrowth: Math.round(apiGrowth * 100) / 100,
    };
  }

  async getAnalytics(): Promise<any> {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

    const [
      totalUsers,
      activeUsers,
      premiumUsers,
      totalResumes,
      totalInterviews,
      totalPortfolios,
      totalJobs,
      totalPayments,
      monthlyPayments,
      thisMonthUsers,
      lastMonthUsers,
      subscriptionBreakdown,
      recentResumes,
      recentInterviews,
      recentPortfolios,
    ] = await Promise.all([
      // Basic counts
      this.userModel.countDocuments(),
      this.userModel.countDocuments({ isActive: true }),
      this.userModel.countDocuments({ tier: 'premium' }),
      this.resumeModel.countDocuments(),
      this.interviewModel.countDocuments(),
      this.portfolioModel.countDocuments(),
      this.jobModel.countDocuments(),

      // Revenue calculations
      this.paymentModel.aggregate([
        { $match: { status: 'PAID' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      this.paymentModel.aggregate([
        { 
          $match: { 
            status: 'PAID',
            createdAt: { $gte: startOfMonth }
          }
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),

      // User growth
      this.userModel.countDocuments({
        createdAt: { $gte: startOfMonth }
      }),
      this.userModel.countDocuments({
        createdAt: { $gte: startOfLastMonth, $lte: endOfLastMonth }
      }),

      // Subscription breakdown
      this.userModel.aggregate([
        {
          $group: {
            _id: {
              $cond: [
                { $eq: ['$tier', 'premium'] },
                { $ifNull: ['$subscriptionPlan', 'premium'] },
                'free'
              ]
            },
            count: { $sum: 1 }
          }
        }
      ]),

      // Recent activity (last 30 days)
      this.resumeModel.countDocuments({
        createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
      }),
      this.interviewModel.countDocuments({
        status: 'completed',
        completedAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
      }),
      this.portfolioModel.countDocuments({
        createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
      }),
    ]);

    // Calculate totals and growth rates
    const totalRevenue = totalPayments[0]?.total || 0;
    const monthlyRevenue = monthlyPayments[0]?.total || 0;
    const growthRate = lastMonthUsers > 0 
      ? ((thisMonthUsers - lastMonthUsers) / lastMonthUsers) * 100 
      : 0;

    // Format subscription breakdown
    const subscriptionData = subscriptionBreakdown.reduce((acc, item) => {
      acc[item._id] = item.count;
      return acc;
    }, { free: 0, basic: 0, pro: 0 });

    return {
      totalUsers,
      activeUsers,
      premiumUsers,
      totalResumes,
      totalInterviews,
      totalPortfolios,
      totalJobs,
      totalRevenue: totalRevenue / 100, // Convert from cents to dollars
      monthlyRevenue: monthlyRevenue / 100,
      userGrowth: {
        thisMonth: thisMonthUsers,
        lastMonth: lastMonthUsers,
        growthRate: Math.round(growthRate * 100) / 100,
      },
      subscriptionBreakdown: subscriptionData,
      recentActivity: {
        newUsers: thisMonthUsers,
        resumesAnalyzed: recentResumes,
        interviewsCompleted: recentInterviews,
        portfoliosCreated: recentPortfolios,
      },
    };
  }

  async getUserDetails(userId: string): Promise<any> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new Error('Invalid user id');
    }

    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const userObjectId = new Types.ObjectId(userId);

    const [resumeCount, interviewCount, portfolioCount, jobCount, paymentCount] = await Promise.all([
      this.resumeModel.countDocuments({ userId: userObjectId }),
      this.interviewModel.countDocuments({ userId: userObjectId }),
      this.portfolioModel.countDocuments({ userId: userObjectId }),
      this.jobModel.countDocuments({ userId: userObjectId }),
      this.paymentModel.countDocuments({ userId: userObjectId }),
    ]);

    return {
      ...user.toObject(),
      stats: {
        resumeCount,
        interviewCount,
        portfolioCount,
        jobCount,
        paymentCount,
      },
    };
  }

  async getSystemHealth(): Promise<{
    status: 'healthy' | 'warning' | 'critical';
    database: { status: string; responseTime: number };
    redis: { status: string; responseTime: number };
    storage: { status: string; usage: number; details: Record<string, any> };
    api: { status: string; responseTime: number; errorRate: number };
    checkedAt: Date;
  }> {
    const [dbConnection, avgResponseTime] = await Promise.all([
      this.userModel.db.db?.admin().ping(),
      this.measureResponseTime(),
    ]);

    const dbStatus = dbConnection?.ok === 1 ? 'connected' : 'disconnected';
    const bucket = this.configService.get<string>('aws.s3Bucket');
    const storageStatus = bucket ? 'available' : 'unavailable';

    let overallStatus: 'healthy' | 'warning' | 'critical' = 'healthy';
    if (dbStatus === 'disconnected') {
      overallStatus = 'critical';
    } else if (storageStatus === 'unavailable') {
      overallStatus = 'warning';
    }

    return {
      status: overallStatus,
      database: {
        status: dbStatus,
        responseTime: avgResponseTime,
      },
      redis: {
        status: 'disconnected',
        responseTime: 0,
      },
      storage: {
        status: storageStatus,
        usage: 0,
        details: {
          bucket,
        },
      },
      api: {
        status: 'operational',
        responseTime: avgResponseTime,
        errorRate: 0,
      },
      checkedAt: new Date(),
    };
  }

  async getSystemLogs(
    page: number = 1,
    limit: number = 50,
  ): Promise<{ logs: Array<any>; total: number }> {
    const fetchLimit = Math.min(limit * 3, 150);
    const skip = (page - 1) * limit;

    const [resumes, interviews, payments, jobs] = await Promise.all([
      this.resumeModel
        .find()
        .sort({ createdAt: -1 })
        .limit(fetchLimit)
        .lean(),
      this.interviewModel
        .find()
        .sort({ createdAt: -1 })
        .limit(fetchLimit)
        .lean(),
      this.paymentModel
        .find()
        .sort({ createdAt: -1 })
        .limit(fetchLimit)
        .lean(),
      this.jobModel
        .find()
        .sort({ createdAt: -1 })
        .limit(fetchLimit)
        .lean(),
    ]);

    const logs = [
      ...resumes.map((resume) => ({
        id: `resume-${resume._id}`,
        level: resume.status === 'failed' ? 'error' : 'info',
        message: resume.status === 'failed' ? 'Resume analysis failed' : 'Resume processed',
        source: 'ResumeService',
        timestamp: resume.updatedAt || resume.createdAt || new Date(),
        metadata: {
          userId: resume.userId?.toString(),
          status: resume.status,
          fileName: resume.fileName,
        },
      })),
      ...interviews.map((interview) => ({
        id: `interview-${interview._id}`,
        level: interview.status === 'completed' ? 'info' : 'warning',
        message:
          interview.status === 'completed'
            ? 'Interview session completed'
            : 'Interview session updated',
        source: 'InterviewService',
        timestamp: interview.updatedAt || interview.createdAt || new Date(),
        metadata: {
          userId: interview.userId?.toString(),
          jobRole: interview.jobRole,
          difficulty: interview.difficulty,
          status: interview.status,
        },
      })),
      ...payments.map((payment) => ({
        id: `payment-${payment._id}`,
        level: payment.status === 'FAILED' ? 'error' : 'info',
        message:
          payment.status === 'FAILED'
            ? 'Payment failed'
            : payment.status === 'PAID'
              ? 'Payment processed successfully'
              : `Payment status: ${payment.status}`,
        source: 'BillingService',
        timestamp: payment.updatedAt || payment.createdAt || new Date(),
        metadata: {
          userId: payment.userId?.toString(),
          amount: payment.amount,
          status: payment.status,
          plan: payment.plan,
        },
      })),
      ...jobs.map((job) => ({
        id: `job-${job._id}`,
        level: job.status === 'rejected' ? 'warning' : 'info',
        message: `Job application ${job.status}`,
        source: 'JobTracker',
        timestamp: job.updatedAt || job.createdAt || new Date(),
        metadata: {
          userId: job.userId?.toString(),
          title: job.title,
          company: job.company,
          status: job.status,
        },
      })),
    ];

    logs.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );

    const total = logs.length;
    const paginated = logs.slice(skip, skip + limit);

    return {
      logs: paginated,
      total,
    };
  }

  private async measureResponseTime(): Promise<number> {
    const start = Date.now();
    await this.userModel.findOne().limit(1);
    return Date.now() - start;
  }
}
