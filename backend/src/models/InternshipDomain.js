import mongoose from 'mongoose';

const internshipDomainSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Domain name is required'],
      trim: true,
      maxlength: 100,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'internship_domains',
  }
);

internshipDomainSchema.index({ name: 1 }, { unique: true });
internshipDomainSchema.index({ isActive: 1 });

export const InternshipDomain = mongoose.model('InternshipDomain', internshipDomainSchema);
