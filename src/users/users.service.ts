import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from './schemas/user.schema';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
  ) {}

  async create(firebaseUid: string, email: string, createUserDto: CreateUserDto): Promise<User> {
    // Check if user already exists
    const existingUser = await this.userModel.findOne({ firebaseUid });
    if (existingUser) {
      throw new ConflictException('User already exists');
    }

    // Check if username is taken
    const existingUsername = await this.userModel.findOne({ username: createUserDto.username });
    if (existingUsername) {
      throw new ConflictException('Username already taken');
    }

    const user = new this.userModel({
      firebaseUid,
      email,
      ...createUserDto,
    });

    return user.save();
  }

  async findByFirebaseUid(firebaseUid: string): Promise<User | null> {
    return this.userModel.findOne({ firebaseUid }).exec();
  }

  async findById(id: string): Promise<User> {
    const user = await this.userModel.findById(id).exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.userModel.findOne({ username }).exec();
  }

  async update(firebaseUid: string, updateUserDto: UpdateUserDto): Promise<User> {
    // If username is being updated, check if it's available
    if (updateUserDto.username) {
      const existingUsername = await this.userModel.findOne({ 
        username: updateUserDto.username,
        firebaseUid: { $ne: firebaseUid }
      });
      if (existingUsername) {
        throw new ConflictException('Username already taken');
      }
    }

    const user = await this.userModel.findOneAndUpdate(
      { firebaseUid },
      { ...updateUserDto, lastLoginAt: new Date() },
      { new: true }
    ).exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async updateLastLogin(firebaseUid: string): Promise<void> {
    await this.userModel.updateOne(
      { firebaseUid },
      { lastLoginAt: new Date() }
    ).exec();
  }

  async updateCredits(firebaseUid: string, credits: number): Promise<User> {
    const user = await this.userModel.findOneAndUpdate(
      { firebaseUid },
      { $inc: { resumeCredits: credits } },
      { new: true }
    ).exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async deductResumeCredit(firebaseUid: string): Promise<User> {
    const user = await this.userModel.findOneAndUpdate(
      { firebaseUid, resumeCredits: { $gt: 0 } },
      { $inc: { resumeCredits: -1 } },
      { new: true }
    ).exec();

    if (!user) {
      throw new NotFoundException('User not found or insufficient credits');
    }

    return user;
  }

  async deductInterviewCredit(firebaseUid: string): Promise<User> {
    const user = await this.userModel.findOneAndUpdate(
      { firebaseUid, interviewCredits: { $gt: 0 } },
      { $inc: { interviewCredits: -1 } },
      { new: true }
    ).exec();

    if (!user) {
      throw new NotFoundException('User not found or insufficient credits');
    }

    return user;
  }

  async updateSubscription(
    firebaseUid: string,
    plan: string,
    expiry: Date
  ): Promise<User> {
    // Determine credits based on plan
    const planCredits = {
      basic: { resumeCredits: 10, interviewCredits: 5 },
      pro: { resumeCredits: -1, interviewCredits: -1 }, // -1 means unlimited
      premium: { resumeCredits: -1, interviewCredits: -1 }
    };

    const credits = planCredits[plan] || { resumeCredits: 3, interviewCredits: 3 };

    const user = await this.userModel.findOneAndUpdate(
      { firebaseUid },
      {
        subscriptionPlan: plan,
        subscriptionExpiry: expiry,
        tier: 'premium',
        resumeCredits: credits.resumeCredits,
        interviewCredits: credits.interviewCredits
      },
      { new: true }
    ).exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async findAll(page: number = 1, limit: number = 10): Promise<{ users: User[], total: number }> {
    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      this.userModel.find().skip(skip).limit(limit).exec(),
      this.userModel.countDocuments().exec(),
    ]);

    return { users, total };
  }

  async blockUser(id: string): Promise<User> {
    const user = await this.userModel.findByIdAndUpdate(
      id,
      { isBlocked: true, isActive: false },
      { new: true }
    ).exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async unblockUser(id: string): Promise<User> {
    const user = await this.userModel.findByIdAndUpdate(
      id,
      { isBlocked: false, isActive: true },
      { new: true }
    ).exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async incrementAiResumesUsed(firebaseUid: string): Promise<User> {
    const user = await this.userModel.findOneAndUpdate(
      { firebaseUid },
      { $inc: { aiResumesUsed: 1 } },
      { new: true }
    ).exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }
}
