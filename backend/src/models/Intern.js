import mongoose from 'mongoose';
import { diffDaysIST, startOfDayIST } from '../utils/dateIST.js';

export function computeInternStatus(startDate, endDate, referenceDate = new Date()) {
  const today = startOfDayIST(referenceDate);
  const start = startOfDayIST(startDate);
  const end = startOfDayIST(endDate);

  if (today.getTime() < start.getTime()) {
    return 'Upcoming';
  }
  if (today.getTime() > end.getTime()) {
    return 'Completed';
  }
  const daysRemaining = diffDaysIST(today, end);
  if (daysRemaining <= 7) {
    return 'Expiring Soon';
  }
  return 'Active';
}

export function computeFeeStatus(totalFees = 0, feesPaid = 0) {
  const total = Number(totalFees || 0);
  const paid = Number(feesPaid || 0);
  if (total <= 0) {
    return paid > 0 ? 'Paid' : 'No Fee';
  }
  if (paid <= 0) {
    return 'Unpaid';
  }
  if (paid >= total) {
    return 'Paid';
  }
  return 'Partial';
}

const feePaymentEntrySchema = new mongoose.Schema(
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
      maxlength: 60,
      default: 'UPI',
    },
    note: {
      type: String,
      trim: true,
      maxlength: 500,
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

const feeAdjustmentSchema = new mongoose.Schema(
  {
    previousFees: { type: Number, required: true, min: 0 },
    newFees: { type: Number, required: true, min: 0 },
    reason: { type: String, trim: true, maxlength: 500, default: 'Fee structure updated' },
    adjustedAt: { type: Date, default: Date.now },
    adjustedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
  },
  { _id: true }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['Upcoming', 'Active', 'Expiring Soon', 'Completed'],
      required: true,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

const internSchema = new mongoose.Schema(
  {
    internCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    studentName: {
      type: String,
      required: [true, 'Student name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    mobileNumber: {
      type: String,
      required: [true, 'Mobile number is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      lowercase: true,
      trim: true,
    },
    collegeName: {
      type: String,
      required: [true, 'College name is required'],
      trim: true,
      maxlength: 160,
    },
    academicYear: {
      type: String,
      required: [true, 'Academic year is required'],
      trim: true,
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
    },
    domain: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InternshipDomain',
      required: [true, 'Internship domain is required'],
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
    },
    durationDays: {
      type: Number,
      required: true,
      min: 1,
    },
    registrationDate: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['Upcoming', 'Active', 'Expiring Soon', 'Completed'],
      required: true,
    },
    certificateStatus: {
      type: String,
      enum: ['Not Issued', 'In Progress', 'Issued'],
      default: 'Not Issued',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    totalFees: {
      type: Number,
      default: 0,
      min: 0,
    },
    feesPaid: {
      type: Number,
      default: 0,
      min: 0,
    },
    pendingFees: {
      type: Number,
      default: 0,
      min: 0,
    },
    feePayments: {
      type: [feePaymentEntrySchema],
      default: [],
    },
    feeAdjustments: {
      type: [feeAdjustmentSchema],
      default: [],
    },
    statusHistory: {
      type: [statusHistorySchema],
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
    collection: 'interns',
  }
);

internSchema.index({ studentName: 1, mobileNumber: 1, email: 1 });
internSchema.index({ status: 1, endDate: 1 });
internSchema.index({ domain: 1 });
internSchema.index({ collegeName: 1 });
internSchema.index({ department: 1 });
internSchema.index({ city: 1 });
internSchema.index({ registrationDate: -1 });
internSchema.index({ totalFees: 1, pendingFees: 1 });

export const Intern = mongoose.model('Intern', internSchema);
