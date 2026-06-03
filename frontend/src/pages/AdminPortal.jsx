import React, { useState, useEffect } from "react";
import { adminAPI, setAdminToken } from "../utils/api";
import "../styles/global.css";

const useAdminAuth = () => {
  const [token, setToken] = useState(() => localStorage.getItem("vt-admin-token"));
  const [admin, setAdmin] = useState(null);
  const login = async (username, password) => {
    const res = await adminAPI.login({ username, password });
    setAdminToken(res.token);
    setToken(res.token);
    setAdmin(res.admin);
    return res;
  };
  const logout = () => { setAdminToken(null); setToken(null); setAdmin(null); };
  return { token, admin, login, logout };
};

const inputCls = "w-full px-3 py-2.5 rounded-xl text-white text-sm outline-none";
const inputSty = { background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" };

const LoginScreen = ({ onLogin }) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault(); setError(null); setLoading(true);
    try { await onLogin(username, password); }
    catch (err) { setError(err?.message || "Login failed"); }
    finally { setLoading(false); }
  };
  return (
    <div className="fixed inset-0 flex items-center justify-center p-6" style={{ background: "var(--midnight)" }}>
      <div className="w-full max-w-sm">
        <div className="text-center mb-10">
          <h1 className="font-display text-3xl font-bold gradient-text">VibeTrace KE</h1>
          <p className="text-white/30 text-sm mt-2 tracking-widest uppercase">Admin Portal</p>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="text-white/50 text-xs font-semibold uppercase tracking-wider block mb-2">Username</label>
            <input type="text" value={username} onChange={e => setUsername(e.target.value)} autoComplete="username"
              className={inputCls} style={inputSty} placeholder="admin" required />
          </div>
          <div>
            <label className="text-white/50 text-xs font-semibold uppercase tracking-wider block mb-2">Password</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password"
              className={inputCls} style={inputSty} placeholder="8+ characters" required />
          </div>
          {error && (
            <div className="px-4 py-3 rounded-2xl text-sm font-semibold"
              style={{ background: "rgba(255,42,133,0.12)", border: "1px solid rgba(255,42,133,0.3)", color: "var(--pink)" }}>
              {error}
            </div>
          )}
          <button type="submit" disabled={loading} className="w-full py-4 rounded-2xl font-bold text-sm text-white mt-2 transition-all"
            style={{ background: loading ? "rgba(255,42,133,0.4)" : "linear-gradient(135deg,var(--pink),var(--violet))", boxShadow: loading ? "none" : "var(--shadow-pink)" }}>
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
};

const CATEGORY_EMOJI = { nightclub: "🪩", bar: "🍻", lounge: "🛋️", restaurant: "🍽️", "event-space": "🎪", rooftop: "🌆" };

const ClubsTab = () => {
  const [clubs, setClubs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "", description: "", address: "", area: "westlands",
    latitude: "", longitude: "", category: "nightclub",
    genres: "", phone: "", instagram: "",
    coverCharge: "", openTime: "22:00", closeTime: "04:00", adminGlowBase: 2,
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  const load = () => {
    setLoading(true);
    adminAPI.listClubs().then(r => setClubs(r?.data || [])).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const handleChange = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async e => {
    e.preventDefault(); setSaving(true);
    try {
      await adminAPI.createClub({
        ...form,
        genres: form.genres.split(",").map(s => s.trim()).filter(Boolean),
        coverCharge: form.coverCharge === "" ? 0 : +form.coverCharge,
        adminGlowBase: +form.adminGlowBase,
        latitude: parseFloat(form.latitude),
        longitude: parseFloat(form.longitude),
      });
      setMsg("Club added!"); setShowForm(false); load();
    } catch (err) { setMsg("Error: " + (err?.message || "Failed")); }
    finally { setSaving(false); setTimeout(() => setMsg(null), 3000); }
  };

  const handleDelete = async (id, name) => {
    if (!confirm("Delete " + name + "?")) return;
    await adminAPI.deleteClub(id).catch(() => {}); load();
  };

  return (
    <div className="flex flex-col gap-4 pb-10">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-bold text-white">Active Clubs</h2>
        <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 rounded-xl font-bold text-sm"
          style={{ background: showForm ? "rgba(255,255,255,0.08)" : "linear-gradient(135deg,var(--cyan),var(--violet))", color: showForm ? "rgba(255,255,255,0.6)" : "#000" }}>
          {showForm ? "Cancel" : "+ Add Club"}
        </button>
      </div>

      {msg && (
        <div className="px-4 py-3 rounded-xl text-sm font-semibold"
          style={{ background: msg.startsWith("Club") ? "rgba(0,242,254,0.1)" : "rgba(255,42,133,0.1)", color: msg.startsWith("Club") ? "var(--cyan)" : "var(--pink)" }}>
          {msg}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 p-4 rounded-2xl"
          style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
          <h3 className="font-display font-bold text-white text-sm mb-1">New Club</h3>
          <input name="name" value={form.name} onChange={handleChange} placeholder="Club name *" required className={inputCls} style={inputSty} />
          <textarea name="description" value={form.description} onChange={handleChange} placeholder="Short description" rows={2} className={inputCls} style={inputSty} />
          <div className="grid grid-cols-2 gap-3">
            <input name="latitude"  value={form.latitude}  onChange={handleChange} placeholder="Latitude *"  required type="number" step="any" className={inputCls} style={inputSty} />
            <input name="longitude" value={form.longitude} onChange={handleChange} placeholder="Longitude *" required type="number" step="any" className={inputCls} style={inputSty} />
          </div>
          <input name="address" value={form.address} onChange={handleChange} placeholder="Address" className={inputCls} style={inputSty} />
          <div className="grid grid-cols-2 gap-3">
            <select name="area" value={form.area} onChange={handleChange} className={inputCls} style={inputSty}>
              {["cbd","westlands","kilimani","roysambu","parklands","other"].map(a => <option key={a} value={a}>{a}</option>)}
            </select>
            <select name="category" value={form.category} onChange={handleChange} className={inputCls} style={inputSty}>
              {["nightclub","bar","lounge","restaurant","event-space","rooftop"].map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <input name="genres" value={form.genres} onChange={handleChange} placeholder="Genres e.g. amapiano, afrobeats" className={inputCls} style={inputSty} />
          <div className="grid grid-cols-3 gap-3">
            <input name="openTime" value={form.openTime} onChange={handleChange} placeholder="Opens" className={inputCls} style={inputSty} />
            <input name="closeTime" value={form.closeTime} onChange={handleChange} placeholder="Closes" className={inputCls} style={inputSty} />
            <input name="coverCharge" value={form.coverCharge} onChange={handleChange} placeholder="Cover KES" type="number" className={inputCls} style={inputSty} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input name="phone" value={form.phone} onChange={handleChange} placeholder="+254..." className={inputCls} style={inputSty} />
            <input name="instagram" value={form.instagram} onChange={handleChange} placeholder="@instagram" className={inputCls} style={inputSty} />
          </div>
          <div>
            <label className="text-white/40 text-xs mb-1 block">Base Glow (1-5): {form.adminGlowBase}</label>
            <input name="adminGlowBase" value={form.adminGlowBase} onChange={handleChange} type="range" min={1} max={5} step={1} className="w-full accent-cyan-400" />
          </div>
          <button type="submit" disabled={saving} className="py-3 rounded-2xl font-bold text-sm text-black mt-1"
            style={{ background: "linear-gradient(135deg,var(--cyan),var(--violet))" }}>
            {saving ? "Saving..." : "Add Club"}
          </button>
        </form>
      )}

      {loading && <div className="text-white/30 text-sm text-center py-4">Loading...</div>}
      {!loading && clubs.length === 0 && !showForm && <div className="text-white/30 text-sm text-center py-6">No clubs yet. Add your first one!</div>}
      {!loading && clubs.map(club => (
        <div key={club._id} className="lore-card flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span>{CATEGORY_EMOJI[club.category] || "🎶"}</span>
              <h4 className="font-bold text-sm text-white truncate">{club.name}</h4>
            </div>
            <p className="text-white/40 text-xs capitalize mt-0.5">{club.category} · {club.area}</p>
            <p className="text-xs mt-1" style={{ color: "var(--cyan)" }}>
              {club.currentVibeCount || 0} live vibes · Glow base: {club.adminGlowBase}/5
            </p>
          </div>
          <button onClick={() => handleDelete(club._id, club.name)} className="px-3 py-2 rounded-xl text-xs font-bold flex-shrink-0"
            style={{ background: "rgba(255,42,133,0.12)", color: "var(--pink)", border: "1px solid rgba(255,42,133,0.25)" }}>
            Delete
          </button>
        </div>
      ))}
    </div>
  );
};

const VibesTab = () => {
  const [vibes, setVibes] = useState([]);
  const [loading, setLoading] = useState(false);
  const load = () => {
    setLoading(true);
    adminAPI.listVibes({ limit: 50 }).then(r => setVibes(r?.data || [])).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);
  const handlePurge = async id => { if (!confirm("Purge this vibe?")) return; await adminAPI.purgeVibe(id).catch(() => {}); load(); };
  const handleBan = async deviceId => { if (!confirm("Ban device?")) return; await adminAPI.banDevice(deviceId, "admin_flagged").catch(() => {}); };

  return (
    <div className="flex flex-col gap-3 pb-10">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-bold text-white">Recent Vibes</h2>
        <button onClick={load} className="text-white/40 text-sm px-3 py-1 rounded-lg" style={{ background: "rgba(255,255,255,0.05)" }}>Refresh</button>
      </div>
      {loading && <div className="text-white/30 text-sm text-center py-4">Loading...</div>}
      {!loading && vibes.length === 0 && <div className="text-white/30 text-sm text-center py-4">No vibes found</div>}
      {!loading && vibes.map(v => (
        <div key={v._id} className="lore-card">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <span className="text-white/70 text-xs font-semibold uppercase">{v.genre || "unknown"}</span>
              <span className="text-white/30 text-xs ml-3">Energy: {v.energyLevel || "—"}/10</span>
            </div>
            <span className="text-white/20 text-[10px]">{new Date(v.createdAt).toLocaleTimeString()}</span>
          </div>
          <p className="text-white/25 text-[10px] font-mono mb-3 truncate">Device: {v.deviceId}</p>
          <div className="flex gap-2">
            <button onClick={() => handlePurge(v._id)} className="flex-1 py-2 rounded-xl text-xs font-bold"
              style={{ background: "rgba(255,42,133,0.12)", color: "var(--pink)", border: "1px solid rgba(255,42,133,0.25)" }}>
              Purge
            </button>
            <button onClick={() => handleBan(v.deviceId)} className="flex-1 py-2 rounded-xl text-xs font-bold"
              style={{ background: "rgba(255,159,10,0.12)", color: "var(--amber)", border: "1px solid rgba(255,159,10,0.25)" }}>
              Ban Device
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

const TABS = [{ id: "clubs", label: "Clubs", emoji: "🪩" }, { id: "vibes", label: "Vibes", emoji: "🎵" }];

const AdminPortal = () => {
  const { token, admin, login, logout } = useAdminAuth();
  const [activeTab, setActiveTab] = useState("clubs");
  if (!token) return <LoginScreen onLogin={login} />;
  return (
    <div className="fixed inset-0 overflow-hidden" style={{ background: "var(--midnight)" }}>
      <div className="glass px-5 flex items-center justify-between"
        style={{ height: 56, borderBottom: "1px solid rgba(255,255,255,0.08)", paddingTop: "env(safe-area-inset-top,0px)" }}>
        <h1 className="font-display font-bold text-base gradient-text">VibeTrace Admin</h1>
        <button onClick={logout} className="text-white/30 text-xs font-semibold uppercase tracking-wider hover:text-white transition-colors">
          Sign Out
        </button>
      </div>
      <div className="flex border-b px-5 gap-6" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
        {TABS.map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            className="py-3 text-sm font-semibold transition-colors relative"
            style={{ color: activeTab === t.id ? "var(--cyan)" : "rgba(255,255,255,0.35)" }}>
            {t.emoji} {t.label}
            {activeTab === t.id && <div className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style={{ background: "var(--cyan)" }} />}
          </button>
        ))}
      </div>
      <div className="overflow-y-auto px-5 pt-5" style={{ height: "calc(100% - 112px)" }}>
        {activeTab === "clubs" && <ClubsTab />}
        {activeTab === "vibes" && <VibesTab />}
      </div>
    </div>
  );
};

export default AdminPortal;
