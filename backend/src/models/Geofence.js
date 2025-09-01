import mongoose from 'mongoose';

const geofenceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, default: '' }, // optional label e.g. "Office", "Home"
    targetLat: { type: Number, required: true },
    targetLong: { type: Number, required: true },
    radius: { type: Number, required: true }, // meters
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },

    // ✅ NEW FIELD
    hasVisited: { type: Boolean, default: false }
  },
  { timestamps: true }
);

// compound index for common filters
geofenceSchema.index({ userId: 1, status: 1 });
geofenceSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.model('Geofence', geofenceSchema);
