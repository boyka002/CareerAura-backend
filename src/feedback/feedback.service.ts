import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Feedback, FeedbackDocument } from './schemas/feedback.schema';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { User, UserDocument } from '../users/schemas/user.schema';

@Injectable()
export class FeedbackService {
    constructor(
        @InjectModel(Feedback.name) private feedbackModel: Model<FeedbackDocument>,
        @InjectModel(User.name) private userModel: Model<UserDocument>,
    ) { }

    async create(firebaseUid: string, createFeedbackDto: CreateFeedbackDto): Promise<Feedback> {
        const user = await this.userModel.findOne({ firebaseUid }).exec();
        if (!user) {
            throw new NotFoundException('User not found');
        }

        const newFeedback = new this.feedbackModel({
            ...createFeedbackDto,
            user: user._id,
        });
        const savedFeedback = await newFeedback.save();
        const feedbackObj = savedFeedback.toObject();
        return { ...feedbackObj, _id: feedbackObj._id.toString() } as any;
    }

    async findAll(page: number = 1, limit: number = 20): Promise<{ feedbacks: Feedback[], total: number }> {
        const skip = (page - 1) * limit;
        const [feedbacks, total] = await Promise.all([
            this.feedbackModel.find().populate('user', 'firstName lastName email displayName isBlocked').sort({ createdAt: -1 }).skip(skip).limit(limit).lean().exec(),
            this.feedbackModel.countDocuments().exec(),
        ]);
        const serializedFeedbacks = feedbacks.map(f => ({
            ...f,
            _id: (f._id as any).toString(),
            user: f.user ? { ...f.user, _id: (f.user._id as any).toString() } : null
        }));
        console.log(`Found ${feedbacks.length} feedbacks`);
        return { feedbacks: serializedFeedbacks as Feedback[], total };
    }

    async findOne(id: string): Promise<Feedback> {
        const feedback = await this.feedbackModel.findById(id).populate('user', 'firstName lastName email').exec();
        return feedback ? feedback.toObject() : null;
    }

    async updateStatus(id: string, status: string, adminResponse?: string): Promise<Feedback> {
        const updateData: any = { status };
        if (adminResponse) {
            updateData.adminResponse = adminResponse;
        }
        const updatedFeedback = await this.feedbackModel.findByIdAndUpdate(id, updateData, { new: true }).exec();
        if (!updatedFeedback) return null;
        const feedbackObj = updatedFeedback.toObject();
        return { ...feedbackObj, _id: feedbackObj._id.toString() } as any;
    }
}
