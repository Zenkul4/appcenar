import mongoose from 'mongoose';

export const ROLES = Object.freeze({
  ADMIN: 'Admin',
  CLIENT: 'Client',
  DELIVERY: 'Delivery',
  COMMERCE: 'Commerce',
});

const roleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, enum: Object.values(ROLES) },
    description: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Role = mongoose.model('Role', roleSchema);
