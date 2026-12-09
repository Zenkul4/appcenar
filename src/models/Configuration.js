import mongoose from 'mongoose';

export const CONFIG_KEYS = Object.freeze({ ITBIS: 'ITBIS' });

// Colección extensible de configuraciones del sistema (hoy: ITBIS).
const configurationSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, uppercase: true, trim: true },
    value: { type: String, required: true },
    type: { type: String, enum: ['number', 'string', 'boolean'], default: 'string' },
    min: { type: Number, default: null },
    max: { type: Number, default: null },
    description: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Configuration = mongoose.model('Configuration', configurationSchema);
