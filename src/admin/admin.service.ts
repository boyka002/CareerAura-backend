import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from '../users/schemas/user.schema';
import { Resume, ResumeDocument } from '../resumes/schemas/resume.schema';
import { Interview, InterviewDocument } from '../interviews/schemas/interview.schema';
import { Portfolio, PortfolioDocument } from '../portfolios/schemas/portfolio.schema';
import { Job, JobDocument } from '../jobs/schemas/job.schema';
import { Payment, PaymentDocument } from '../billing/schemas/payment.schema';
import { UsersService } from '../users/users.service';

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
        { $match: { status: 'succeeded' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      this.paymentModel.aggregate([
        { 
          $match: { 
            status: 'succeeded',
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
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const [resumeCount, interviewCount, portfolioCount, jobCount, paymentCount] = await Promise.all([
      this.resumeModel.countDocuments({ userId }),
      this.interviewModel.countDocuments({ userId }),
      this.portfolioModel.countDocuments({ userId }),
      this.jobModel.countDocuments({ userId }),
      this.paymentModel.countDocuments({ userId }),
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

  async getSystemHealth(): Promise<any> {
    // Basic system health check
    const [
      dbConnection,
      totalCollections,
      avgResponseTime,
    ] = await Promise.all([
      this.userModel.db.db?.admin().ping(),
      this.userModel.db.db?.listCollections().toArray(),
      this.measureResponseTime(),
    ]);

    return {
      database: {
        status: dbConnection.ok === 1 ? 'healthy' : 'unhealthy',
        collections: totalCollections.length,
      },
      performance: {
        avgResponseTime: `${avgResponseTime}ms`,
      },
      timestamp: new Date(),
    };
  }

  private async measureResponseTime(): Promise<number> {
    const start = Date.now();
    await this.userModel.findOne().limit(1);
    return Date.now() - start;
  }
}
