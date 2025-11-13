import { Injectable, NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Portfolio, PortfolioDocument } from './schemas/portfolio.schema';
import { CreatePortfolioDto, UpdatePortfolioDto } from './dto/portfolio.dto';
import { UsersService } from '../users/users.service';

@Injectable()
export class PortfoliosService {
  constructor(
    @InjectModel(Portfolio.name) private portfolioModel: Model<PortfolioDocument>,
    private usersService: UsersService,
  ) {}

  async create(userId: string, createPortfolioDto: CreatePortfolioDto): Promise<Portfolio> {
    const user = await this.usersService.findByFirebaseUid(userId);

    // Check if username is already taken
    const existingPortfolio = await this.portfolioModel.findOne({
      username: createPortfolioDto.username,
    });

    if (existingPortfolio) {
      throw new ConflictException('Username already taken');
    }

    // Check if user already has a portfolio
    const userPortfolio = await this.portfolioModel.findOne({
      userId: new Types.ObjectId(user._id),
    });

    if (userPortfolio) {
      throw new ConflictException('User already has a portfolio');
    }

    const portfolio = new this.portfolioModel({
      userId: new Types.ObjectId(user._id),
      ...createPortfolioDto,
      template: createPortfolioDto.template || 'modern',
      theme: createPortfolioDto.theme || {},
    });

    return portfolio.save();
  }

  async findByUsername(username: string): Promise<Portfolio> {
    const portfolio = await this.portfolioModel.findOne({
      username,
      isPublic: true,
      isPublished: true,
    });

    if (!portfolio) {
      throw new NotFoundException('Portfolio not found');
    }

    // Increment view count
    portfolio.viewCount += 1;
    portfolio.lastViewedAt = new Date();
    await portfolio.save();

    return portfolio;
  }

  async findUserPortfolio(userId: string): Promise<Portfolio> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const portfolio = await this.portfolioModel.findOne({
      userId: new Types.ObjectId(user._id),
    });

    if (!portfolio) {
      throw new NotFoundException('Portfolio not found');
    }

    return portfolio;
  }

  async update(userId: string, updatePortfolioDto: UpdatePortfolioDto): Promise<Portfolio> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const portfolio = await this.portfolioModel.findOneAndUpdate(
      { userId: new Types.ObjectId(user._id) },
      { ...updatePortfolioDto },
      { new: true }
    );

    if (!portfolio) {
      throw new NotFoundException('Portfolio not found');
    }

    return portfolio;
  }

  async delete(userId: string): Promise<void> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const result = await this.portfolioModel.deleteOne({
      userId: new Types.ObjectId(user._id),
    });

    if (result.deletedCount === 0) {
      throw new NotFoundException('Portfolio not found');
    }
  }

  async publish(userId: string): Promise<Portfolio> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const portfolio = await this.portfolioModel.findOneAndUpdate(
      { userId: new Types.ObjectId(user._id) },
      { isPublished: true, isPublic: true },
      { new: true }
    );

    if (!portfolio) {
      throw new NotFoundException('Portfolio not found');
    }

    return portfolio;
  }

  async unpublish(userId: string): Promise<Portfolio> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const portfolio = await this.portfolioModel.findOneAndUpdate(
      { userId: new Types.ObjectId(user._id) },
      { isPublished: false },
      { new: true }
    );

    if (!portfolio) {
      throw new NotFoundException('Portfolio not found');
    }

    return portfolio;
  }

  async getTemplates(): Promise<any[]> {
    // Return available portfolio templates
    return [
      {
        id: 'modern',
        name: 'Modern',
        description: 'Clean and contemporary design with bold typography',
        preview: 'https://example.com/templates/modern-preview.jpg',
        features: ['Responsive', 'Dark mode', 'Animations'],
      },
      {
        id: 'classic',
        name: 'Classic',
        description: 'Traditional professional layout with elegant styling',
        preview: 'https://example.com/templates/classic-preview.jpg',
        features: ['Professional', 'Print-friendly', 'Accessible'],
      },
      {
        id: 'creative',
        name: 'Creative',
        description: 'Artistic and unique design for creative professionals',
        preview: 'https://example.com/templates/creative-preview.jpg',
        features: ['Artistic', 'Interactive', 'Customizable'],
      },
      {
        id: 'minimal',
        name: 'Minimal',
        description: 'Simple and clean design focusing on content',
        preview: 'https://example.com/templates/minimal-preview.jpg',
        features: ['Simple', 'Fast loading', 'Mobile-first'],
      },
    ];
  }

  async getFeaturedPortfolios(limit: number = 10): Promise<Portfolio[]> {
    return this.portfolioModel
      .find({
        isPublic: true,
        isPublished: true,
      })
      .sort({ viewCount: -1, createdAt: -1 })
      .limit(limit)
      .exec();
  }

  async searchPortfolios(
    query: string,
    page: number = 1,
    limit: number = 10,
  ): Promise<{ portfolios: Portfolio[], total: number }> {
    const skip = (page - 1) * limit;
    const searchFilter = {
      isPublic: true,
      isPublished: true,
      $or: [
        { title: { $regex: query, $options: 'i' } },
        { description: { $regex: query, $options: 'i' } },
        { 'personalInfo.fullName': { $regex: query, $options: 'i' } },
        { 'skills.name': { $regex: query, $options: 'i' } },
      ],
    };

    const [portfolios, total] = await Promise.all([
      this.portfolioModel
        .find(searchFilter)
        .sort({ viewCount: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.portfolioModel.countDocuments(searchFilter).exec(),
    ]);

    return { portfolios, total };
  }
}
