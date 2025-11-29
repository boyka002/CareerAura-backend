import { Body, Controller, Get, Param, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { FeedbackService } from './feedback.service';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { FirebaseAuthGuard } from '../shared/guards/firebase-auth.guard';
import { AdminGuard } from '../admin/guards/admin.guard';

@Controller('feedback')
export class FeedbackController {
    constructor(private readonly feedbackService: FeedbackService) { }

    @UseGuards(FirebaseAuthGuard)
    @Post()
    async create(@Req() req, @Body() createFeedbackDto: CreateFeedbackDto) {
        return this.feedbackService.create(req.user.uid, createFeedbackDto);
    }

    @UseGuards(AdminGuard)
    @Get()
    async findAll(@Query('page') page: number = 1, @Query('limit') limit: number = 20) {
        return this.feedbackService.findAll(Number(page), Number(limit));
    }

    @UseGuards(AdminGuard)
    @Put(':id/status')
    async updateStatus(
        @Param('id') id: string,
        @Body('status') status: string,
        @Body('adminResponse') adminResponse?: string,
    ) {
        return this.feedbackService.updateStatus(id, status, adminResponse);
    }
}
