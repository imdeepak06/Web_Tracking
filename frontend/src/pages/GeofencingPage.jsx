import React, { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { io } from "socket.io-client";
import { AiTwotoneDelete } from "react-icons/ai";
import { PiCheckCircleDuotone } from "react-icons/pi";
import { CiCircleRemove } from "react-icons/ci";

import {
  MapContainer,
  TileLayer,
  Marker,
  Circle,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// ✅ Custom marker
const markerIcon = new L.Icon({
  iconUrl: "https://cdn-icons-png.flaticon.com/512/684/684908.png",
  iconSize: [30, 30],
});

// ✅ Component for map click → setLatLong
function LocationPicker({ setLatLong }) {
  useMapEvents({
    click(e) {
      setLatLong(e.latlng);
    },
  });
  return null;
}

export default function GeofencingPage() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);

  const [lat, setLat] = useState("");
  const [long, setLong] = useState("");
  const [radius, setRadius] = useState(100);
  const [geofences, setGeofences] = useState([]);

  const [activeUsers, setActiveUsers] = useState([]);

  // ✅ fetch all users + geofences on mount
  useEffect(() => {
    api.get("/users").then((res) => setUsers(res.data));
    fetchGeofences();
  }, []);

  useEffect(() => {
    const socket = io(
      import.meta.env.VITE_SERVER_URL || "http://localhost:4000",
      {
        transports: ["websocket"],
      }
    );
    socket.emit("register_admin");

    socket.on("geofence_tick", (payload) => {
      // ✅ Update geofences state
      setGeofences((prev) =>
        prev.map((g) =>
          g._id === payload.geofenceId ? { ...g, hasVisited: true } : g
        )
      );

      // ✅ Update activeUsers state also
      setActiveUsers((prev) =>
        prev.map((u) => ({
          ...u,
          fences: u.fences.map((f) =>
            f._id === payload.geofenceId ? { ...f, hasVisited: true } : f
          ),
        }))
      );
    });

    return () => socket.disconnect();
  }, []);

  const fetchGeofences = async () => {
    try {
      const res = await api.get("/geofences");
      setGeofences(res.data);

      // group geofences by user
      const grouped = res.data.reduce((acc, g) => {
        if (!acc[g.user._id]) acc[g.user._id] = { user: g.user, fences: [] };
        acc[g.user._id].fences.push(g);
        return acc;
      }, {});
      setActiveUsers(Object.values(grouped));
    } catch (err) {
      console.error("Error fetching geofences:", err);
    }
  };

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearch(val);

    if (val.trim().length > 1) {
      setFilteredUsers(
        users.filter(
          (u) =>
            u.name.toLowerCase().includes(val.toLowerCase()) ||
            u.email.toLowerCase().includes(val.toLowerCase())
        )
      );
    } else {
      setFilteredUsers([]);
    }
  };

  const handleSelectUser = (u) => {
    setSelectedUser(u);
    setSearch(`${u.name} (${u.email})`);
    setFilteredUsers([]);
  };

  const setLatLong = (latlng) => {
    setLat(Number(latlng.lat.toFixed(6)));
    setLong(Number(latlng.lng.toFixed(6)));
  };

  const handleSave = async () => {
    if (!selectedUser) return alert("Select a user first!");
    if (lat === "" || long === "") return alert("Pick latitude & longitude");

    try {
      await api.post(`/geofences/${selectedUser._id}`, {
        targetLat: Number(lat),
        targetLong: Number(long),
        radius: Number(radius),
        status: "active",
      });

      alert("Geofence saved!");
      setLat("");
      setLong("");
      setRadius(100);
      fetchGeofences();
    } catch (err) {
      console.error("Error saving geofence:", err);
      alert("Failed to save geofence");
    }
  };
  // ✅ Correct: delete geofence by its _id
const handleDelete = async (geofenceId) => {
  if (!window.confirm("Are you sure you want to delete this geofence?"))
    return;

  try {
    await api.delete(`/geofences/${geofenceId}`);
    fetchGeofences(); // refresh list after delete
  } catch (err) {
    console.error("Error deleting geofence:", err);
    alert("Failed to delete geofence");
  }
};


  return (
    <div className="flex h-screen">
      {/* Sidebar */}
      <div className="w-1/3 bg-gray-100 p-4 overflow-y-auto">
        <h2 className="text-xl font-bold mb-4">Active Geofences</h2>
        {activeUsers.map((u) => (
          <div key={u.user._id} className="mb-3">
            <details>
              <summary className="cursor-pointer font-semibold">
                {u.user.name} ({u.user.email})
              </summary>
              <ul className="ml-4 mt-2 space-y-1">
                {u.fences.map((f) => (
                  <li
                    key={f._id}
                    className="flex justify-between items-center text-sm bg-white p-2 rounded shadow"
                  >
                    <span title={f.name || ""}>
                      {f.name ? <strong>{f.name}</strong> : null}
                      {f.name ? " – " : ""}
                      Lat: {f.targetLat}, Long: {f.targetLong}, R: {f.radius}m
                    </span>
                    <span>{f.hasVisited ? <PiCheckCircleDuotone size={22} className="text-green-500" /> : <CiCircleRemove size={22} className="text-red-400" />}</span>
                    <AiTwotoneDelete size={25} onClick={() => handleDelete(f._id)}
                      className="text-red-500 hover:text-red-700 font-bold cursor-pointer" />
                  </li>
                ))}
              </ul>
            </details>
          </div>
        ))}
      </div>

      {/* Main Section */}
      <div className="flex-1 flex flex-col">
        {/* Input Row */}
        <div className="p-4 bg-white shadow flex gap-2 items-center">
          {/* Search box */}
          <div className="relative w-1/3">
            <input
              type="text"
              placeholder="Search user by name/email"
              value={search}
              onChange={handleSearchChange}
              className="border p-2 w-full rounded"
            />
            {filteredUsers.length > 0 && (
              <ul className="absolute bg-white border w-full max-h-40 overflow-y-auto z-[9999] shadow-lg">
                {filteredUsers.map((u) => (
                  <li
                    key={u._id}
                    onClick={() => handleSelectUser(u)}
                    className="p-2 hover:bg-gray-200 cursor-pointer"
                  >
                    {u.name} ({u.email})
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Lat / Long / Radius Inputs */}
          <input
            type="number"
            placeholder="Latitude"
            value={lat}
            onChange={(e) =>
              setLat(e.target.value === "" ? "" : Number(e.target.value))
            }
            className="border p-2 rounded w-1/5"
          />
          <input
            type="number"
            placeholder="Longitude"
            value={long}
            onChange={(e) =>
              setLong(e.target.value === "" ? "" : Number(e.target.value))
            }
            className="border p-2 rounded w-1/5"
          />
          <input
            type="number"
            placeholder="Radius (m)"
            value={radius}
            onChange={(e) =>
              setRadius(e.target.value === "" ? "" : Number(e.target.value))
            }
            className="border p-2 rounded w-1/5"
            min={1}
          />
          <button
            onClick={handleSave}
            className="bg-blue-500 text-white px-4 py-2 rounded"
          >
            Save
          </button>
        </div>

        {/* Map */}
        <div className="flex-1">
          <MapContainer
            center={[28.6139, 77.209]} // Default: New Delhi
            zoom={12}
            className="h-full w-full"
          >
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <LocationPicker setLatLong={setLatLong} />

            {/* Preview marker + circle */}
            {lat !== "" && long !== "" && (
              <>
                <Marker
                  position={[Number(lat), Number(long)]}
                  icon={markerIcon}
                />
                {radius && Number(radius) > 0 && (
                  <Circle
                    center={[Number(lat), Number(long)]}
                    radius={Number(radius)}
                    pathOptions={{ fillOpacity: 0.1, color: "blue" }}
                  />
                )}
              </>
            )}

            {/* Existing geofences */}
            {geofences.map((f) => (
              <Circle
                key={f._id}
                center={[Number(f.targetLat), Number(f.targetLong)]}
                radius={Number(f.radius)}
                pathOptions={{
                  fillOpacity: 0.08,
                  color: f.hasVisited ? "green" : "red",
                }}
              />
            ))}
          </MapContainer>
        </div>
      </div>
    </div>
  );
}
