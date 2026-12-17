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

export const Intern = mongoose.model('Intern', internSchema);
