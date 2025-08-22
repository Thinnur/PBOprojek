import mongoose, { Document, Schema } from 'mongoose';

export interface ITwoFactorAuth extends Document {
  userId: mongoose.Types.ObjectId;
  method: 'totp' | 'sms' | 'email';
  secret: string;
  enabled: boolean;
  backupCodes: string[];
  verifiedAt?: Date;
  disabledAt?: Date;
  lastUsed?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const twoFactorAuthSchema = new Schema<ITwoFactorAuth>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
    index: true
  },
  method: {
    type: String,
    enum: ['totp', 'sms', 'email'],
    required: true,
    default: 'totp'
  },
  secret: {
    type: String,
    required: true
  },
  enabled: {
    type: Boolean,
    default: false,
    index: true
  },
  backupCodes: [{
    type: String
  }],
  verifiedAt: {
    type: Date
  },
  disabledAt: {
    type: Date
  },
  lastUsed: {
    type: Date
  }
}, {
  timestamps: true,
  collection: 'two_factor_auth'
});

// Indexes
twoFactorAuthSchema.index({ userId: 1, enabled: 1 });
twoFactorAuthSchema.index({ method: 1, enabled: 1 });
twoFactorAuthSchema.index({ createdAt: -1 });

// Virtual for checking if 2FA is active
twoFactorAuthSchema.virtual('isActive').get(function() {
  return this.enabled && !this.disabledAt;
});

// Pre-save middleware
twoFactorAuthSchema.pre('save', function(next) {
  if (this.isModified('enabled') && this.enabled) {
    this.verifiedAt = new Date();
  }
  if (this.isModified('enabled') && !this.enabled) {
    this.disabledAt = new Date();
  }
  next();
});

// Static methods
twoFactorAuthSchema.statics.findByUserId = function(userId: string) {
  return this.findOne({ userId });
};

twoFactorAuthSchema.statics.findEnabledByUserId = function(userId: string) {
  return this.findOne({ userId, enabled: true });
};

twoFactorAuthSchema.statics.getStats = function() {
  return this.aggregate([
    {
      $group: {
        _id: '$method',
        count: { $sum: 1 },
        enabledCount: {
          $sum: { $cond: ['$enabled', 1, 0] }
        }
      }
    }
  ]);
};

// Instance methods
twoFactorAuthSchema.methods.enable = function() {
  this.enabled = true;
  this.verifiedAt = new Date();
  this.disabledAt = undefined;
  return this.save();
};

twoFactorAuthSchema.methods.disable = function() {
  this.enabled = false;
  this.disabledAt = new Date();
  return this.save();
};

twoFactorAuthSchema.methods.updateLastUsed = function() {
  this.lastUsed = new Date();
  return this.save();
};

twoFactorAuthSchema.methods.regenerateBackupCodes = async function(newBackupCodes: string[]) {
  this.backupCodes = newBackupCodes;
  return this.save();
};

export const TwoFactorAuth = mongoose.model<ITwoFactorAuth>('TwoFactorAuth', twoFactorAuthSchema);
export default TwoFactorAuth;