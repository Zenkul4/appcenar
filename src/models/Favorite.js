import mongoose from 'mongoose';

// Solo los comercios pueden ser favoritos.
const favoriteSchema = new mongoose.Schema(
  {
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    commerce: { type: mongoose.Schema.Types.ObjectId, ref: 'Commerce', required: true, index: true },
  },
  { timestamps: true }
);

// Evita duplicar el mismo favorito para un cliente
favoriteSchema.index({ client: 1, commerce: 1 }, { unique: true });

export const Favorite = mongoose.model('Favorite', favoriteSchema);
