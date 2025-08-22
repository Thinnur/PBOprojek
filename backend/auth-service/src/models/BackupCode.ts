import mongoose, { Document, Schema } from 'mongoose';

export interface IBackupCode extends Document {
  userId: mongoose.Types.ObjectId;
  code: string;
  used: boolean;
  usedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const backupCodeSchema = new Schema<IBackupCode>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  code: {
    type: String,
    required: true
  },
  used: {
    type: Boolean,
    default: false,
    index: true
  },
  usedAt: {
    type: Date
  }
}, {
  timestamps: true,
  collection: 'backup_codes'
});

// Indexes
backupCodeSchema.index({ userId: 1, used: 1 });
backupCodeSchema.index({ code: 1 }, { unique: true });
backupCodeSchema.index({ createdAt: -1 });

// Pre-save middleware to ensure code uniqueness
backupCodeSchema.pre('save', async function(next) {
  if (this.isModified('code')) {
    const existingCode = await this.constructor.findOne({ code: this.code });
    if (existingCode && existingCode._id.toString() !== this._id.toString()) {
      return next(new Error('Backup code already exists'));
    }
  }
  next();
});

// Static methods
backupCodeSchema.statics.findByUserId = function(userId: string) {
  return this.find({ userId });
};

backupCodeSchema.statics.findUnusedByUserId = function(userId: string) {
  return this.find({ userId, used: false });
};

backupCodeSchema.statics.findByCode = function(code: string) {
  return this.findOne({ code });
};

backupCodeSchema.statics.markAsUsed = function(codeId: string) {
  return this.findByIdAndUpdate(codeId, {
    used: true,
    usedAt: new Date()
  });
};

backupCodeSchema.statics.deleteByUserId = function(userId: string) {
  return this.deleteMany({ userId });
};

backupCodeSchema.statics.getStats = function() {
  return this.aggregate([
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        used: { $sum: { $cond: ['$used', 1, 0] } },
        unused: { $sum: { $cond: ['$used', 0, 1] } }
      }
    }
  ]);
};

// Instance methods
backupCodeSchema.methods.use = function() {
  this.used = true;
  this.usedAt = new Date();
  return this.save();
};

backupCodeSchema.methods.isValid = function() {
  return !this.used;
};

// Virtual for masked code display
backupCodeSchema.virtual('maskedCode').get(function() {
  if (!this.code) return '';
  return this.code.substring(0, 4) + '****' + this.code.substring(this.code.length - 4);
});

export const BackupCode = mongoose.model<IBackupCode>('BackupCode', backupCodeSchema);
export default BackupCode;