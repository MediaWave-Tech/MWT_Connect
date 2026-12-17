import mongoose from 'mongoose';

const activityLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      enum: [
        'ADMIN_LOGIN',
        'ADMIN_LOGOUT',
        'PASSWORD_CHANGED',
        'INTERN_CREATED',
        'INTERN_UPDATED',
        'INTERN_FEE_PAYMENT_RECORDED',
        'INTERN_FEES_ADJUSTED',
        'INTERN_DELETED',
        'CLIENT_CREATED',
        'CLIENT_UPDATED',
        'CLIENT_DELETED',
        'PROJECT_CREATED',
        'PROJECT_UPDATED',
        'PROJECT_STATUS_CHANGED',
        'PAYMENT_RECORDED',
        'PROJECT_COST_ADJUSTED',
        'PROJECT_DELETED',
        'DOMAIN_CREATED',
        'DOMAIN_UPDATED',
        'DOMAIN_DELETED',
      ],
    },
    entityType: {
      type: String,
      required: true,
      enum: ['Admin', 'Intern', 'Client', 'Project', 'InternshipDomain'],
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    entityLabel: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'activity_logs',
  }
);

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ entityType: 1, entityId: 1 });
activityLogSchema.index({ action: 1 });

export const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
