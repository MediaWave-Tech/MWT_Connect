import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    eventKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ['intern', 'project'],
      required: true,
    },
    type: {
      type: String,
      enum: [
        'INTERN_STARTING_SOON',
        'INTERN_EXPIRING_SOON',
        'INTERN_COMPLETION_TODAY',
        'INTERN_OVERDUE',
        'PROJECT_DEADLINE_UPCOMING',
        'PROJECT_DEADLINE_TODAY',
        'PROJECT_OVERDUE',
        'PROJECT_COMPLETED',
      ],
      required: true,
    },
    severity: {
      type: String,
      enum: ['info', 'warning', 'critical', 'success'],
      default: 'info',
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    entityType: {
      type: String,
      enum: ['Intern', 'Project'],
      required: true,
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    triggerDateIST: {
      type: String,
      required: true,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'notifications',
  }
);

notificationSchema.index({ isRead: 1, createdAt: -1 });
notificationSchema.index({ category: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
