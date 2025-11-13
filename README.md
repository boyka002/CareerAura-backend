# CareerAura Backend API

A comprehensive NestJS backend for the CareerAura career development platform, featuring Firebase authentication, MongoDB integration, and complete career management tools.

## 🚀 Features

- **Firebase Authentication**: Secure user authentication with Firebase Admin SDK
- **Resume Analysis**: AI-powered resume analysis and feedback
- **Mock Interviews**: Interactive interview sessions with AI evaluation
- **Portfolio Builder**: Dynamic portfolio creation with multiple templates
- **Job Tracking**: Complete job application management system
- **Billing Integration**: Stripe-powered subscription and payment processing
- **Admin Dashboard**: Comprehensive admin tools and analytics
- **API Documentation**: Auto-generated Swagger documentation

## 🏗️ Architecture

```
src/
├── auth/              # Firebase token verification + user sync
├── users/             # User profile management
├── resumes/           # Resume analyzer + history
├── interviews/        # Mock interview sessions
├── portfolios/        # Portfolio CRUD + templates
├── jobs/              # Job application tracker
├── billing/           # Stripe payments + subscriptions
├── admin/             # Admin panel + analytics
├── shared/            # Guards, decorators, DTOs
├── config/            # Environment configuration
└── main.ts           # Application bootstrap
```

## 📋 Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- MongoDB (local or cloud)
- Firebase project with Admin SDK
- Stripe account (for payments)
- AWS S3 bucket (for file storage)

## 🛠️ Installation & Setup

### 1. Clone and Install Dependencies

```bash
# Navigate to the backend directory
cd CareerAura-Web/creeraura-backend

# Install dependencies
npm install
```

### 2. Environment Configuration

Create a `.env` file in the root directory with the following variables:

```env
# Database Configuration
MONGO_URI=mongodb://localhost:27017/careeraura

# Firebase Configuration
FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_CLIENT_EMAIL=your-firebase-client-email
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_PRIVATE_KEY_HERE\n-----END PRIVATE KEY-----\n"

# AWS S3 Configuration
AWS_S3_BUCKET=your-s3-bucket-name
AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
AWS_REGION=us-east-1

# Stripe Configuration
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret

# Application Configuration
PORT=3000
NODE_ENV=development
JWT_SECRET=your-super-secret-jwt-key

# API Rate Limiting
THROTTLE_TTL=60
THROTTLE_LIMIT=10
```

### 3. Database Setup

#### Option A: Local MongoDB with Docker

```bash
# Start MongoDB and Mongo Express
docker-compose up -d

# MongoDB will be available at: mongodb://localhost:27017/careeraura
# Mongo Express UI: http://localhost:8081
```

#### Option B: MongoDB Atlas (Cloud)

1. Create a MongoDB Atlas account
2. Create a new cluster
3. Get your connection string
4. Update `MONGO_URI` in `.env`

### 4. Firebase Setup

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project or select existing
3. Enable Authentication with Email/Password
4. Go to Project Settings > Service Accounts
5. Generate a new private key
6. Extract the values for your `.env` file:
   - `FIREBASE_PROJECT_ID`: Your project ID
   - `FIREBASE_CLIENT_EMAIL`: From the service account JSON
   - `FIREBASE_PRIVATE_KEY`: From the service account JSON (keep the \n characters)

### 5. Stripe Setup (Optional for testing)

1. Create a [Stripe account](https://stripe.com)
2. Get your test API keys from the dashboard
3. Update `STRIPE_SECRET_KEY` in `.env`
4. For webhooks, use Stripe CLI or ngrok for local testing

### 6. AWS S3 Setup (Optional for file uploads)

1. Create an AWS account
2. Create an S3 bucket
3. Create IAM user with S3 permissions
4. Update AWS credentials in `.env`

## 🚀 Running the Application

```bash
# Development mode with hot reload
npm run start:dev

# Production mode
npm run start:prod

# Debug mode
npm run start:debug
```

The API will be available at:
- **API Base URL**: http://localhost:3000/api
- **Swagger Documentation**: http://localhost:3000/api/docs

## 📚 API Documentation

### Authentication

All protected endpoints require a Firebase ID token in the Authorization header:

```
Authorization: Bearer <firebase-id-token>
```

### Core Endpoints

#### Authentication
- `POST /api/auth/sync` - Sync user with Firebase token

#### Users
- `GET /api/users/profile` - Get current user profile
- `PUT /api/users/profile` - Update user profile
- `GET /api/users/credits` - Get user credits

#### Resumes
- `POST /api/resumes/upload` - Upload resume file
- `POST /api/resumes/analyze` - Analyze uploaded resume
- `GET /api/resumes/history` - Get analysis history
- `GET /api/resumes/:id` - Get specific resume
- `DELETE /api/resumes/:id` - Delete resume

#### Interviews
- `POST /api/interviews/start` - Start mock interview
- `POST /api/interviews/answer` - Submit interview answer
- `GET /api/interviews/session/:sessionId` - Get interview session
- `GET /api/interviews/history` - Get interview history

#### Portfolios
- `POST /api/portfolios` - Create portfolio
- `GET /api/portfolios/me` - Get user's portfolio
- `PUT /api/portfolios/me` - Update portfolio
- `GET /api/portfolios/:username` - View public portfolio
- `GET /api/portfolios/templates` - Get available templates

#### Jobs
- `POST /api/jobs` - Create job entry
- `GET /api/jobs` - Get user's jobs
- `PUT /api/jobs/:id` - Update job
- `DELETE /api/jobs/:id` - Delete job
- `GET /api/jobs/statistics` - Get job statistics

#### Billing
- `POST /api/billing/payment-intent` - Create payment intent
- `POST /api/billing/subscription` - Create subscription
- `GET /api/billing/payments` - Get payment history
- `GET /api/billing/plans` - Get pricing plans

#### Admin (Admin only)
- `GET /api/admin/users` - Get all users
- `GET /api/admin/analytics` - Get platform analytics
- `POST /api/admin/users/:id/block` - Block user

## 🧪 Testing the API

### Using Swagger UI

1. Start the application: `npm run start:dev`
2. Open http://localhost:3000/api/docs
3. Use the "Authorize" button to add your Firebase token
4. Test endpoints directly from the UI

### Using Postman/Insomnia

1. Import the API collection (can be generated from Swagger)
2. Set up environment variables:
   - `baseUrl`: http://localhost:3000/api
   - `authToken`: Your Firebase ID token
3. Add Authorization header: `Bearer {{authToken}}`

### Sample API Calls

#### 1. Sync User (First-time setup)
```bash
curl -X POST http://localhost:3000/api/auth/sync \
  -H "Authorization: Bearer YOUR_FIREBASE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "username": "johndoe",
    "firstName": "John",
    "lastName": "Doe"
  }'
```

#### 2. Get User Profile
```bash
curl -X GET http://localhost:3000/api/users/profile \
  -H "Authorization: Bearer YOUR_FIREBASE_TOKEN"
```

#### 3. Create Job Entry
```bash
curl -X POST http://localhost:3000/api/jobs \
  -H "Authorization: Bearer YOUR_FIREBASE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Software Engineer",
    "company": "Tech Corp",
    "location": "San Francisco, CA",
    "jobType": "full-time",
    "workMode": "remote"
  }'
```

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

## 🔧 Development

### Project Structure

- **Controllers**: Handle HTTP requests and responses
- **Services**: Business logic and data processing
- **Schemas**: MongoDB data models using Mongoose
- **DTOs**: Data Transfer Objects for validation
- **Guards**: Authentication and authorization
- **Modules**: Feature organization and dependency injection

### Adding New Features

1. Create a new module: `nest g module feature-name`
2. Generate controller: `nest g controller feature-name`
3. Generate service: `nest g service feature-name`
4. Create schemas, DTOs, and business logic
5. Import the module in `app.module.ts`

## 🚨 Troubleshooting

### Common Issues

1. **MongoDB Connection Failed**
   - Ensure MongoDB is running
   - Check connection string in `.env`
   - Verify network connectivity

2. **Firebase Authentication Errors**
   - Verify Firebase configuration
   - Check private key format (keep \n characters)
   - Ensure Firebase project has Authentication enabled

3. **Stripe Integration Issues**
   - Use test keys for development
   - Check webhook endpoint configuration
   - Verify Stripe CLI setup for local testing

### Debug Mode

Run the application in debug mode to get detailed error information:

```bash
npm run start:debug
```

## 📈 Manual Steps Required

### 1. Firebase Configuration
- Create Firebase project
- Enable Authentication
- Generate service account key
- Add Firebase config to `.env`

### 2. Database Setup
- Install MongoDB or use MongoDB Atlas
- Update connection string in `.env`
- Run `docker-compose up -d` for local setup

### 3. Environment Variables
- Copy `.env.example` to `.env`
- Fill in all required values
- Never commit `.env` to version control

### 4. Admin Access
- Update admin emails in `src/admin/guards/admin.guard.ts`
- Or set admin emails via environment variables

### 5. Stripe Integration (Optional)
- Create Stripe account
- Get API keys
- Set up webhooks for production

### 6. File Storage (Optional)
- Configure AWS S3 bucket
- Set up IAM permissions
- Update AWS credentials in `.env`

## 🧪 Testing All Endpoints

### 1. Start the Application
```bash
npm run start:dev
```

### 2. Access Swagger Documentation
Open http://localhost:3000/api/docs

### 3. Get Firebase Token
- Create a user in your Firebase project
- Use Firebase SDK to get ID token
- Or use Firebase Auth REST API

### 4. Test Authentication Flow
1. POST `/api/auth/sync` with Firebase token
2. Verify user creation in database
3. Test protected endpoints

### 5. Test Each Module
- **Users**: Profile management
- **Resumes**: File upload and analysis
- **Interviews**: Session management
- **Portfolios**: CRUD operations
- **Jobs**: Application tracking
- **Billing**: Payment processing
- **Admin**: User management

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support

For support and questions:
- Check the API documentation at `/api/docs`
- Review the troubleshooting section above
- Create an issue in the repository

---

**Note**: This is a development setup guide. For production deployment, additional security and performance configurations are required.
