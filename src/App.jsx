import React, { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { api } from "./api.js";
import PreferencesMenu, { loadPreferences, PREFERENCES_KEY } from "./Preferences.jsx";
import ProfileEditor, { UserAvatar } from "./Profile.jsx";
import Room from "./Room.jsx";

function Brand() {
  return (
    <a className="brand" href="/" aria-label="StudyVille home">
      <span className="brand-mark" aria-hidden="true">⌂</span>
      <span>studyville</span>
    </a>
  );
}

function AuthPage({ onSignedIn, initialError }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const path = mode === "register" ? "/auth/register" : "/auth/login";
      const { user } = await api(path, {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      });
      onSignedIn(user);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function changeMode(nextMode) {
    setMode(nextMode);
    setError("");
  }

  return (
    <main className="auth-layout">
      <header className="topbar"><Brand /><span className="topbar-note">your little corner of calm</span></header>
      <section className="auth-main">
        <div className="auth-story">
          <p className="eyebrow">A softer way to get things done</p>
          <h1>Make room<br />to <span>focus.</span></h1>
          <p className="intro">Gather your favorite people, settle into a shared rhythm, and grow a little town together.</p>
          <div className="town-teaser" aria-label="A little town waiting to grow">
            <span className="town-sun" aria-hidden="true">☀</span>
            <span className="town-building" aria-hidden="true">🏠</span>
            <span className="town-building town-building-small" aria-hidden="true">🏡</span>
            <span className="town-tree" aria-hidden="true">🌳</span>
            <span className="town-caption">Every finished goal adds a little something</span>
          </div>
        </div>

        <section className="auth-card" aria-labelledby="auth-title">
          <p className="eyebrow">{mode === "login" ? "WELCOME BACK" : "LET'S GET STARTED"}</p>
          <h2 id="auth-title">{mode === "login" ? "Find your focus." : "Create your account."}</h2>
          <p className="auth-subtitle">A little progress is still progress.</p>
          <form onSubmit={submit}>
            {mode === "register" && (
              <label className="field">
                <span>Your name</span>
                <input autoComplete="name" maxLength={40} value={name} onChange={(event) => setName(event.target.value)} required />
              </label>
            )}
            <label className="field">
              <span>Email address</span>
              <input type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} required />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                minLength={8}
                maxLength={72}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              {mode === "register" && <small>At least 8 characters</small>}
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="primary-button full-button" type="submit" disabled={busy}>
              {busy ? "One moment…" : mode === "login" ? "Sign in" : "Create account"}
            </button>
          </form>
          <p className="auth-switch">
            {mode === "login" ? "New to StudyVille?" : "Already have an account?"}{" "}
            <button type="button" onClick={() => changeMode(mode === "login" ? "register" : "login")}>
              {mode === "login" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </section>
      </section>
      <footer className="footer"><span>Small steps make lovely things.</span><span>StudyVille <span aria-hidden="true">✿</span> made for showing up</span></footer>
    </main>
  );
}

function Dashboard({ user, onOpenRoom, onSignOut, onEditProfile, preferences, onPreferencesChange, preferencesError }) {
  const [rooms, setRooms] = useState([]);
  const [roomName, setRoomName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [supervisorCode, setSupervisorCode] = useState(() => new URLSearchParams(window.location.search).get("supervisorInvite") || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    let active = true;
    api("/rooms")
      .then(({ rooms: loadedRooms }) => { if (active) setRooms(loadedRooms); })
      .catch((requestError) => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, []);

  async function createRoom(event) {
    event.preventDefault();
    setError("");
    setBusy("create");
    try {
      const { room } = await api("/rooms", { method: "POST", body: JSON.stringify({ name: roomName }) });
      setRooms((current) => [room, ...current]);
      onOpenRoom(room.id);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  }

  async function joinRoom(event) {
    event.preventDefault();
    setError("");
    setBusy("join");
    try {
      const { room } = await api("/rooms/join", { method: "POST", body: JSON.stringify({ inviteCode }) });
      setRooms((current) => current.some((item) => item.id === room.id) ? current : [room, ...current]);
      onOpenRoom(room.id);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  }

  async function joinAsSupervisor(event) {
    event.preventDefault();
    setError("");
    setBusy("supervisor");
    try {
      const { room } = await api("/rooms/join-supervisor", {
        method: "POST",
        body: JSON.stringify({ inviteToken: supervisorCode }),
      });
      setRooms((current) => current.some((item) => item.id === room.id) ? current : [room, ...current]);
      onOpenRoom(room.id);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  }

  return (
    <main className="app-shell" data-theme={preferences.theme} data-reduced-motion={preferences.reducedMotion}>
      <header className="topbar">
        <Brand />
        <div className="dashboard-top-actions">
          <PreferencesMenu preferences={preferences} onChange={onPreferencesChange} error={preferencesError} />
          <button type="button" className="account-chip account-button profile-account-button" onClick={onEditProfile} aria-label={`Edit profile for ${user.name}`}>
            <UserAvatar user={user} />
            <span>{user.name}</span>
          </button>
        </div>
      </header>
      <section className="dashboard">
        <div className="dashboard-heading">
          <div><p className="eyebrow">YOUR STUDY SPACES</p><h1>Welcome, <span>{user.name.split(" ")[0]}.</span></h1><p className="intro">Make a little room for what matters today.</p></div>
          <div className="dashboard-sprout" aria-hidden="true">🌱</div>
        </div>

        <div className="dashboard-grid">
          <section className="dashboard-panel">
            <div className="panel-title"><span className="panel-icon lavender">✦</span><div><h2>Create a room</h2><p>Start a cozy space for your crew.</p></div></div>
            <form className="inline-form" onSubmit={createRoom}>
              <label className="sr-only" htmlFor="room-name">Room name</label>
              <input id="room-name" maxLength={40} placeholder="e.g. Sunday study club" value={roomName} onChange={(event) => setRoomName(event.target.value)} required />
              <button className="primary-button" disabled={busy !== ""}>{busy === "create" ? "Creating…" : "Create room"}</button>
            </form>
          </section>

          <section className="dashboard-panel">
            <div className="panel-title"><span className="panel-icon peach">↗</span><div><h2>Join your friends</h2><p>Enter the invite code they shared.</p></div></div>
            <form className="inline-form join-form" onSubmit={joinRoom}>
              <label className="sr-only" htmlFor="invite-code">Invite code</label>
              <input id="invite-code" className="code-input" autoCapitalize="characters" maxLength={8} placeholder="8-LETTER CODE" value={inviteCode} onChange={(event) => setInviteCode(event.target.value.toUpperCase())} required />
              <button className="secondary-button" disabled={busy !== ""}>{busy === "join" ? "Joining…" : "Join room"}</button>
            </form>
          </section>

          <section className="dashboard-panel supervisor-join-panel">
            <div className="panel-title"><span className="panel-icon lavender">◉</span><div><h2>Join as a supervisor</h2><p>Parents and teachers can review goals and leave feedback.</p></div></div>
            <form className="inline-form" onSubmit={joinAsSupervisor}>
              <label className="sr-only" htmlFor="supervisor-code">Supervisor invite token</label>
              <input id="supervisor-code" autoComplete="off" placeholder="Paste supervisor invite token" value={supervisorCode} onChange={(event) => setSupervisorCode(event.target.value.trim())} required />
              <button className="secondary-button" disabled={busy !== ""}>{busy === "supervisor" ? "Joining…" : "Join room"}</button>
            </form>
          </section>
        </div>

        {error && <p className="form-error dashboard-error" role="alert">{error}</p>}

        <section className="rooms-section">
          <div className="section-heading"><div><p className="eyebrow">YOUR PLACES</p><h2>{rooms.length ? "Pick up where you left off" : "Your town is waiting"}</h2></div><span className="room-count">{rooms.length} {rooms.length === 1 ? "room" : "rooms"}</span></div>
          {rooms.length ? (
            <div className="room-list">
              {rooms.map((room) => {
                const memberCount = room.members.filter((member) => member.role !== "supervisor").length;
                const supervisorCount = room.members.length - memberCount;
                return (
                  <button className="room-card" key={room.id} onClick={() => onOpenRoom(room.id)}>
                    <span className="room-card-art" aria-hidden="true">{room.buildings.length ? room.buildings.slice(-3).map((building) => building.emoji).join("") : "🌱"}</span>
                    <span className="room-card-info"><strong>{room.name}</strong><span>{memberCount} {memberCount === 1 ? "member" : "members"} · {room.buildings.length} {room.buildings.length === 1 ? "building" : "buildings"}{supervisorCount ? ` · ${supervisorCount} supervisor${supervisorCount === 1 ? "" : "s"}` : ""}</span></span>
                    <span className="room-arrow" aria-hidden="true">↗</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="empty-rooms"><span aria-hidden="true">🏡</span><p>Create your first room or join a friend to get started.</p></div>
          )}
        </section>
      </section>
      <footer className="footer"><span>Small steps make lovely things.</span><button className="text-button" onClick={async () => { const signOutError = await onSignOut(); if (signOutError) setError(signOutError); }}>Sign out</button></footer>
    </main>
  );
}

function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authError, setAuthError] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [roomId, setRoomId] = useState(() => new URLSearchParams(window.location.search).get("room"));
  const [roomView, setRoomView] = useState(() => new URLSearchParams(window.location.search).get("view") || "room");
  const [socket, setSocket] = useState(null);
  const [preferences, setPreferences] = useState(loadPreferences);
  const [preferencesError, setPreferencesError] = useState("");

  useEffect(() => {
    let active = true;
    api("/auth/me")
      .then(({ user: currentUser }) => { if (active) setUser(currentUser); })
      .catch((error) => { if (active && !error.message.includes("sign in")) setAuthError(error.message); })
      .finally(() => { if (active) setCheckingAuth(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    function syncRoomFromUrl() {
      const params = new URLSearchParams(window.location.search);
      setRoomId(params.get("room"));
      setRoomView(params.get("view") || "room");
    }
    window.addEventListener("popstate", syncRoomFromUrl);
    return () => window.removeEventListener("popstate", syncRoomFromUrl);
  }, []);

  useEffect(() => {
    if (!user) {
      setSocket(null);
      return undefined;
    }
    const connection = io();
    setSocket(connection);
    return () => connection.disconnect();
  }, [user?.id]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
      setPreferencesError("");
    } catch (error) {
      console.error("Could not save StudyVille preferences.", error);
      setPreferencesError("These settings could not be saved on this device.");
    }
  }, [preferences]);

  function openRoom(id) {
    window.history.pushState(null, "", `/?room=${encodeURIComponent(id)}`);
    setRoomId(id);
    setRoomView("room");
  }

  function navigateRoom(view) {
    const url = new URL(window.location.href);
    if (view === "room") url.searchParams.delete("view");
    else url.searchParams.set("view", view);
    window.history.pushState(null, "", url);
    setRoomView(view);
  }

  function backToRooms() {
    window.history.pushState(null, "", "/");
    setRoomId(null);
    setRoomView("room");
  }

  async function signOut() {
    try {
      await api("/auth/logout", { method: "POST" });
      setUser(null);
      setRoomId(null);
      setRoomView("room");
      setProfileOpen(false);
      window.history.pushState(null, "", "/");
      return "";
    } catch (error) {
      return error.message;
    }
  }

  if (checkingAuth) return <main className="loading-screen"><Brand /><p>Getting your little corner ready…</p></main>;
  if (!user) return <AuthPage initialError={authError} onSignedIn={(currentUser) => { setAuthError(""); setUser(currentUser); }} />;
  return (
    <>
      {roomId ? (
        <Room key={roomId} roomId={roomId} view={roomView} onNavigate={navigateRoom} user={user} socket={socket} onBack={backToRooms} onEditProfile={() => setProfileOpen(true)} preferences={preferences} onPreferencesChange={setPreferences} preferencesError={preferencesError} />
      ) : (
        <Dashboard user={user} onOpenRoom={openRoom} onSignOut={signOut} onEditProfile={() => setProfileOpen(true)} preferences={preferences} onPreferencesChange={setPreferences} preferencesError={preferencesError} />
      )}
      {profileOpen && <ProfileEditor user={user} onClose={() => setProfileOpen(false)} onSaved={setUser} />}
    </>
  );
}

export default App;
