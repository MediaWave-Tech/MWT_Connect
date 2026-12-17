import mongoose from 'mongoose';

const paymentEntrySchema = new mongoose.Schema(
  {
    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    paidAt: {
      type: Date,
      default: Date.now,
    },
    paymentMethod: {
      type: String,
      trim: true,
      default: 'Bank Transfer',
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
  },
  { _id: true }
);

const costAdjustmentSchema = new mongoose.Schema(
  {
    previousCost: { type: Number, required: true, min: 0 },
    newCost: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    adjustedAt: { type: Date, default: Date.now },
    adjustedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
  },
  { _id: true }
);

const projectSchema = new mongoose.Schema(
  {
    projectCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      required: [true, 'Client reference is required'],
    },
    projectTitle: {
      type: String,
      required: [true, 'Project title is required'],
      trim: true,
      minlength: 2,
      maxlength: 150,
    },
    projectDescription: {
      type: String,
      required: [true, 'Project description is required'],
      trim: true,
      maxlength: 2000,
    },
    startDate: {
      type: Date,
      required: [true, 'Project start date is required'],
    },
    expectedCompletionDate: {
      type: Date,
      required: [true, 'Expected completion date is required'],
    },
    actualCompletionDate: {
      type: Date,
      default: null,
    },
    durationDays: {
      type: Number,
      required: true,
      min: 1,
    },
    projectCost: {
      type: Number,
      required: [true, 'Project cost is required'],
      min: 0,
    },
    amountPaid: {
      type: Number,
      default: 0,
      min: 0,
    },
    pendingAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['Planning', 'In Progress', 'On Hold', 'Completed', 'Cancelled'],
      default: 'Planning',
    },
    internalNotes: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    paymentHistory: {
      type: [paymentEntrySchema],
      default: [],
    },
    costAdjustments: {
      type: [costAdjustmentSchema],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'projects',
  }
);

projectSchema.index({ client: 1, status: 1 });
projectSchema.index({ status: 1, expectedCompletionDate: 1 });
projectSchema.index({ projectCost: 1 });
projectSchema.index({ startDate: 1 });

export const Project = mongoose.model('Project', projectSchema);
