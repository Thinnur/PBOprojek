# Auth Service

A comprehensive authentication microservice with Two-Factor Authentication (2FA) support, built with Node.js, Express, TypeScript, and MongoDB.

## Features

- **User Authentication**: Registration, login, logout, password reset
- **Two-Factor Authentication**: TOTP, SMS, and Email verification methods
- **Backup Codes**: Emergency access codes for account recovery
- **Rate Limiting**: Protection against brute force attacks
- **JWT Tokens**: Secure access and refresh tokens
- **MongoDB Integration**: Scalable document database
- **Redis Caching**: Fast token and session storage
- **Email & SMS Services**: Verification code delivery
- **Security Features**: Password hashing, input validation, CORS
- **Health Checks**: Service monitoring and status
- **Comprehensive Testing**: Unit and integration tests
- **API Documentation**: Detailed endpoint documentation

## Tech Stack

- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Language**: TypeScript
- **Database**: MongoDB with Mongoose ODM
- **Cache**: Redis
- **Authentication**: JWT (JSON Web Tokens)
- **2FA**: TOTP (Time-based One-Time Password)
- **Validation**: Zod, Express Validator
- **Testing**: Jest, Supertest
- **Logging**: Winston
- **Security**: Helmet, bcryptjs, rate limiting

## Quick Start

### Prerequisites

- Node.js 18 or higher
- MongoDB 5.0 or higher
- Redis 6.0 or higher
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd auth-service
```

2. Install dependencies:
```bash
npm install
```

3. Create environment file:
```bash
cp .env.example .env
```

4. Configure environment variables in `.env`:
```env
# Server
NODE_ENV=development
PORT=3000

# Database
MONGODB_URI=mongodb://localhost:27017/auth-service

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-super-secret-jwt-key
JWT_REFRESH_SECRET=your-super-secret-refresh-key

# Email (optional)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password

# SMS (optional)
TWILIO_ACCOUNT_SID=your-twilio-sid
TWILIO_AUTH_TOKEN=your-twilio-token
TWILIO_PHONE_NUMBER=+1234567890
```

5. Start the development server:
```bash
npm run dev
```

The service will be available at `http://localhost:3000`

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `POST /api/auth/refresh-token` - Refresh access token
- `POST /api/auth/forgot-password` - Request password reset
- `POST /api/auth/reset-password` - Reset password
- `GET /api/auth/me` - Get user profile
- `PUT /api/auth/me` - Update user profile
- `POST /api/auth/change-password` - Change password

### Two-Factor Authentication
- `POST /api/2fa/enable` - Enable 2FA
- `POST /api/2fa/verify` - Verify 2FA setup
- `POST /api/2fa/disable` - Disable 2FA
- `POST /api/2fa/verify-login` - Verify 2FA for login
- `GET /api/2fa/backup-codes` - Get backup codes
- `POST /api/2fa/regenerate-backup-codes` - Regenerate backup codes
- `POST /api/2fa/verify-backup-code` - Verify backup code
- `GET /api/2fa/status` - Get 2FA status
- `POST /api/2fa/send-sms` - Send SMS verification code
- `POST /api/2fa/send-email` - Send email verification code
- `GET /api/2fa/stats` - Get 2FA statistics (admin)
- `GET /api/2fa/health` - Health check

### Health Check
- `GET /health` - Service health status

## Usage Examples

### Register a new user
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePassword123!",
    "firstName": "John",
    "lastName": "Doe"
  }'
```

### Login
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePassword123!"
  }'
```

### Enable 2FA
```bash
curl -X POST http://localhost:3000/api/2fa/enable \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "method": "totp"
  }'
```

### Verify 2FA for login
```bash
curl -X POST http://localhost:3000/api/2fa/verify-login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "two_factor_token": "123456"
  }'
```

## Development

### Scripts

```bash
# Development
npm run dev          # Start development server
npm run build        # Build for production
npm start            # Start production server

# Testing
npm test             # Run tests
npm run test:watch   # Run tests in watch mode
npm run test:coverage # Run tests with coverage

# Code Quality
npm run lint         # Run ESLint
npm run lint:fix     # Fix ESLint issues
npm run format       # Format code with Prettier
npm run type-check   # Check TypeScript types

# Database
npm run migrate      # Run database migrations
npm run seed         # Seed database with test data
```

### Project Structure

```
src/
├── controllers/     # Request handlers
├── services/        # Business logic
├── models/          # Database models
├── routes/          # API routes
├── middleware/      # Express middleware
├── utils/           # Utility functions
├── database/        # Database connections
├── config/          # Configuration
├── validators/      # Input validation
├── types/           # TypeScript types
├── test/            # Test files
├── docs/            # Documentation
├── app.ts           # Express app setup
└── index.ts         # Main entry point
```

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment mode | `development` |
| `PORT` | Server port | `3000` |
| `MONGODB_URI` | MongoDB connection string | - |
| `REDIS_URL` | Redis connection string | - |
| `JWT_SECRET` | JWT signing secret | - |
| `JWT_REFRESH_SECRET` | JWT refresh secret | - |
| `SMTP_HOST` | SMTP server host | - |
| `SMTP_PORT` | SMTP server port | `587` |
| `SMTP_USER` | SMTP username | - |
| `SMTP_PASS` | SMTP password | - |
| `TWILIO_ACCOUNT_SID` | Twilio account SID | - |
| `TWILIO_AUTH_TOKEN` | Twilio auth token | - |
| `TWILIO_PHONE_NUMBER` | Twilio phone number | - |

## Security Features

- **Password Hashing**: bcrypt with 12 salt rounds
- **JWT Tokens**: Secure access and refresh tokens
- **Rate Limiting**: Protection against brute force attacks
- **Input Validation**: Comprehensive request validation
- **CORS**: Configurable cross-origin resource sharing
- **Security Headers**: Helmet.js for security headers
- **2FA Support**: Multiple authentication methods
- **Backup Codes**: Emergency access codes
- **Account Locking**: Temporary account lockout
- **Session Management**: Secure session handling

## Testing

### Run Tests
```bash
# All tests
npm test

# Watch mode
npm run test:watch

# With coverage
npm run test:coverage

# Specific test file
npm test -- twoFactor.test.ts
```

### Test Structure
- **Unit Tests**: Individual function testing
- **Integration Tests**: API endpoint testing
- **E2E Tests**: Full workflow testing

## Deployment

### Docker

1. Build the image:
```bash
docker build -t auth-service .
```

2. Run the container:
```bash
docker run -p 3000:3000 auth-service
```

### Production

1. Build the application:
```bash
npm run build
```

2. Start the production server:
```bash
npm start
```

### Environment Setup

For production deployment, ensure you have:

- MongoDB cluster or instance
- Redis cluster or instance
- Environment variables configured
- SSL certificates (if using HTTPS)
- Reverse proxy (nginx, etc.)

## Monitoring

### Health Checks
- `GET /health` - Basic health status
- `GET /api/2fa/health` - 2FA service health

### Logging
- Structured logging with Winston
- Different log levels (error, warn, info, debug)
- Request/response logging
- Error tracking

### Metrics
- Request count and response times
- Error rates
- Database connection status
- Redis connection status

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For support and questions:

- Create an issue in the repository
- Check the [documentation](src/docs/)
- Review the [API documentation](src/docs/2FA_README.md)

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for a list of changes and version history.