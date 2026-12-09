import mongoose from 'mongoose';

// Datos específicos del comercio. El estado activo/inactivo vive en el User relacionado.
const commerceSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    logo: { type: String, default: '' },
    openingTime: { type: String, required: true }, // HH:mm
    closingTime: { type: String, required: true }, // HH:mm
    commerceType: { type: mongoose.Schema.Types.ObjectId, ref: 'CommerceType', required: true, index: true },
  },
  { timestamps: true }
);

export const Commerce = mongoose.model('Commerce', commerceSchema);
