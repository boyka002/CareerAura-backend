import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Query,
  UseGuards,
  ClassSerializerInterceptor,
  UseInterceptors,
  Headers,
  RawBodyRequest,
  Req,
  Logger,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { BillingService } from './billing.service';
import { CashfreeService } from './cashfree.service';
import {
  CreatePaymentIntentDto,
  ConfirmPaymentDto,
  CreateSubscriptionDto,
  PurchaseCreditsDto,
  PaymentResponseDto,
  SubscriptionStatusDto,
  PricingPlanDto,
} from './dto/billing.dto';
import { FirebaseAuthGuard } from '../shared/guards/firebase-auth.guard';
import { User, type AuthenticatedUser } from '../shared/decorators/user.decorator';
import { ApiResponseDto, PaginationDto } from '../shared/dto/common.dto';

@ApiTags('Billing')
@Controller('billing')
@UseInterceptors(ClassSerializerInterceptor)
export class BillingController {
  private readonly logger = new Logger(BillingController.name);

  constructor(
    private readonly billingService: BillingService,
    private readonly cashfreeService: CashfreeService,
  ) {}

  @Post('payment-intent')
  @UseGuards(FirebaseAuthGuard)
  @ApiBearerAuth('firebase-auth')
  @ApiOperation({ summary: 'Create a payment order with Cashfree' })
  @ApiResponse({
    status: 201,
    description: 'Payment order created successfully',
  })
  async createPaymentIntent(
    @User() user: AuthenticatedUser,
    @Body() createPaymentIntentDto: CreatePaymentIntentDto,
  ): Promise<ApiResponseDto<{ paymentSessionId: string; orderId: string }>> {
    const result = await this.billingService.createPaymentIntent(
      user.uid,
      createPaymentIntentDto,
    );

    return {
      success: true,
      message: 'Payment order created successfully',
      data: result,
    };
  }

  @Post('confirm-payment')
  @UseGuards(FirebaseAuthGuard)
  @ApiBearerAuth('firebase-auth')
  @ApiOperation({ summary: 'Verify and confirm a payment' })
  @ApiResponse({
    status: 200,
    description: 'Payment verified successfully',
    type: PaymentResponseDto,
  })
  async confirmPayment(
    @Body() confirmPaymentDto: ConfirmPaymentDto,
  ): Promise<ApiResponseDto<PaymentResponseDto>> {
    try {
      const payment = await this.billingService.confirmPayment(
        confirmPaymentDto.paymentIntentId, // This will be orderId
      );

      return {
        success: true,
        message: 'Payment verified successfully',
        data: payment,
      };
    } catch (error) {
      this.logger.error(`Error in confirmPayment controller: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Post('subscription')
  @UseGuards(FirebaseAuthGuard)
  @ApiBearerAuth('firebase-auth')
  @ApiOperation({ summary: 'Create a subscription payment order' })
  @ApiResponse({
    status: 201,
    description: 'Subscription order created successfully',
  })
  async createSubscription(
    @User() user: AuthenticatedUser,
    @Body() createSubscriptionDto: CreateSubscriptionDto,
  ): Promise<ApiResponseDto<{ paymentSessionId: string; orderId: string }>> {
    const result = await this.billingService.createSubscription(
      user.uid,
      createSubscriptionDto,
    );

    return {
      success: true,
      message: 'Subscription order created successfully',
      data: result,
    };
  }

  @Delete('subscription')
  @UseGuards(FirebaseAuthGuard)
  @ApiBearerAuth('firebase-auth')
  @ApiOperation({ summary: 'Cancel active subscription' })
  @ApiResponse({
    status: 200,
    description: 'Subscription cancelled successfully',
  })
  async cancelSubscription(
    @User() user: AuthenticatedUser,
  ): Promise<ApiResponseDto<any>> {
    await this.billingService.cancelSubscription(user.uid);

    return {
      success: true,
      message: 'Subscription cancelled successfully. It will remain active until the end of the current billing period.',
      data: null,
    };
  }

  @Post('resume-subscription')
  @UseGuards(FirebaseAuthGuard)
  @ApiBearerAuth('firebase-auth')
  @ApiOperation({ summary: 'Resume cancelled subscription' })
  @ApiResponse({
    status: 200,
    description: 'Subscription resumed successfully',
  })
  async resumeSubscription(
    @User() user: AuthenticatedUser,
  ): Promise<ApiResponseDto<any>> {
    await this.billingService.resumeSubscription(user.uid);

    return {
      success: true,
      message: 'Subscription resumed successfully',
      data: null,
    };
  }

  @Post('credits')
  @UseGuards(FirebaseAuthGuard)
  @ApiBearerAuth('firebase-auth')
  @ApiOperation({ summary: 'Purchase additional credits' })
  @ApiResponse({
    status: 201,
    description: 'Credit purchase initiated successfully',
  })
  async purchaseCredits(
    @User() user: AuthenticatedUser,
    @Body() purchaseCreditsDto: PurchaseCreditsDto,
  ): Promise<ApiResponseDto<{ paymentSessionId: string; orderId: string }>> {
    const result = await this.billingService.purchaseCredits(
      user.uid,
      purchaseCreditsDto,
    );

    return {
      success: true,
      message: 'Credit purchase initiated successfully',
      data: result,
    };
  }

  @Get('payments')
  @UseGuards(FirebaseAuthGuard)
  @ApiBearerAuth('firebase-auth')
  @ApiOperation({ summary: 'Get payment history' })
  @ApiResponse({
    status: 200,
    description: 'Payment history retrieved successfully',
    type: [PaymentResponseDto],
  })
  async getPaymentHistory(
    @User() user: AuthenticatedUser,
    @Query() query: PaginationDto,
  ): Promise<ApiResponseDto<PaymentResponseDto[]>> {
    const { payments, total } = await this.billingService.getPaymentHistory(
      user.uid,
      query.page,
      query.limit,
    );

    const totalPages = Math.ceil(total / query.getLimit());

    return {
      success: true,
      message: 'Payment history retrieved successfully',
      data: payments,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    };
  }

  @Get('subscription/status')
  @UseGuards(FirebaseAuthGuard)
  @ApiBearerAuth('firebase-auth')
  @ApiOperation({ summary: 'Get current subscription status' })
  @ApiResponse({
    status: 200,
    description: 'Subscription status retrieved successfully',
    type: SubscriptionStatusDto,
  })
  async getSubscriptionStatus(
    @User() user: AuthenticatedUser,
  ): Promise<ApiResponseDto<SubscriptionStatusDto>> {
    const status = await this.billingService.getSubscriptionStatus(user.uid);

    return {
      success: true,
      message: 'Subscription status retrieved successfully',
      data: status,
    };
  }

  @Get('plans')
  @ApiOperation({ summary: 'Get available pricing plans' })
  @ApiResponse({
    status: 200,
    description: 'Pricing plans retrieved successfully',
    type: [PricingPlanDto],
  })
  async getPricingPlans(): Promise<ApiResponseDto<PricingPlanDto[]>> {
    const plans = await this.billingService.getPricingPlans();

    return {
      success: true,
      message: 'Pricing plans retrieved successfully',
      data: plans,
    };
  }

  @Post('webhook/cashfree')
  @ApiOperation({ summary: 'Cashfree webhook endpoint' })
  @ApiResponse({
    status: 200,
    description: 'Webhook processed successfully',
  })
  async handleCashfreeWebhook(
    @Req() req: any,
    @Headers('x-webhook-signature') signature: string,
    @Headers('x-webhook-timestamp') timestamp: string,
    @Body() webhookData: any,
  ): Promise<{ success: boolean }> {
    try {
      this.logger.log('Received Cashfree webhook');

      // Verify webhook signature
      const rawBody = JSON.stringify(webhookData);
      const isValid = this.cashfreeService.verifyWebhookSignature(
        rawBody,
        signature,
        timestamp,
      );

      if (!isValid) {
        this.logger.error('Invalid webhook signature');
        return { success: false };
      }

      // Process webhook based on event type
      const { type, data } = webhookData;

      this.logger.log(`Processing webhook event: ${type}`);

      switch (type) {
        case 'PAYMENT_SUCCESS_WEBHOOK':
          await this.billingService.confirmPayment(data.order.order_id);
          this.logger.log(`Payment successful for order: ${data.order.order_id}`);
          break;

        case 'PAYMENT_FAILED_WEBHOOK':
          this.logger.log(`Payment failed for order: ${data.order.order_id}`);
          // Update payment status to failed
          break;

        case 'PAYMENT_USER_DROPPED_WEBHOOK':
          this.logger.log(`Payment dropped by user for order: ${data.order.order_id}`);
          break;

        default:
          this.logger.warn(`Unhandled webhook event type: ${type}`);
      }

      return { success: true };
    } catch (error) {
      this.logger.error(`Webhook processing failed: ${error.message}`, error.stack);
      return { success: false };
    }
  }
}
