import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

// Import Cashfree SDK
const { Cashfree } = require('cashfree-pg');
const { CFEnvironment } = require('cashfree-pg');

export interface CreateOrderRequest {
  orderId: string;
  orderAmount: number; // in INR
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  returnUrl: string;
  orderNote?: string;
  orderMeta?: {
    userId: string;
    type: string;
    plan?: string;
    planDuration?: string;
    creditsAmount?: string;
  };
}

export interface OrderResponse {
  orderId: string;
  paymentSessionId: string;
  orderStatus: string;
}

export interface PaymentVerification {
  orderId: string;
  orderAmount: number;
  orderStatus: string;
  paymentTime?: string;
  paymentMethod?: string;
  cashfreePaymentId?: string;
}

@Injectable()
export class CashfreeService {
  private readonly logger = new Logger(CashfreeService.name);
  private readonly environment: string;
  private clientId: string;
  private clientSecret: string;
  private cashfree: any;

  constructor(private configService: ConfigService) {
    this.clientId = this.configService.get<string>('CASHFREE_CLIENT_ID');
    this.clientSecret = this.configService.get<string>('CASHFREE_CLIENT_SECRET');
    this.environment = this.configService.get<string>('CASHFREE_ENVIRONMENT', 'sandbox');

    if (!this.clientId || !this.clientSecret) {
      this.logger.warn('Cashfree credentials not configured. Payment processing will not work.');
      return;
    }

    try {
      // Initialize Cashfree SDK instance
      const cfEnvironment = this.environment === 'production'
        ? CFEnvironment.PRODUCTION
        : CFEnvironment.SANDBOX;

      this.cashfree = new Cashfree(
        cfEnvironment,
        this.clientId,
        this.clientSecret
      );

      this.logger.log(`Cashfree initialized in ${this.environment} mode with Client ID: ${this.clientId.substring(0, 10)}...`);
    } catch (error) {
      this.logger.error('Failed to initialize Cashfree:', error);
      throw error;
    }
  }

  /**
   * Create a new order in Cashfree
   */
  async createOrder(request: CreateOrderRequest): Promise<OrderResponse> {
    if (!this.cashfree) {
      throw new BadRequestException('Cashfree is not configured');
    }

    try {
      this.logger.log(`Creating Cashfree order: ${request.orderId}`);

      const orderRequest = {
        order_id: request.orderId, // Include our order ID
        order_amount: request.orderAmount,
        order_currency: 'INR',
        customer_details: {
          customer_id: request.orderMeta?.userId || 'guest',
          customer_name: request.customerName,
          customer_email: request.customerEmail,
          customer_phone: request.customerPhone,
        },
        order_meta: {
          return_url: request.returnUrl,
          notify_url: this.configService.get<string>('CASHFREE_WEBHOOK_URL'),
        },
        order_note: request.orderNote || '',
      };

      this.logger.log(`Order request: ${JSON.stringify(orderRequest)}`);

      const response = await this.cashfree.PGCreateOrder(orderRequest);

      this.logger.log(`Order created successfully: ${request.orderId}`);
      this.logger.log(`Response: ${JSON.stringify(response.data)}`);

      return {
        orderId: response.data.order_id,
        paymentSessionId: response.data.payment_session_id,
        orderStatus: response.data.order_status,
      };
    } catch (error) {
      this.logger.error(`Failed to create order: ${error.message}`, error.stack);
      if (error.response) {
        this.logger.error(`Cashfree API Error: ${JSON.stringify(error.response.data)}`);
      }
      throw new BadRequestException(`Failed to create order: ${error.message}`);
    }
  }

  /**
   * Verify payment status
   */
  async verifyPayment(orderId: string): Promise<PaymentVerification> {
    if (!this.cashfree) {
      throw new BadRequestException('Cashfree is not configured');
    }

    try {
      this.logger.log(`Verifying payment for order: ${orderId}`);

      const response = await this.cashfree.PGOrderFetchPayments(orderId);

      if (!response.data || response.data.length === 0) {
        throw new BadRequestException('No payment found for this order');
      }

      const payment = response.data[0];

      return {
        orderId: payment.order_id,
        orderAmount: payment.order_amount,
        orderStatus: payment.payment_status,
        paymentTime: payment.payment_time,
        paymentMethod: payment.payment_group,
        cashfreePaymentId: payment.cf_payment_id,
      };
    } catch (error) {
      this.logger.error(`Failed to verify payment: ${error.message}`, error.stack);
      throw new BadRequestException(`Failed to verify payment: ${error.message}`);
    }
  }

  /**
   * Get order details
   */
  async getOrderDetails(orderId: string): Promise<any> {
    if (!this.cashfree) {
      throw new BadRequestException('Cashfree is not configured');
    }

    try {
      this.logger.log(`Fetching order details: ${orderId}`);

      const response = await this.cashfree.PGFetchOrder(orderId);

      return response.data;
    } catch (error) {
      this.logger.error(`Failed to fetch order: ${error.message}`, error.stack);
      throw new BadRequestException(`Failed to fetch order: ${error.message}`);
    }
  }

  /**
   * Verify webhook signature
   */
  verifyWebhookSignature(
    webhookBody: string,
    receivedSignature: string,
    timestamp: string,
  ): boolean {
    try {
      const clientSecret = this.configService.get<string>('CASHFREE_CLIENT_SECRET');
      
      // Cashfree signature verification
      // signature = base64(sha256(timestamp + webhookBody + clientSecret))
      const crypto = require('crypto');
      const signatureData = timestamp + webhookBody + clientSecret;
      const computedSignature = crypto
        .createHash('sha256')
        .update(signatureData)
        .digest('base64');

      return computedSignature === receivedSignature;
    } catch (error) {
      this.logger.error(`Webhook signature verification failed: ${error.message}`);
      return false;
    }
  }

  /**
   * Process refund
   */
  async processRefund(
    orderId: string,
    refundAmount: number,
    refundNote: string,
  ): Promise<any> {
    if (!this.cashfree) {
      throw new BadRequestException('Cashfree is not configured');
    }

    try {
      this.logger.log(`Processing refund for order: ${orderId}`);

      const refundRequest = {
        refund_amount: refundAmount,
        refund_note: refundNote,
      };

      const response = await this.cashfree.PGOrderCreateRefund(
        orderId,
        refundRequest,
      );

      this.logger.log(`Refund processed successfully: ${response.data.refund_id}`);

      return response.data;
    } catch (error) {
      this.logger.error(`Failed to process refund: ${error.message}`, error.stack);
      throw new BadRequestException(`Failed to process refund: ${error.message}`);
    }
  }

  /**
   * Get environment (sandbox or production)
   */
  getEnvironment(): string {
    return this.environment;
  }

  /**
   * Check if Cashfree is configured
   */
  isConfigured(): boolean {
    return !!this.cashfree;
  }
}

