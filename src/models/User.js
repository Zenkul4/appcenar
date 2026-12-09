import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    firstName: { type: String, trim: true, default: '' },
    lastName: { type: String, trim: true, default: '' },
    userName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    password: { type: String, required: true },
    phone: { type: String, trim: true, default: '' },
    idCard: { type: String, trim: true, default: '' }, // Cédula (administradores)
    profileImage: { type: String, default: '' },
    role: { type: mongoose.Schema.Types.ObjectId, ref: 'Role', required: true, index: true },
    isActive: { type: Boolean, default: false, index: true },
    isDefaultAdmin: { type: Boolean, default: false },
    // Solo aplica a Delivery: true = libre para asignación, false = ocupado con un pedido InProgress
    isAvailable: { type: Boolean, default: true },
    activationToken: { type: String, default: null, index: true },
    activationTokenExpires: { type: Date, default: null },
    resetToken: { type: String, default: null, index: true },
    resetTokenExpires: { type: Date, default: null },
  },
  { timestamps: true }
);

// userName único sin distinguir mayúsculas
userSchema.index({ userName: 1 }, { unique: true, collation: { locale: 'en', strength: 2 }, name: 'userName_ci' });

export const User = mongoose.model('User', userSchema);
