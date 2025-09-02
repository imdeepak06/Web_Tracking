import { Router } from "express";
import Geofence from "../models/Geofence.js";
import { authRequired, roleRequired } from "../middleware/auth.js";
const router = Router();
router.get(
  "/:userId",
  authRequired,
  roleRequired("admin"),
  async (req, res) => {
    const { userId } = req.params;
    const gf = await Geofence.findOne({ userId });
    res.json(gf);
  }
);
router.post(
  "/:userId",
  authRequired,
  roleRequired("admin"),
  async (req, res) => {
    const { userId } = req.params;
    const {
      targetLat,
      targetLong,
      radius,
      status = "active",
      hasVisited = false,
      name = "",
    } = req.body;

    // Yahan update ki jagah naya document banayenge
    const gf = new Geofence({
      userId,
      targetLat,
      targetLong,
      radius,
      status,
      hasVisited,
      name,
    });

    await gf.save();

    req.io.to("admins").emit("geofence_update", { userId, geofence: gf });
    res.json(gf);
  }
);

// ✅ Delete geofence by _id (not userId)
router.delete(
  "/:geofenceId",
  authRequired,
  roleRequired("admin"),
  async (req, res) => {
    try {
      const { geofenceId } = req.params;

      const gf = await Geofence.findByIdAndDelete(geofenceId);

      if (!gf) {
        return res.status(404).json({ error: "Geofence not found" });
      }

      // 🔹 Notify admins about deletion
      req.io.to("admins").emit("geofence_update", { userId: gf.userId, geofence: null });

      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server error" });
    }
  }
);


// routes/geofence.js
router.get("/", authRequired, roleRequired("admin"), async (req, res) => {
  const gf = await Geofence.find().populate("userId", "name email");
  const result = gf.map((g) => ({
    _id: g._id,
    targetLat: g.targetLat,
    targetLong: g.targetLong,
    radius: g.radius,
    user: g.userId,
    hasVisited: g.hasVisited,
  }));
  res.json(result);
});
export default router;
