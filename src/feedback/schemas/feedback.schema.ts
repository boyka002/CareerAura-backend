import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import { User } from '../../users/schemas/user.schema';

export type FeedbackDocument = Feedback & Document;

@Schema({ timestamps: true })
export class Feedback {
    @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
    user: User;

    @Prop({ required: true, enum: ['bug', 'feedback', 'feature_request'] })
    type: string;

    @Prop({ required: true })
    title: string;

    @Prop({ required: true })
    description: string;

    @Prop({ default: 'open', enum: ['open', 'in_progress', 'resolved', 'closed'] })
    status: string;

    @Prop()
    adminResponse?: string;
}

export const FeedbackSchema = SchemaFactory.createForClass(Feedback);
