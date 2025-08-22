# Two-Factor Authentication (2FA) Documentation

## Overview

The Two-Factor Authentication (2FA) service provides secure multi-factor authentication for users. It supports multiple authentication methods including TOTP (Time-based One-Time Password), SMS, and Email verification codes.

## Features

- **Multiple Authentication Methods**: TOTP, SMS, and Email verification
- **Backup Codes**: Emergency access codes for account recovery
- **Rate Limiting**: Protection against brute force attacks
- **Secure Storage**: Encrypted secrets and backup codes
- **Admin Statistics**: Usage analytics and monitoring
- **Health Checks**: Service status monitoring

## Authentication Methods

### 1. TOTP (Time-based One-Time Password)
- Uses authenticator apps like Google Authenticator, Authy, or Microsoft Authenticator
- Generates 6-digit codes that change every 30 seconds
- Most secure and recommended method

### 2. SMS Verification
- Sends 6-digit codes via SMS
- Requires valid phone number
- Good for users without authenticator apps

### 3. Email Verification
- Sends 6-digit codes via email
- Requires valid email address
- Good backup option

## API Endpoints

### Enable 2FA
```http
POST /api/2fa/enable
Authorization: Bearer <token>
Content-Type: application/json

{
  "method": "totp" // "totp", "sms", or "email"
}
```

**Response:**
```json
{
  "success": true,
  "message": "2FA enabled successfully",
  "data": {
    "secret": "JBSWY3DPEHPK3PXP", // Only for TOTP
    "qrCode": "otpauth://totp/...", // Only for TOTP
    "backupCodes": ["ABC123DEF", "GHI456JKL", ...],
    "method": "totp",
    "enabled": false
  }
}
```

### Verify 2FA Setup
```http
POST /api/2fa/verify
Authorization: Bearer <token>
Content-Type: application/json

{
  "token": "123456",
  "method": "totp"
}
```

### Disable 2FA
```http
POST /api/2fa/disable
Authorization: Bearer <token>
Content-Type: application/json

{
  "password": "userPassword123!",
  "two_factor_token": "123456"
}
```

### Verify 2FA for Login
```http
POST /api/2fa/verify-login
Content-Type: application/json

{
  "email": "user@example.com",
  "two_factor_token": "123456"
}
```

### Get Backup Codes
```http
GET /api/2fa/backup-codes
Authorization: Bearer <token>
```

### Regenerate Backup Codes
```http
POST /api/2fa/regenerate-backup-codes
Authorization: Bearer <token>
Content-Type: application/json

{
  "password": "userPassword123!",
  "two_factor_token": "123456"
}
```

### Verify Backup Code
```http
POST /api/2fa/verify-backup-code
Content-Type: application/json

{
  "email": "user@example.com",
  "backup_code": "ABC123DEF"
}
```

### Get 2FA Status
```http
GET /api/2fa/status
Authorization: Bearer <token>
```

### Send SMS Verification Code
```http
POST /api/2fa/send-sms
Authorization: Bearer <token>
Content-Type: application/json

{
  "phone_number": "+1234567890"
}
```

### Send Email Verification Code
```http
POST /api/2fa/send-email
Authorization: Bearer <token>
Content-Type: application/json

{
  "email": "user@example.com"
}
```

### Get 2FA Statistics (Admin Only)
```http
GET /api/2fa/stats
Authorization: Bearer <admin_token>
```

### Health Check
```http
GET /api/2fa/health
```

## Security Features

### Rate Limiting
- **2FA Operations**: 5 requests per 15 minutes per IP
- **Login Verification**: 10 requests per 15 minutes per IP
- **SMS/Email Codes**: 3 requests per 15 minutes per user

### Data Protection
- All secrets are hashed using bcrypt
- Backup codes are individually hashed
- Temporary codes stored in Redis with expiration
- No sensitive data logged

### Validation
- Input validation using Zod schemas
- Token format validation (6-8 digits)
- Backup code format validation (8-10 alphanumeric)
- Email and phone number format validation

## Database Schema

### TwoFactorAuth Collection
```javascript
{
  _id: ObjectId,
  userId: ObjectId,
  method: "totp" | "sms" | "email",
  secret: String, // Hashed
  enabled: Boolean,
  backupCodes: [String], // Hashed
  verifiedAt: Date,
  disabledAt: Date,
  lastUsed: Date,
  createdAt: Date,
  updatedAt: Date
}
```

### BackupCode Collection
```javascript
{
  _id: ObjectId,
  userId: ObjectId,
  code: String, // Hashed
  used: Boolean,
  usedAt: Date,
  createdAt: Date,
  updatedAt: Date
}
```

## Implementation Guide

### 1. Frontend Integration

#### Enable 2FA (TOTP)
```javascript
// 1. Enable 2FA
const enableResponse = await fetch('/api/2fa/enable', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({ method: 'totp' })
});

const { data } = await enableResponse.json();

// 2. Display QR code to user
const qrCode = data.qrCode;
// Show QR code for scanning with authenticator app

// 3. Display backup codes to user
const backupCodes = data.backupCodes;
// Show backup codes for safe storage

// 4. Verify setup
const token = await getTokenFromUser(); // Get from authenticator app
const verifyResponse = await fetch('/api/2fa/verify', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({ token, method: 'totp' })
});
```

#### Login with 2FA
```javascript
// 1. Normal login
const loginResponse = await fetch('/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password })
});

const { requires2FA } = await loginResponse.json();

if (requires2FA) {
  // 2. Get 2FA token from user
  const twoFactorToken = await get2FATokenFromUser();
  
  // 3. Verify 2FA
  const verifyResponse = await fetch('/api/2fa/verify-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, two_factor_token: twoFactorToken })
  });
}
```

### 2. Error Handling

```javascript
try {
  const response = await fetch('/api/2fa/enable', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ method: 'totp' })
  });

  if (!response.ok) {
    const error = await response.json();
    
    switch (response.status) {
      case 400:
        // Validation error
        console.error('Validation error:', error.message);
        break;
      case 401:
        // Unauthorized
        console.error('Authentication required');
        break;
      case 429:
        // Rate limited
        console.error('Too many attempts, try again later');
        break;
      default:
        console.error('Unexpected error:', error.message);
    }
  }
} catch (error) {
  console.error('Network error:', error);
}
```

### 3. Best Practices

#### For Users
- Store backup codes securely (password manager, safe location)
- Use authenticator apps for TOTP
- Keep phone number and email updated
- Don't share 2FA codes with anyone

#### For Developers
- Implement proper error handling
- Show clear instructions to users
- Provide fallback options (backup codes)
- Log security events for monitoring
- Regular security audits

## Monitoring and Analytics

### Key Metrics
- 2FA adoption rate
- Method distribution (TOTP vs SMS vs Email)
- Backup code usage
- Failed verification attempts
- Rate limiting events

### Admin Dashboard
```javascript
// Get 2FA statistics
const statsResponse = await fetch('/api/2fa/stats', {
  headers: { 'Authorization': `Bearer ${adminToken}` }
});

const stats = await statsResponse.json();
console.log('2FA Adoption Rate:', stats.data.enabledPercentage + '%');
console.log('Total Users:', stats.data.totalUsers);
console.log('Enabled 2FA:', stats.data.enabled2FA);
```

## Troubleshooting

### Common Issues

1. **Invalid Token Error**
   - Check if authenticator app is synced
   - Verify time settings on device
   - Try backup code if available

2. **Rate Limited**
   - Wait 15 minutes before retrying
   - Check if multiple devices are making requests
   - Contact support if persistent

3. **Backup Code Not Working**
   - Ensure code is entered correctly
   - Check if code was already used
   - Generate new backup codes if needed

4. **SMS/Email Not Received**
   - Check spam folder
   - Verify phone number/email is correct
   - Wait a few minutes before requesting new code

### Support Commands

```bash
# Check service health
curl http://localhost:3000/api/2fa/health

# View logs
docker logs auth-service

# Check Redis connection
redis-cli ping

# Monitor rate limiting
redis-cli monitor
```

## Security Considerations

1. **Secret Management**
   - Never log or expose secrets
   - Use environment variables for sensitive config
   - Rotate secrets regularly

2. **Rate Limiting**
   - Monitor for abuse patterns
   - Adjust limits based on usage
   - Implement progressive delays

3. **Data Privacy**
   - Minimize data collection
   - Implement data retention policies
   - Provide data export/deletion options

4. **Compliance**
   - Follow GDPR requirements
   - Implement audit logging
   - Regular security assessments

## Future Enhancements

- Hardware security keys (WebAuthn/FIDO2)
- Biometric authentication
- Risk-based authentication
- Multi-device support
- Advanced analytics dashboard
- Integration with enterprise SSO