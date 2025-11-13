import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InterviewSchedule, InterviewScheduleDocument, ReminderType } from '../../interviews/schemas/interview-schedule.schema';
import { User, UserDocument } from '../../users/schemas/user.schema';
import * as nodemailer from 'nodemailer';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ReminderService {
  private readonly logger = new Logger(ReminderService.name);
  private transporter: nodemailer.Transporter;

  constructor(
    @InjectModel(InterviewSchedule.name) private interviewScheduleModel: Model<InterviewScheduleDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private configService: ConfigService,
  ) {
    this.initializeEmailTransporter();
  }

  private initializeEmailTransporter() {
    // Using Gmail SMTP (Free)
    // You can also use SendGrid, Mailgun, or AWS SES free tier
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: this.configService.get<string>('EMAIL_USER'),
        pass: this.configService.get<string>('EMAIL_PASSWORD'), // Use App Password for Gmail
      },
    });

    this.logger.log('Email transporter initialized');
  }

  /**
   * Cron job that runs every 15 minutes to check for pending reminders
   */
  @Cron(CronExpression.EVERY_10_MINUTES)
  async processReminders() {
    this.logger.log('Processing interview reminders...');

    try {
      const now = new Date();
      const next24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      // Find all scheduled interviews in the next 24 hours
      const upcomingInterviews = await this.interviewScheduleModel.find({
        status: 'scheduled',
        scheduledDate: { $gte: now, $lte: next24Hours },
        isDeleted: false,
      }).exec();

      this.logger.log(`Found ${upcomingInterviews.length} upcoming interviews`);

      for (const interview of upcomingInterviews) {
        await this.scheduleReminders(interview);
      }
    } catch (error) {
      this.logger.error('Error processing reminders:', error);
    }
  }

  /**
   * Schedule reminders for an interview
   * - 24 hours before
   * - 1 hour before
   * - 15 minutes before
   */
  async scheduleReminders(interview: InterviewScheduleDocument) {
    const now = new Date();
    const interviewDate = new Date(interview.scheduledDate);
    
    // Calculate reminder times
    const reminderTimes = [
      { time: new Date(interviewDate.getTime() - 24 * 60 * 60 * 1000), label: '24 hours' },
      { time: new Date(interviewDate.getTime() - 60 * 60 * 1000), label: '1 hour' },
      { time: new Date(interviewDate.getTime() - 15 * 60 * 1000), label: '15 minutes' },
    ];

    for (const { time, label } of reminderTimes) {
      // Only send if reminder time is in the past and not already sent
      if (time <= now && time > new Date(now.getTime() - 20 * 60 * 1000)) {
        const alreadySent = interview.reminders.some(
          r => Math.abs(r.scheduledFor.getTime() - time.getTime()) < 60000 && r.sent
        );

        if (!alreadySent) {
          this.logger.log(`Sending ${label} reminder for interview ${interview._id}`);
          await this.sendReminder(interview, label);
        }
      }
    }
  }

  /**
   * Send reminder via email and push notification
   */
  async sendReminder(interview: InterviewScheduleDocument, timeLabel: string) {
    try {
      const user = await this.userModel.findById(interview.userId).exec();
      if (!user) {
        this.logger.warn(`User not found for interview ${interview._id}`);
        return;
      }

      // Send Email Reminder
      if (interview.emailReminder && user.email) {
        await this.sendEmailReminder(user, interview, timeLabel);
      }

      // Send Push Notification
      if (interview.pushReminder && user.fcmToken) {
        await this.sendPushReminder(user, interview, timeLabel);
      }

      // Update interview with sent reminder
      interview.reminders.push({
        type: ReminderType.EMAIL,
        sentAt: new Date(),
        scheduledFor: new Date(),
        sent: true,
      });
      await interview.save();

      this.logger.log(`Reminder sent successfully for interview ${interview._id}`);
    } catch (error) {
      this.logger.error(`Error sending reminder for interview ${interview._id}:`, error);
    }
  }

  /**
   * Send email reminder
   */
  private async sendEmailReminder(user: UserDocument, interview: InterviewScheduleDocument, timeLabel: string) {
    const interviewDate = new Date(interview.scheduledDate);
    const formattedDate = interviewDate.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const formattedTime = interviewDate.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .interview-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea; }
          .detail-row { margin: 10px 0; }
          .label { font-weight: bold; color: #667eea; }
          .button { display: inline-block; padding: 12px 30px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🎯 Interview Reminder</h1>
            <p>Your interview is coming up in ${timeLabel}!</p>
          </div>
          <div class="content">
            <p>Hi ${user.displayName || user.username},</p>
            <p>This is a friendly reminder about your upcoming interview:</p>
            
            <div class="interview-details">
              <div class="detail-row">
                <span class="label">Company:</span> ${interview.companyName}
              </div>
              <div class="detail-row">
                <span class="label">Position:</span> ${interview.position}
              </div>
              <div class="detail-row">
                <span class="label">Type:</span> ${interview.interviewType.replace('_', ' ').toUpperCase()}
              </div>
              <div class="detail-row">
                <span class="label">Date:</span> ${formattedDate}
              </div>
              <div class="detail-row">
                <span class="label">Time:</span> ${formattedTime}
              </div>
              <div class="detail-row">
                <span class="label">Duration:</span> ${interview.duration} minutes
              </div>
              ${interview.meetingLink ? `
              <div class="detail-row">
                <span class="label">Meeting Link:</span> <a href="${interview.meetingLink}">${interview.meetingLink}</a>
              </div>
              ` : ''}
              ${interview.location ? `
              <div class="detail-row">
                <span class="label">Location:</span> ${interview.location}
              </div>
              ` : ''}
              ${interview.interviewerName ? `
              <div class="detail-row">
                <span class="label">Interviewer:</span> ${interview.interviewerName}
              </div>
              ` : ''}
            </div>

            ${interview.preparationNotes && interview.preparationNotes.length > 0 ? `
            <div style="margin: 20px 0;">
              <h3>📝 Preparation Notes:</h3>
              <ul>
                ${interview.preparationNotes.map(note => `<li>${note}</li>`).join('')}
              </ul>
            </div>
            ` : ''}

            ${interview.keyTopics && interview.keyTopics.length > 0 ? `
            <div style="margin: 20px 0;">
              <h3>🎯 Key Topics:</h3>
              <ul>
                ${interview.keyTopics.map(topic => `<li>${topic}</li>`).join('')}
              </ul>
            </div>
            ` : ''}

            <div style="text-align: center;">
              <a href="${this.configService.get('FRONTEND_URL')}/interviews?tab=schedule" class="button">
                View Interview Details
              </a>
            </div>

            <p style="margin-top: 30px;">
              <strong>Good luck! 🍀</strong><br>
              Remember to join a few minutes early and test your audio/video if it's a virtual interview.
            </p>
          </div>
          <div class="footer">
            <p>This is an automated reminder from CareerAura</p>
            <p>To manage your interview reminders, visit your <a href="${this.configService.get('FRONTEND_URL')}/settings">settings</a></p>
          </div>
        </div>
      </body>
      </html>
    `;

    const mailOptions = {
      from: `"CareerAura" <${this.configService.get('EMAIL_USER')}>`,
      to: user.email,
      subject: `🎯 Interview Reminder: ${interview.companyName} - ${interview.position} (in ${timeLabel})`,
      html: emailHtml,
    };

    await this.transporter.sendMail(mailOptions);
    this.logger.log(`Email reminder sent to ${user.email}`);
  }

  /**
   * Send push notification reminder
   * Using Firebase Cloud Messaging (Free)
   */
  private async sendPushReminder(user: UserDocument, interview: InterviewScheduleDocument, timeLabel: string) {
    // TODO: Implement Firebase Cloud Messaging
    // This requires Firebase Admin SDK setup
    this.logger.log(`Push notification would be sent to user ${user._id} (FCM not configured yet)`);
    
    // Example implementation:
    // const message = {
    //   notification: {
    //     title: `Interview in ${timeLabel}!`,
    //     body: `${interview.companyName} - ${interview.position}`,
    //   },
    //   token: user.fcmToken,
    // };
    // await admin.messaging().send(message);
  }

  /**
   * Send immediate reminder for a specific interview
   */
  async sendImmediateReminder(interviewId: string) {
    const interview = await this.interviewScheduleModel.findById(interviewId).exec();
    if (!interview) {
      throw new Error('Interview not found');
    }

    await this.sendReminder(interview, 'now');
  }
}

