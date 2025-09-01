import React, { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { MapContainer, TileLayer, Marker, Circle, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

const markerIcon = new L.Icon({
  iconUrl: "https://cdn-icons-png.flaticon.com/512/684/684908.png",
  iconSize: [30, 30],
});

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

  // fetch all users + geofences
  useEffect(() => {
    api.get("/users").then((res) => setUsers(res.data));
    fetchGeofences();
  }, []);

  const fetchGeofences = async () => {
    const res = await api.get("/geofences");
    setGeofences(res.data);
    // group by user
    const grouped = res.data.reduce((acc, g) => {
      if (!acc[g.user._id]) acc[g.user._id] = { user: g.user, fences: [] };
      acc[g.user._id].fences.push(g);
      return acc;
    }, {});
    setActiveUsers(Object.values(grouped));
  };

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearch(val);
    if (val.length > 1) {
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
    setSearch(u.name + " (" + u.email + ")");
    setFilteredUsers([]);
  };

  const setLatLong = (latlng) => {
    setLat(Number(latlng.lat.toFixed(6)));
    setLong(Number(latlng.lng.toFixed(6)));
  };

  const handleSave = async () => {
    if (!selectedUser) return alert("Select a user");
    if (lat === "" || long === "") return alert("Pick lat/long");

    await api.post(`/geofences/${selectedUser._id}`, {
      targetLat: Number(lat),
      targetLong: Number(long),
      radius: Number(radius),
      status: "active",
      // name is optional; you can add an input for it later if you want
    });
    alert("Geofence saved!");
    setLat("");
    setLong("");
    setRadius(100);
    fetchGeofences();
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
                    <span title={f.name || ''}>
                      {f.name ? <strong>{f.name}</strong> : null}
                      {f.name ? " – " : ""}
                      Lat: {f.targetLat}, Long: {f.targetLong}, R: {f.radius}m
                    </span>
                    <span>{f.hasVisited ? "✅" : "❌"}</span>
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

          <input
            type="number"
            placeholder="Latitude"
            value={lat}
            onChange={(e) => setLat(e.target.value === "" ? "" : Number(e.target.value))}
            className="border p-2 rounded w-1/5"
          />
          <input
            type="number"
            placeholder="Longitude"
            value={long}
            onChange={(e) => setLong(e.target.value === "" ? "" : Number(e.target.value))}
            className="border p-2 rounded w-1/5"
          />
          <input
            type="number"
            placeholder="Radius (m)"
            value={radius}
            onChange={(e) => setRadius(e.target.value === "" ? "" : Number(e.target.value))}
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
          <MapContainer center={[28.6139, 77.209]} zoom={12} className="h-full w-full">
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <LocationPicker setLatLong={setLatLong} />

            {/* preview marker + circle for the new geofence being created */}
            {lat !== "" && long !== "" && (
              <>
                <Marker position={[Number(lat), Number(long)]} icon={markerIcon} />
                {radius && Number(radius) > 0 && (
                  <Circle
                    center={[Number(lat), Number(long)]}
                    radius={Number(radius)}
                    pathOptions={{ fillOpacity: 0.1 }}
                  />
                )}
              </>
            )}

            {/* render existing geofences as circles */}
            {geofences.map((f) => (
              <Circle
                key={f._id}
                center={[Number(f.targetLat), Number(f.targetLong)]}
                radius={Number(f.radius)}
                pathOptions={{ fillOpacity: 0.08 }}
              />
            ))}
          </MapContainer>
        </div>
      </div>
    </div>
  );
}
