import mongoose from 'mongoose';

const addressSchema = new mongoose.Schema(
  {
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    label: { type: String, required: true, trim: true }, // "nombre" de la dirección (Casa, Trabajo...)
    street: { type: String, required: true, trim: true },
    sector: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    reference: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

export const Address = mongoose.model('Address', addressSchema);
