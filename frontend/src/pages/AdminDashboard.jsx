// AdminDashboard.jsx
import React, { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import io from 'socket.io-client';
import MapView from '../components/Map.jsx';
import UserList from '../components/UserList.jsx';
import { useNavigate } from 'react-router-dom';

export default function AdminDashboard() {
  const { logout } = useAuth();
  const [users, setUsers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [points, setPoints] = useState([]);
  const [stationary, setStationary] = useState([]);
  const [statuses, setStatuses] = useState({});
  const [routeToTarget, setRouteToTarget] = useState(null);

  const [search, setSearch] = useState('');
  const [filterDate, setFilterDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split('T')[0]; // yyyy-mm-dd
  });

  const navigate = useNavigate();

  // ✅ fetch users from backend
  useEffect(() => {
    api.get('/users').then(res => setUsers(res.data));
  }, []);

  const socket = useRef(null); // ref banaya

  useEffect(() => {
    // agar already connected hai toh dobara connect mat karo
    if (!socket.current) {
      socket.current = io(import.meta.env.VITE_SERVER_URL || "http://localhost:4000", {
        transports: ["websocket"],
      });

      socket.current.emit("register_admin");

      socket.current.on("location_update", (payload) => {
        setStatuses((prev) => ({ ...prev, [payload.userId]: "tracking" }));
        if (payload.userId === selected) {
          setPoints((prev) => [
            ...prev,
            {
              lat: payload.lat,
              long: payload.long,
              status: payload.status,
              timestamp: payload.timestamp,
            },
          ]);
          if (payload.status === "stationary") {
            setStationary((prev) => [...prev, { lat: payload.lat, long: payload.long }]);
          }
        }
      });

      // ✅ yahan geofence events bind karo
      socket.current.on("geofence_enter", (payload) => {
        console.log("Geofence Entered:", payload);
      });

      socket.current.on("geofence_exit", (payload) => {
        console.log("Geofence Exited:", payload);
      });
    }

    return () => {
      if (socket.current) {
        socket.current.disconnect();
        socket.current = null;
      }
    };
  }, [selected]);

  // ✅ fetch history on demand (Show Route button)
  const fetchHistory = async (uid, date) => {
    if (!uid) return;
    let url = `/locations/history/${uid}?sinceHours=48`;
    if (date) {
      const start = new Date(date);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);
      url = `/locations/history/${uid}?start=${start.toISOString()}&end=${end.toISOString()}`;
    }
    const res = await api.get(url);
    setPoints(res.data);
    setStationary(res.data.filter(p => p.status === 'stationary'));
    return data;
  };

  // ✅ compute route (date-wise)
  const computeRoute = async () => {
    if (!selected) return alert("Select a user first!");
    await fetchHistory(selected, filterDate);

    if (!points.length) return;
    // Just show history path
    setRouteToTarget(points.map(p => [p.lat, p.long]));
  };

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (e) {
      console.error(e);
    }
    logout();
    navigate('/login');
  };

  // ✅ active users (tracking on)
  const activeUsers = users.filter(u => statuses[u._id] === 'tracking');

  // ✅ search filter
  const searchedUsers = users.filter(u =>
    u.name.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase())
  );

  // ✅ final list
  const finalUsers = search ? searchedUsers : activeUsers;

  return (
    <div className="min-h-screen p-4 md:p-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
        <div className="flex gap-3">
          <button
            onClick={() => navigate('/admin/geofencing')}
            className="px-4 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700"
          >
            Geofencing
          </button>
          <button
            onClick={handleLogout}
            className="px-4 py-2 rounded-xl bg-red-600 text-white hover:bg-red-700"
          >
            Logout
          </button>
        </div>
      </div>

      {/* 🔹 Search + Date Filter */}
      <div className="flex gap-3">
        <input
          type="text"
          placeholder="Search by name or email..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="border px-3 py-2 rounded-xl w-1/3"
        />
        <input
          type="date"
          value={filterDate}
          onChange={e => setFilterDate(e.target.value)}
          className="border px-3 py-2 rounded-xl"
        />
        <button
          onClick={computeRoute}
          className="px-4 py-2 rounded-xl bg-black text-white"
        >
          Show Route
        </button>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <UserList
          users={finalUsers}
          selected={selected}
          onSelect={setSelected}
          statuses={statuses}
        />
        <div className="md:col-span-2 space-y-4">
          <MapView
            points={points}
            stationary={stationary}
            routeToTarget={routeToTarget}
          />
        </div>
      </div>
    </div>
  );
}
