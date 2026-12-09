import mongoose from 'mongoose';

const commerceTypeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    icon: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const CommerceType = mongoose.model('CommerceType', commerceTypeSchema);
