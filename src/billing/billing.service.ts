import { Injectable, BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { Model, Types } from 'mongoose';
import { Payment, PaymentDocument } from './schemas/payment.schema';
import { UsersService } from '../users/users.service';
import {
  CreatePaymentIntentDto,
  CreateSubscriptionDto,
  PurchaseCreditsDto,
} from './dto/billing.dto';
import { CashfreeService } from './cashfree.service';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    @InjectModel(Payment.name) private paymentModel: Model<PaymentDocument>,
    private usersService: UsersService,
    private configService: ConfigService,
    private cashfreeService: CashfreeService,
  ) {
    this.logger.log('BillingService initialized with Cashfree');
  }

  async createPaymentIntent(
    userId: string,
    createPaymentIntentDto: CreatePaymentIntentDto,
  ): Promise<{ paymentSessionId: string; orderId: string }> {
    if (!this.cashfreeService.isConfigured()) {
      throw new BadRequestException('Cashfree is not configured');
    }

    const user = await this.usersService.findByFirebaseUid(userId);
    const amount = this.calculateAmount(createPaymentIntentDto);
    const orderId = `order_${uuidv4().replace(/-/g, '')}`;

    try {
      // Create order in Cashfree
      const customerName = user.firstName && user.lastName
        ? `${user.firstName} ${user.lastName}`
        : user.username || user.email;

      const orderResponse = await this.cashfreeService.createOrder({
        orderId,
        orderAmount: amount / 100, // Convert paise to rupees
        customerName: customerName,
        customerEmail: user.email,
        customerPhone: '9999999999', // Default phone - can be updated when user profile has phone
        returnUrl: this.configService.get<string>('CASHFREE_RETURN_URL', 'http://localhost:3000/billing/payment-success'),
        orderNote: `${createPaymentIntentDto.type} - ${createPaymentIntentDto.plan || 'credits'}`,
        orderMeta: {
          userId: user._id.toString(),
          type: createPaymentIntentDto.type,
          plan: createPaymentIntentDto.plan || '',
          planDuration: createPaymentIntentDto.planDuration || '',
          creditsAmount: createPaymentIntentDto.creditsAmount?.toString() || '',
        },
      });

      // Save payment record
      const payment = new this.paymentModel({
        userId: new Types.ObjectId(user._id),
        cashfreeOrderId: orderId,
        paymentSessionId: orderResponse.paymentSessionId,
        amount,
        currency: 'INR',
        type: createPaymentIntentDto.type,
        status: 'ACTIVE',
        plan: createPaymentIntentDto.plan,
        planDuration: createPaymentIntentDto.planDuration,
        creditsAmount: createPaymentIntentDto.creditsAmount,
      });

      await payment.save();

      this.logger.log(`Payment order created: ${orderId} for user: ${user.email}`);

      return {
        paymentSessionId: orderResponse.paymentSessionId,
        orderId: orderId,
      };
    } catch (error) {
      this.logger.error(`Failed to create payment order: ${error.message}`);
      throw new BadRequestException(`Failed to create payment order: ${error.message}`);
    }
  }

  async confirmPayment(orderId: string): Promise<Payment> {
    if (!this.cashfreeService.isConfigured()) {
      throw new BadRequestException('Cashfree is not configured');
    }

    try {
      this.logger.log(`Confirming payment for order: ${orderId}`);

      // Get order details from Cashfree
      const orderDetails = await this.cashfreeService.getOrderDetails(orderId);

      this.logger.log(`Order details: ${JSON.stringify(orderDetails)}`);

      const payment = await this.paymentModel.findOne({
        cashfreeOrderId: orderId,
      });

      if (!payment) {
        throw new NotFoundException('Payment not found');
      }

      const orderStatus = orderDetails.order_status;

      if (orderStatus === 'PAID') {
        // Payment successful - fetch payment details
        try {
          const paymentVerification = await this.cashfreeService.verifyPayment(orderId);

          payment.status = 'PAID';
          payment.processedAt = new Date();
          payment.paymentTime = paymentVerification.paymentTime ? new Date(paymentVerification.paymentTime) : new Date();
          payment.paymentMethod = paymentVerification.paymentMethod;
          payment.cashfreePaymentId = paymentVerification.cashfreePaymentId;

          // Process the payment based on type
          await this.processSuccessfulPayment(payment);
        } catch (verifyError) {
          this.logger.warn(`Could not fetch payment details, but order is PAID: ${verifyError.message}`);
          // Still mark as paid even if we can't get payment details
          payment.status = 'PAID';
          payment.processedAt = new Date();
          await this.processSuccessfulPayment(payment);
        }
      } else if (orderStatus === 'ACTIVE') {
        payment.status = 'ACTIVE'; // Still pending
      } else if (orderStatus === 'EXPIRED') {
        payment.status = 'EXPIRED';
      } else if (orderStatus === 'CANCELLED') {
        payment.status = 'CANCELLED';
      } else {
        payment.status = 'FAILED';
        payment.failureReason = `Order status: ${orderStatus}`;
      }

      const savedPayment = await payment.save();

      // Convert to plain object to avoid serialization issues
      return savedPayment.toObject();
    } catch (error) {
      this.logger.error(`Failed to confirm payment: ${error.message}`, error.stack);
      throw new BadRequestException(`Failed to confirm payment: ${error.message}`);
    }
  }

  async createSubscription(
    userId: string,
    createSubscriptionDto: CreateSubscriptionDto,
  ): Promise<{ paymentSessionId: string; orderId: string }> {
    // Use the same flow as payment intent for subscriptions
    return this.createPaymentIntent(userId, {
      type: 'subscription',
      plan: createSubscriptionDto.plan,
      planDuration: createSubscriptionDto.duration,
    });
  }

  async purchaseCredits(
    userId: string,
    purchaseCreditsDto: PurchaseCreditsDto,
  ): Promise<{ paymentSessionId: string; orderId: string }> {
    return this.createPaymentIntent(userId, {
      type: 'credits',
      creditsAmount: purchaseCreditsDto.amount,
    });
  }

  async getPaymentHistory(
    userId: string,
    page: number = 1,
    limit: number = 10,
  ): Promise<{ payments: Payment[], total: number }> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const skip = (page - 1) * limit;

    const [paymentDocs, total] = await Promise.all([
      this.paymentModel
        .find({ userId: new Types.ObjectId(user._id) })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean() // Convert to plain objects
        .exec(),
      this.paymentModel.countDocuments({ userId: new Types.ObjectId(user._id) }).exec(),
    ]);

    // Convert to plain objects and ensure all fields are present
    const payments = paymentDocs.map(doc => ({
      ...doc,
      _id: doc._id.toString(),
      userId: doc.userId.toString(),
    }));

    return { payments: payments as any, total };
  }

  async getSubscriptionStatus(userId: string): Promise<any> {
    // TODO: Implement subscription status check with Stripe
    // This is a placeholder implementation
    const user = await this.usersService.findByFirebaseUid(userId);

    const isActive = user.tier === 'premium' && user.subscriptionExpiry && user.subscriptionExpiry > new Date();
    const isCancelled = !!user.subscriptionCancelledAt;

    return {
      isActive,
      plan: user.subscriptionPlan,
      status: isActive ? (isCancelled ? 'cancelled' : 'active') : 'inactive',
      currentPeriodEnd: user.subscriptionExpiry,
      cancelledAt: user.subscriptionCancelledAt,
    };
  }

  async cancelSubscription(userId: string): Promise<void> {
    const user = await this.usersService.findByFirebaseUid(userId);

    if (!user.subscriptionPlan || user.tier !== 'premium') {
      throw new BadRequestException('No active subscription found');
    }

    if (user.subscriptionCancelledAt) {
      throw new BadRequestException('Subscription is already cancelled');
    }

    // Mark subscription as cancelled but keep it active until expiry
    await this.usersService.update(user.firebaseUid, {
      subscriptionCancelledAt: new Date(),
    } as any);

    this.logger.log(`Subscription cancelled for user ${userId}. Will expire on ${user.subscriptionExpiry}`);

    // In a real implementation, you would also cancel the subscription in Cashfree
    // For now, we just let it expire naturally
  }

  async resumeSubscription(userId: string): Promise<void> {
    const user = await this.usersService.findByFirebaseUid(userId);

    if (!user.subscriptionPlan || user.tier !== 'premium') {
      throw new BadRequestException('No active subscription found');
    }

    if (!user.subscriptionCancelledAt) {
      throw new BadRequestException('Subscription is not cancelled');
    }

    // Check if subscription is still active (not expired)
    if (!user.subscriptionExpiry || user.subscriptionExpiry < new Date()) {
      throw new BadRequestException('Subscription has already expired. Please purchase a new subscription.');
    }

    // Remove the cancellation date to resume the subscription
    await this.usersService.update(user.firebaseUid, {
      subscriptionCancelledAt: null,
    } as any);

    this.logger.log(`Subscription resumed for user ${userId}`);
  }

  async getPricingPlans(): Promise<any[]> {
    return [
      {
        id: 'basic',
        name: 'Basic Plan',
        description: 'Perfect for job seekers getting started',
        monthlyPrice: 199,
        yearlyPrice: 1999,
        currency: 'INR',
        features: [
          '10 resume analyses per month',
          '5 mock interview sessions',
          'Basic portfolio templates',
          'Job application tracking',
          'Email support',
        ],
        resumeCredits: 10,
        interviewSessions: 5,
        portfolioTemplates: 3,
        priority: false,
      },
      {
        id: 'pro',
        name: 'Pro Plan',
        description: 'For serious professionals and career changers',
        monthlyPrice: 599,
        yearlyPrice: 5999,
        currency: 'INR',
        features: [
          'Unlimited resume analyses',
          'Unlimited mock interviews',
          'Premium portfolio templates',
          'Advanced job tracking',
          'Priority support',
          'AI-powered insights',
          'Custom branding',
        ],
        resumeCredits: -1, // Unlimited
        interviewSessions: -1, // Unlimited
        portfolioTemplates: 10,
        priority: true,
      },
    ];
  }

  private calculateAmount(dto: CreatePaymentIntentDto): number {
    // Calculate amount in paise (INR)
    if (dto.type === 'subscription') {
      const plans = {
        basic: { monthly: 19900, yearly: 199900 }, // ₹199 and ₹1999
        pro: { monthly: 59900, yearly: 599900 }, // ₹599 and ₹5999
      };
      return plans[dto.plan][dto.planDuration];
    } else if (dto.type === 'credits') {
      // ₹10 per credit
      return dto.creditsAmount * 1000;
    }
    return 0;
  }

  private async processSuccessfulPayment(payment: Payment): Promise<void> {
    const user = await this.usersService.findById(payment.userId.toString());

    if (payment.type === 'subscription') {
      // Update user subscription
      const expiryDate = new Date();
      if (payment.planDuration === 'monthly') {
        expiryDate.setMonth(expiryDate.getMonth() + 1);
      } else {
        expiryDate.setFullYear(expiryDate.getFullYear() + 1);
      }

      await this.usersService.updateSubscription(
        user.firebaseUid,
        payment.plan,
        expiryDate,
      );
    } else if (payment.type === 'credits') {
      // Add credits to user account
      await this.usersService.updateCredits(user.firebaseUid, payment.creditsAmount);
    }
  }
}
