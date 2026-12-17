import mongoose from 'mongoose';

const clientSchema = new mongoose.Schema(
  {
    clientCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    clientName: {
      type: String,
      required: [true, 'Client name is required'],
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    contactNumber: {
      type: String,
      required: [true, 'Contact number is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      lowercase: true,
      trim: true,
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
      maxlength: 400,
    },
    registrationDate: {
      type: Date,
      default: Date.now,
    },
    internalNotes: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'clients',
  }
);

clientSchema.index({ clientName: 1 });
clientSchema.index({ contactNumber: 1 });
clientSchema.index({ email: 1 });
clientSchema.index({ registrationDate: -1 });

export const Client = mongoose.model('Client', clientSchema);
