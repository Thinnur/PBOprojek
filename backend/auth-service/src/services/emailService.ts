import nodemailer from 'nodemailer';
import handlebars from 'handlebars';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { logger, emailLogger } from '@/utils/logger';
import { emailConfig } from '@/config';

interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

interface EmailData {
  to: string;
  subject: string;
  html: string;
  text: string;
  from?: string;
}

class EmailService {
  private transporter: nodemailer.Transporter;
  private templates: Map<string, handlebars.TemplateDelegate> = new Map();

  constructor() {
    this.transporter = nodemailer.createTransporter({
      host: emailConfig.host,
      port: emailConfig.port,
      secure: emailConfig.secure,
      auth: {
        user: emailConfig.user,
        pass: emailConfig.password,
      },
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
      rateLimit: 14, // Max 14 emails per second
    });

    this.initializeTemplates();
  }

  /**
   * Initialize email templates
   */
  private async initializeTemplates(): Promise<void> {
    try {
      const templatesPath = join(__dirname, '../templates/emails');
      
      // Load and compile templates
      const templateNames = [
        'welcome',
        'email-verification',
        'password-reset',
        'password-changed',
        'email-verified',
        'two-factor-setup',
        'security-alert',
        'account-locked',
        'account-unlocked',
      ];

      for (const templateName of templateNames) {
        try {
          const htmlTemplate = await readFile(
            join(templatesPath, `${templateName}.html.hbs`),
            'utf-8'
          );
          const textTemplate = await readFile(
            join(templatesPath, `${templateName}.text.hbs`),
            'utf-8'
          );

          this.templates.set(`${templateName}-html`, handlebars.compile(htmlTemplate));
          this.templates.set(`${templateName}-text`, handlebars.compile(textTemplate));
        } catch (error) {
          logger.warn(`Template ${templateName} not found, using default template`);
          // Use default template
          this.templates.set(`${templateName}-html`, handlebars.compile(this.getDefaultHTMLTemplate()));
          this.templates.set(`${templateName}-text`, handlebars.compile(this.getDefaultTextTemplate()));
        }
      }

      logger.info('Email templates initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize email templates:', error);
      // Use default templates
      this.setupDefaultTemplates();
    }
  }

  /**
   * Setup default templates
   */
  private setupDefaultTemplates(): void {
    const templateNames = [
      'welcome',
      'email-verification',
      'password-reset',
      'password-changed',
      'email-verified',
      'two-factor-setup',
      'security-alert',
      'account-locked',
      'account-unlocked',
    ];

    for (const templateName of templateNames) {
      this.templates.set(`${templateName}-html`, handlebars.compile(this.getDefaultHTMLTemplate()));
      this.templates.set(`${templateName}-text`, handlebars.compile(this.getDefaultTextTemplate()));
    }
  }

  /**
   * Get default HTML template
   */
  private getDefaultHTMLTemplate(): string {
    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{subject}}</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #f8f9fa; padding: 20px; text-align: center; border-radius: 5px; }
        .content { padding: 20px; }
        .footer { background: #f8f9fa; padding: 20px; text-align: center; border-radius: 5px; margin-top: 20px; }
        .button { display: inline-block; padding: 12px 24px; background: #007bff; color: white; text-decoration: none; border-radius: 5px; }
        .button:hover { background: #0056b3; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>TaskFlow Pro</h1>
        </div>
        <div class="content">
            <h2>{{subject}}</h2>
            <p>Hello {{name}},</p>
            <p>{{message}}</p>
            {{#if actionUrl}}
            <p style="text-align: center;">
                <a href="{{actionUrl}}" class="button">{{actionText}}</a>
            </p>
            {{/if}}
            <p>{{additionalInfo}}</p>
        </div>
        <div class="footer">
            <p>&copy; 2024 TaskFlow Pro. All rights reserved.</p>
            <p>If you didn't request this email, please ignore it.</p>
        </div>
    </div>
</body>
</html>
    `;
  }

  /**
   * Get default text template
   */
  private getDefaultTextTemplate(): string {
    return `
TaskFlow Pro

{{subject}}

Hello {{name}},

{{message}}

{{#if actionUrl}}
{{actionText}}: {{actionUrl}}
{{/if}}

{{additionalInfo}}

---
© 2024 TaskFlow Pro. All rights reserved.
If you didn't request this email, please ignore it.
    `;
  }

  /**
   * Send email
   */
  async sendEmail(emailData: EmailData): Promise<void> {
    try {
      emailLogger.info('Sending email', { 
        to: emailData.to, 
        subject: emailData.subject 
      });

      const mailOptions = {
        from: emailData.from || emailConfig.from,
        to: emailData.to,
        subject: emailData.subject,
        html: emailData.html,
        text: emailData.text,
      };

      const result = await this.transporter.sendMail(mailOptions);
      
      emailLogger.info('Email sent successfully', { 
        messageId: result.messageId,
        to: emailData.to 
      });
    } catch (error) {
      emailLogger.error('Failed to send email', { 
        to: emailData.to, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
      throw error;
    }
  }

  /**
   * Send welcome email
   */
  async sendWelcomeEmail(email: string, name: string): Promise<void> {
    const templateData = {
      name,
      subject: 'Welcome to TaskFlow Pro!',
      message: 'Thank you for joining TaskFlow Pro! We\'re excited to have you on board.',
      actionText: 'Get Started',
      actionUrl: `${emailConfig.baseUrl}/dashboard`,
      additionalInfo: 'You can now start creating tasks, managing projects, and collaborating with your team.',
    };

    const htmlTemplate = this.templates.get('welcome-html');
    const textTemplate = this.templates.get('welcome-text');

    if (!htmlTemplate || !textTemplate) {
      throw new Error('Welcome email template not found');
    }

    const emailData: EmailData = {
      to: email,
      subject: templateData.subject,
      html: htmlTemplate(templateData),
      text: textTemplate(templateData),
    };

    await this.sendEmail(emailData);
  }

  /**
   * Send email verification email
   */
  async sendEmailVerificationEmail(email: string, token: string): Promise<void> {
    const verificationUrl = `${emailConfig.baseUrl}/verify-email?token=${token}`;
    
    const templateData = {
      name: email.split('@')[0], // Use email prefix as name
      subject: 'Verify Your Email Address',
      message: 'Please verify your email address to complete your registration.',
      actionText: 'Verify Email',
      actionUrl: verificationUrl,
      additionalInfo: 'This link will expire in 24 hours. If you didn\'t create an account, you can safely ignore this email.',
    };

    const htmlTemplate = this.templates.get('email-verification-html');
    const textTemplate = this.templates.get('email-verification-text');

    if (!htmlTemplate || !textTemplate) {
      throw new Error('Email verification template not found');
    }

    const emailData: EmailData = {
      to: email,
      subject: templateData.subject,
      html: htmlTemplate(templateData),
      text: textTemplate(templateData),
    };

    await this.sendEmail(emailData);
  }

  /**
   * Send password reset email
   */
  async sendPasswordResetEmail(email: string, token: string, name: string): Promise<void> {
    const resetUrl = `${emailConfig.baseUrl}/reset-password?token=${token}`;
    
    const templateData = {
      name,
      subject: 'Reset Your Password',
      message: 'We received a request to reset your password. Click the button below to create a new password.',
      actionText: 'Reset Password',
      actionUrl: resetUrl,
      additionalInfo: 'This link will expire in 1 hour. If you didn\'t request a password reset, you can safely ignore this email.',
    };

    const htmlTemplate = this.templates.get('password-reset-html');
    const textTemplate = this.templates.get('password-reset-text');

    if (!htmlTemplate || !textTemplate) {
      throw new Error('Password reset template not found');
    }

    const emailData: EmailData = {
      to: email,
      subject: templateData.subject,
      html: htmlTemplate(templateData),
      text: textTemplate(templateData),
    };

    await this.sendEmail(emailData);
  }

  /**
   * Send password changed notification
   */
  async sendPasswordChangedEmail(email: string, name: string): Promise<void> {
    const templateData = {
      name,
      subject: 'Your Password Has Been Changed',
      message: 'Your password has been successfully changed.',
      actionText: 'Login to Your Account',
      actionUrl: `${emailConfig.baseUrl}/login`,
      additionalInfo: 'If you didn\'t change your password, please contact our support team immediately.',
    };

    const htmlTemplate = this.templates.get('password-changed-html');
    const textTemplate = this.templates.get('password-changed-text');

    if (!htmlTemplate || !textTemplate) {
      throw new Error('Password changed template not found');
    }

    const emailData: EmailData = {
      to: email,
      subject: templateData.subject,
      html: htmlTemplate(templateData),
      text: textTemplate(templateData),
    };

    await this.sendEmail(emailData);
  }

  /**
   * Send email verified notification
   */
  async sendEmailVerifiedEmail(email: string, name: string): Promise<void> {
    const templateData = {
      name,
      subject: 'Email Address Verified',
      message: 'Your email address has been successfully verified!',
      actionText: 'Go to Dashboard',
      actionUrl: `${emailConfig.baseUrl}/dashboard`,
      additionalInfo: 'You can now access all features of TaskFlow Pro.',
    };

    const htmlTemplate = this.templates.get('email-verified-html');
    const textTemplate = this.templates.get('email-verified-text');

    if (!htmlTemplate || !textTemplate) {
      throw new Error('Email verified template not found');
    }

    const emailData: EmailData = {
      to: email,
      subject: templateData.subject,
      html: htmlTemplate(templateData),
      text: textTemplate(templateData),
    };

    await this.sendEmail(emailData);
  }

  /**
   * Send two-factor setup email
   */
  async sendTwoFactorSetupEmail(email: string, name: string, secret: string, qrCode: string): Promise<void> {
    const templateData = {
      name,
      subject: 'Two-Factor Authentication Setup',
      message: 'Two-factor authentication has been enabled for your account.',
      actionText: 'Complete Setup',
      actionUrl: `${emailConfig.baseUrl}/2fa/setup`,
      additionalInfo: `Your secret key: ${secret}. Please save this securely. You can also scan the QR code in your authenticator app.`,
      secret,
      qrCode,
    };

    const htmlTemplate = this.templates.get('two-factor-setup-html');
    const textTemplate = this.templates.get('two-factor-setup-text');

    if (!htmlTemplate || !textTemplate) {
      throw new Error('Two-factor setup template not found');
    }

    const emailData: EmailData = {
      to: email,
      subject: templateData.subject,
      html: htmlTemplate(templateData),
      text: textTemplate(templateData),
    };

    await this.sendEmail(emailData);
  }

  /**
   * Send security alert email
   */
  async sendSecurityAlertEmail(email: string, name: string, alertType: string, details: any): Promise<void> {
    const templateData = {
      name,
      subject: 'Security Alert - TaskFlow Pro',
      message: `We detected ${alertType} on your account.`,
      actionText: 'Review Account Activity',
      actionUrl: `${emailConfig.baseUrl}/security`,
      additionalInfo: `Details: ${JSON.stringify(details)}. If this wasn't you, please change your password immediately.`,
    };

    const htmlTemplate = this.templates.get('security-alert-html');
    const textTemplate = this.templates.get('security-alert-text');

    if (!htmlTemplate || !textTemplate) {
      throw new Error('Security alert template not found');
    }

    const emailData: EmailData = {
      to: email,
      subject: templateData.subject,
      html: htmlTemplate(templateData),
      text: textTemplate(templateData),
    };

    await this.sendEmail(emailData);
  }

  /**
   * Send account locked email
   */
  async sendAccountLockedEmail(email: string, name: string, reason: string): Promise<void> {
    const templateData = {
      name,
      subject: 'Account Temporarily Locked',
      message: 'Your account has been temporarily locked due to multiple failed login attempts.',
      actionText: 'Unlock Account',
      actionUrl: `${emailConfig.baseUrl}/unlock-account`,
      additionalInfo: `Reason: ${reason}. Your account will be automatically unlocked in 15 minutes, or you can unlock it now by clicking the button above.`,
    };

    const htmlTemplate = this.templates.get('account-locked-html');
    const textTemplate = this.templates.get('account-locked-text');

    if (!htmlTemplate || !textTemplate) {
      throw new Error('Account locked template not found');
    }

    const emailData: EmailData = {
      to: email,
      subject: templateData.subject,
      html: htmlTemplate(templateData),
      text: textTemplate(templateData),
    };

    await this.sendEmail(emailData);
  }

  /**
   * Send account unlocked email
   */
  async sendAccountUnlockedEmail(email: string, name: string): Promise<void> {
    const templateData = {
      name,
      subject: 'Account Unlocked',
      message: 'Your account has been unlocked and you can now log in normally.',
      actionText: 'Login to Your Account',
      actionUrl: `${emailConfig.baseUrl}/login`,
      additionalInfo: 'For your security, we recommend changing your password if you didn\'t unlock your account.',
    };

    const htmlTemplate = this.templates.get('account-unlocked-html');
    const textTemplate = this.templates.get('account-unlocked-text');

    if (!htmlTemplate || !textTemplate) {
      throw new Error('Account unlocked template not found');
    }

    const emailData: EmailData = {
      to: email,
      subject: templateData.subject,
      html: htmlTemplate(templateData),
      text: textTemplate(templateData),
    };

    await this.sendEmail(emailData);
  }

  /**
   * Send custom email
   */
  async sendCustomEmail(to: string, subject: string, message: string, name?: string): Promise<void> {
    const templateData = {
      name: name || to.split('@')[0],
      subject,
      message,
      actionText: '',
      actionUrl: '',
      additionalInfo: '',
    };

    const htmlTemplate = this.templates.get('welcome-html'); // Use welcome template as default
    const textTemplate = this.templates.get('welcome-text');

    if (!htmlTemplate || !textTemplate) {
      throw new Error('Default email template not found');
    }

    const emailData: EmailData = {
      to,
      subject,
      html: htmlTemplate(templateData),
      text: textTemplate(templateData),
    };

    await this.sendEmail(emailData);
  }

  /**
   * Verify email configuration
   */
  async verifyConnection(): Promise<boolean> {
    try {
      await this.transporter.verify();
      logger.info('Email service connection verified successfully');
      return true;
    } catch (error) {
      logger.error('Email service connection verification failed:', error);
      return false;
    }
  }

  /**
   * Get email service status
   */
  async getStatus(): Promise<{
    connected: boolean;
    host: string;
    port: number;
    secure: boolean;
    user: string;
  }> {
    const connected = await this.verifyConnection();
    
    return {
      connected,
      host: emailConfig.host,
      port: emailConfig.port,
      secure: emailConfig.secure,
      user: emailConfig.user,
    };
  }
}

export const emailService = new EmailService();
export default emailService;