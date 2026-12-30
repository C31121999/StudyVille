import React, { useEffect, useMemo, useRef, useState } from "react";
import { api } from "./api.js";
import { pauseAmbientAudio, playAmbientAudio } from "./ambient-audio.js";
import PreferencesMenu from "./Preferences.jsx";
import { UserAvatar } from "./Profile.jsx";
import { getNextTownUnlock, getTownSeason, getTownUnlocks } from "./town.js";

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const remainder = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainder}`;
}

function LiveBuildingArt({ emoji }) {
  const buildingType = {
    "🏠": "home",
    "🏡": "cottage",
    "📚": "library",
    "🏫": "school",
    "🏘️": "homes",
    "🏛️": "civic",
  }[emoji] || "home";
  const palettes = {
    home: { wall: "#f1c99b", roof: "#a95749", trim: "#8f473d", door: "#6d5144" },
    cottage: { wall: "#e7d394", roof: "#778c60", trim: "#60734f", door: "#755740" },
    library: { wall: "#e7c7a0", roof: "#596d79", trim: "#485c68", door: "#52646b" },
    school: { wall: "#e9c678", roof: "#b65f4e", trim: "#914d43", door: "#506a70" },
    homes: { wall: "#d9b7a2", roof: "#6d7588", trim: "#555e70", door: "#765a4b" },
    civic: { wall: "#e7dfc9", roof: "#8b887b", trim: "#747266", door: "#665d50" },
  };
  const palette = palettes[buildingType];
  const civic = buildingType === "civic";

  return (
    <svg className={`live-building-art ${civic ? "civic-building-art" : ""}`} viewBox="0 0 120 138" aria-hidden="true" focusable="false">
      <ellipse cx="60" cy="128" rx="45" ry="7" fill="#3c654a30" />
      {buildingType === "homes" && (
        <g opacity=".95">
          <path d="M8 76 29 58 51 76v39H8z" fill="#d9b7a2" stroke="#8e7567" strokeWidth="2" />
          <path d="m5 77 24-24 25 24-5 4-20-19L10 81z" fill="#6d7588" />
          <rect x="16" y="85" width="10" height="13" rx="1" fill="#c5e0df" stroke="#8e7567" />
          <rect x="32" y="91" width="10" height="24" rx="2" fill="#765a4b" />
        </g>
      )}
      {civic ? (
        <g stroke="#747266" strokeLinejoin="round">
          <path d="M20 53 60 28 100 53z" fill="#b9b19e" strokeWidth="2" />
          <path d="M25 57h70v7H25z" fill="#d3cbb7" strokeWidth="2" />
          <path d="M31 65h58v49H31z" fill="#e7dfc9" strokeWidth="2" />
          {[39, 51, 63, 75].map((x) => <rect key={x} x={x} y="67" width="6" height="43" rx="2" fill="#f3eddd" stroke="#aaa28e" />)}
          <path d="M25 114h70v6H25zM20 121h80v5H20z" fill="#c3baa6" strokeWidth="2" />
          <circle cx="60" cy="49" r="5" fill="#f7e6a8" strokeWidth="1.5" />
          <path d="M57 49h6M60 46v3" fill="none" stroke="#806c54" strokeWidth="1" />
        </g>
      ) : (
        <g stroke={palette.trim} strokeLinejoin="round">
          {buildingType === "school" ? (
            <>
              <path d="M17 60 60 34 103 60v8H17z" fill={palette.roof} strokeWidth="2" />
              <path d="M23 67h74v49H23z" fill={palette.wall} strokeWidth="2" />
              <path d="M15 116h90v8H15z" fill="#c6a674" strokeWidth="2" />
              <path d="M53 88v28h14V88z" fill={palette.door} strokeWidth="1.5" />
              {[31, 43, 74, 86].map((x) => <g key={x}><rect x={x} y="76" width="10" height="13" rx="1" fill="#c5e0df" strokeWidth="1.5" /><path d={`M${x + 5} 76v13M${x} 82h10`} fill="none" stroke="#ffffff" strokeWidth="1" /></g>)}
              <circle cx="60" cy="57" r="5" fill="#f8eab9" strokeWidth="1.5" />
              <path d="M60 52v5h3" fill="none" stroke="#806c54" strokeWidth="1" />
              <path d="M99 35v-15" fill="none" strokeWidth="2" />
              <path d="M100 20h12l-4 5h-8z" fill="#cf755c" stroke="none" />
            </>
          ) : buildingType === "library" ? (
            <>
              <path d="M20 55h80v9H20z" fill={palette.roof} strokeWidth="2" />
              <path d="M25 64h70v51H25z" fill={palette.wall} strokeWidth="2" />
              <path d="M19 115h82v8H19z" fill="#c9aa81" strokeWidth="2" />
              <rect x="43" y="74" width="34" height="13" rx="2" fill="#617b78" stroke="none" />
              <path d="M50 77v7m7-7v7m7-7v7m7-7v7" stroke="#f3e7c9" strokeWidth="2" />
              {[32, 79].map((x) => <g key={x}><rect x={x} y="92" width="11" height="14" rx="1" fill="#c5e0df" strokeWidth="1.5" /><path d={`M${x + 5.5} 92v14M${x} 99h11`} fill="none" stroke="#ffffff" strokeWidth="1" /></g>)}
              <rect x="52" y="93" width="16" height="22" rx="2" fill={palette.door} strokeWidth="1.5" />
              <circle cx="64" cy="105" r="1" fill="#f1d78f" stroke="none" />
            </>
          ) : (
            <>
              <path d="M20 61 60 31 100 61 94 66 60 41 26 66z" fill={palette.roof} strokeWidth="2" />
              <path d="M29 62h62v54H29z" fill={palette.wall} strokeWidth="2" />
              <path d="M25 116h70v7H25z" fill="#c9a477" strokeWidth="2" />
              <path d="M39 51V36h11v23" fill="#c8b49b" strokeWidth="2" />
              <path d="M22 62h8M90 62h8" stroke="#f4d9b4" strokeWidth="3" strokeLinecap="round" />
              <path d="M30 64h60v52H30z" fill={palette.trim} opacity=".06" stroke="none" />
              {[37, 71].map((x) => <g key={x}><rect x={x} y="72" width="15" height="17" rx="2" fill="#c6e1df" strokeWidth="1.5" /><path d={`M${x + 7.5} 72v17M${x} 80.5h15`} fill="none" stroke="#ffffff" strokeWidth="1.5" /><path d={`M${x - 2} 91h19v3H${x - 2}z`} fill="#9c674b" stroke="none" /><circle cx={x + 3} cy="90" r="2" fill="#d58a70" stroke="none" /><circle cx={x + 9} cy="90" r="2" fill="#e7c56d" stroke="none" /><circle cx={x + 14} cy="90" r="2" fill="#7fa56f" stroke="none" /></g>)}
              <path d="M52 91h16v25H52z" fill={palette.door} strokeWidth="1.5" />
              <path d="M55 96h10v13H55z" fill="#ffffff1c" stroke="none" />
              <circle cx="64" cy="104" r="1.4" fill="#f3d982" stroke="none" />
              <path d="M48 124h24l-4 4H52z" fill="#b5a080" stroke="none" />
              <path d="M27 67h66" fill="none" stroke="#f8e5c4" strokeWidth="2" />
            </>
          )}
        </g>
      )}
      <path d="M23 125h74" stroke="#7ea879" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function SessionDiscussion({ roomId, session, user, canAddEvidence, onRefresh }) {
  const [note, setNote] = useState("");
  const [file, setFile] = useState(null);
  const [feedbackBody, setFeedbackBody] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const evidenceFormRef = useRef(null);

  async function addEvidence(event) {
    event.preventDefault();
    setError("");
    if (!note.trim() && !file) {
      setError("Add a note or choose a file.");
      return;
    }
    if (file && file.size > 25 * 1024 * 1024) {
      setError("Evidence files must be no larger than 25 MB.");
      return;
    }
    const formData = new FormData();
    formData.set("note", note);
    if (file) formData.set("file", file);
    setBusy("evidence");
    try {
      await api(`/rooms/${roomId}/sessions/${session.id}/evidence`, { method: "POST", body: formData });
      setNote("");
      setFile(null);
      evidenceFormRef.current?.reset();
      await onRefresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  }

  async function addFeedback(event) {
    event.preventDefault();
    setError("");
    setBusy("feedback");
    try {
      await api(`/rooms/${roomId}/sessions/${session.id}/feedback`, {
        method: "POST",
        body: JSON.stringify({ body: feedbackBody }),
      });
      setFeedbackBody("");
      await onRefresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  }

  async function deleteEvidence(evidenceId) {
    setError("");
    try {
      await api(`/rooms/${roomId}/evidence/${evidenceId}`, { method: "DELETE" });
      await onRefresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <article className="session-activity-card">
      <div className="session-activity-heading">
        <div><strong>{session.goal}</strong><span>{session.userName} · {new Date(session.completedAt || session.date).toLocaleDateString()}</span></div>
        <span className="session-completed-pill">✓ Completed</span>
      </div>
      <div className="evidence-list">
        {session.evidence.map((evidence) => (
          <div className="evidence-item" key={evidence.id}>
            <div className="evidence-item-content">
              {evidence.originalName && <a className="evidence-file-link" href={evidence.fileUrl} download>{evidence.originalName} <span>↓</span></a>}
              {evidence.note && <p>{evidence.note}</p>}
              <small>{new Date(evidence.createdAt).toLocaleString()}{evidence.size ? ` · ${(evidence.size / (1024 * 1024)).toFixed(1)} MB` : ""}</small>
            </div>
            {canAddEvidence && evidence.userId === user.id && (
              <button type="button" className="evidence-delete-button" onClick={() => deleteEvidence(evidence.id)} aria-label="Remove my evidence">×</button>
            )}
          </div>
        ))}
        {!session.evidence.length && <p className="activity-empty">No evidence shared for this goal yet.</p>}
      </div>
      {canAddEvidence && (
        <form className="evidence-form" ref={evidenceFormRef} onSubmit={addEvidence}>
          <label htmlFor={`evidence-note-${session.id}`}>Add evidence <span>(optional note or any file type, up to 25 MB)</span></label>
          <textarea id={`evidence-note-${session.id}`} maxLength={2000} placeholder="What did you complete? Add a short note…" value={note} onChange={(event) => setNote(event.target.value)} />
          <div className="evidence-form-footer">
            <input type="file" onChange={(event) => setFile(event.target.files?.[0] || null)} aria-label="Attach any evidence file" />
            <button type="submit" className="secondary-button" disabled={busy !== "" || (!note.trim() && !file)}>{busy === "evidence" ? "Uploading…" : "Share evidence"}</button>
          </div>
        </form>
      )}
      <div className="feedback-thread">
        <h4>Supervisor feedback</h4>
        {session.feedback.map((feedback) => (
          <div className={feedback.authorId === user.id ? "feedback-entry own-feedback" : "feedback-entry"} key={feedback.id}>
            <strong>{feedback.authorName}{feedback.authorId === user.id ? " (you)" : ""}</strong>
            <p>{feedback.body}</p>
            <small>{new Date(feedback.createdAt).toLocaleString()}</small>
          </div>
        ))}
        {!session.feedback.length && <p className="activity-empty">A supervisor can leave feedback here.</p>}
        <form className="feedback-form" onSubmit={addFeedback}>
          <label className="sr-only" htmlFor={`feedback-${session.id}`}>Reply to this session</label>
          <textarea id={`feedback-${session.id}`} maxLength={2000} placeholder="Write supportive feedback…" value={feedbackBody} onChange={(event) => setFeedbackBody(event.target.value)} required />
          <button type="submit" className="quiet-button" disabled={busy !== "" || !feedbackBody.trim()}>{busy === "feedback" ? "Sending…" : "Send feedback"}</button>
        </form>
      </div>
      {error && <p className="form-error activity-error" role="alert">{error}</p>}
    </article>
  );
}

function Room({ roomId, view, onNavigate, user, socket, onBack, onEditProfile, preferences, onPreferencesChange, preferencesError }) {
  const [room, setRoom] = useState(null);
  const [goal, setGoal] = useState("");
  const [now, setNow] = useState(Date.now());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const [connected, setConnected] = useState(false);
  const [presentUserIds, setPresentUserIds] = useState([]);
  const [showFocusDetails, setShowFocusDetails] = useState(false);
  const [pendingBuildingId, setPendingBuildingId] = useState(null);
  const [celebratingBuildingId, setCelebratingBuildingId] = useState(null);
  const [pendingMilestone, setPendingMilestone] = useState(0);
  const [milestoneMessage, setMilestoneMessage] = useState("");
  const [audioError, setAudioError] = useState("");
  const [townView, setTownView] = useState("map");
  const [supervisedSessions, setSupervisedSessions] = useState([]);
  const [myCompletedSessions, setMyCompletedSessions] = useState([]);
  const [supervisorInviteToken, setSupervisorInviteToken] = useState("");
  const [activityError, setActivityError] = useState("");
  const roomRef = useRef(null);
  const preferencesRef = useRef(preferences);
  const onBackRef = useRef(onBack);
  preferencesRef.current = preferences;
  onBackRef.current = onBack;

  function acceptRoom(updatedRoom) {
    const previousRoom = roomRef.current;
    if (previousRoom) {
      const newBuilding = updatedRoom.buildings.find(
        (building) => !previousRoom.buildings.some((existing) => existing.id === building.id),
      );
      if (newBuilding && preferencesRef.current.buildingReveal) {
        setPendingBuildingId(newBuilding.id);
      }
      const previousMilestone = Math.floor(previousRoom.buildings.length / 5);
      const nextMilestone = Math.floor(updatedRoom.buildings.length / 5);
      if (nextMilestone > previousMilestone) setPendingMilestone(nextMilestone * 5);
    }
    roomRef.current = updatedRoom;
    setRoom(updatedRoom);
  }

  async function refreshSessionActivity() {
    const currentRoom = roomRef.current;
    if (!currentRoom) return;
    const supervisor = currentRoom.members.some((member) => member.id === user.id && member.role === "supervisor");
    try {
      const path = supervisor
        ? `/rooms/${roomId}/supervision`
        : `/rooms/${roomId}/my-sessions`;
      const { sessions } = await api(path);
      if (supervisor) {
        setSupervisedSessions(sessions);
        setMyCompletedSessions([]);
      } else {
        setMyCompletedSessions(sessions);
        setSupervisedSessions([]);
      }
      setActivityError("");
    } catch (requestError) {
      setActivityError(requestError.message);
    }
  }

  async function createSupervisorInvite() {
    setError("");
    try {
      const { inviteToken } = await api(`/rooms/${roomId}/supervisor-invites`, { method: "POST" });
      setSupervisorInviteToken(inviteToken);
      const inviteLink = `${window.location.origin}/?supervisorInvite=${encodeURIComponent(inviteToken)}`;
      try {
        await navigator.clipboard.writeText(inviteLink);
        setNotice("Supervisor invite link copied. It expires in 7 days.");
      } catch (copyError) {
        console.error("Could not copy the supervisor invite link.", copyError);
        setNotice("Supervisor invite created. Copy the link shown below; it expires in 7 days.");
      }
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function revokeSupervisorInvite() {
    setError("");
    try {
      await api(`/rooms/${roomId}/supervisor-invites`, { method: "DELETE" });
      setSupervisorInviteToken("");
      setNotice("The supervisor invite has been revoked.");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function removeSupervisor(supervisorId) {
    setError("");
    try {
      const { room: updatedRoom } = await api(`/rooms/${roomId}/supervisors/${supervisorId}`, { method: "DELETE" });
      acceptRoom(updatedRoom);
      setNotice("Supervisor access has been removed.");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const isFocusRunning = Boolean(room?.timer.isRunning && room.timer.mode === "focus");
  const isSupervisor = Boolean(room?.members.some((member) => member.id === user.id && member.role === "supervisor"));
  const isRoomOwner = Boolean(room && room.ownerId === user.id);
  const studyMembers = room?.members.filter((member) => member.role !== "supervisor") || [];
  const activitySessions = isSupervisor ? supervisedSessions : myCompletedSessions;
  const townUnlocks = getTownUnlocks(room?.buildings.length || 0);
  const townUnlockIds = new Set(townUnlocks.map((decoration) => decoration.id));
  const nextTownUnlock = getNextTownUnlock(room?.buildings.length || 0);
  const townSeason = getTownSeason();
  const quietFocus = !isSupervisor && isFocusRunning && !showFocusDetails;

  useEffect(() => {
    if (room) refreshSessionActivity();
  }, [room?.id, isSupervisor, user.id]);

  useEffect(() => {
    let active = true;
    api(`/rooms/${roomId}`)
      .then(({ room: loadedRoom }) => { if (active) acceptRoom(loadedRoom); })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [roomId]);

  useEffect(() => {
    if (!socket) return undefined;
    function receiveUpdate(updatedRoom) {
      if (updatedRoom.id === roomId) acceptRoom(updatedRoom);
    }
    function receivePresence(presence) {
      if (presence.roomId === roomId) setPresentUserIds(presence.userIds);
    }
    function receiveSessionActivity(activity) {
      if (activity.roomId === roomId) refreshSessionActivity();
    }
    function accessRevoked(payload) {
      if (payload.roomId !== roomId) return;
      setError("Your supervisor access to this room has been removed.");
      onBackRef.current();
    }
    function joinRoom() {
      setConnected(true);
      socket.emit("room:join", { roomId }, (result) => {
        if (result?.error) {
          setConnected(false);
          setError(result.error);
        }
      });
    }
    function disconnected() {
      setConnected(false);
    }
    socket.on("room:update", receiveUpdate);
    socket.on("room:presence", receivePresence);
    socket.on("session:activity", receiveSessionActivity);
    socket.on("room:access-revoked", accessRevoked);
    socket.on("connect", joinRoom);
    socket.on("disconnect", disconnected);
    socket.on("connect_error", disconnected);
    if (socket.connected) joinRoom();
    return () => {
      socket.off("room:update", receiveUpdate);
      socket.off("room:presence", receivePresence);
      socket.off("session:activity", receiveSessionActivity);
      socket.off("room:access-revoked", accessRevoked);
      socket.off("connect", joinRoom);
      socket.off("disconnect", disconnected);
      socket.off("connect_error", disconnected);
      socket.emit("room:leave", { roomId });
    };
  }, [roomId, socket]);

  useEffect(() => {
    if (!room?.timer.isRunning) return undefined;
    setNow(Date.now());
    const intervalId = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(intervalId);
  }, [room?.timer.endAt, room?.timer.isRunning]);

  useEffect(() => {
    setShowFocusDetails(false);
  }, [room?.timer.cycleId]);

  useEffect(() => {
    if (!pendingBuildingId || isFocusRunning) return undefined;
    if (preferences.reducedMotion || !preferences.buildingReveal) {
      setPendingBuildingId(null);
      return undefined;
    }
    setCelebratingBuildingId(pendingBuildingId);
    setPendingBuildingId(null);
    return undefined;
  }, [pendingBuildingId, isFocusRunning, preferences.buildingReveal, preferences.reducedMotion]);

  useEffect(() => {
    if (!celebratingBuildingId) return undefined;
    const timeoutId = window.setTimeout(() => setCelebratingBuildingId(null), 1400);
    return () => window.clearTimeout(timeoutId);
  }, [celebratingBuildingId]);

  useEffect(() => {
    if (!pendingMilestone || isFocusRunning) return undefined;
    setMilestoneMessage(`A lovely little milestone — ${pendingMilestone} buildings in your town!`);
    setPendingMilestone(0);
    const timeoutId = window.setTimeout(() => setMilestoneMessage(""), 3800);
    return () => window.clearTimeout(timeoutId);
  }, [pendingMilestone, isFocusRunning]);

  useEffect(() => {
    if (!preferences.ambientSound || !isFocusRunning) {
      setAudioError("");
      pauseAmbientAudio().catch((error) => {
        console.error("Could not pause the ambient sound.", error);
      });
      return undefined;
    }
    setAudioError("");
    playAmbientAudio().catch((error) => {
      console.error("Could not start the ambient sound.", error);
      setAudioError(error.message || "Ambient sound couldn't be started in this browser.");
    });
  }, [preferences.ambientSound, isFocusRunning]);

  useEffect(() => () => {
    pauseAmbientAudio().catch((error) => {
      console.error("Could not stop the ambient sound.", error);
    });
  }, []);

  const currentSessions = room?.sessions.filter((session) => session.cycleId === room.timer.cycleId) || [];
  const mySession = currentSessions.find((session) => session.userId === user.id);
  const pendingReviews = room?.sessions.filter(
    (session) => session.userId === user.id && session.reviewable && !session.reviewed && session.cycleId !== room.timer.cycleId,
  ) || [];
  useEffect(() => {
    setGoal(mySession?.goal || "");
  }, [room?.timer.cycleId, mySession?.id, mySession?.goal]);

  const remainingSeconds = useMemo(() => {
    if (!room) return 0;
    if (!room.timer.isRunning || !room.timer.endAt) return room.timer.remainingSeconds;
    return Math.max(0, Math.ceil((room.timer.endAt - now) / 1000));
  }, [now, room]);
  const duration = room?.timer.mode === "break" ? 5 * 60 : 25 * 60;
  const progress = duration ? Math.min(1, Math.max(0, remainingSeconds / duration)) : 0;

  async function runAction(key, path, body) {
    setError("");
    setNotice("");
    setBusy(key);
    try {
      const { room: updatedRoom } = await api(`/rooms/${roomId}${path}`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      acceptRoom(updatedRoom);
      return updatedRoom;
    } catch (requestError) {
      setError(requestError.message);
      return null;
    } finally {
      setBusy("");
    }
  }

  async function saveGoal(event) {
    event.preventDefault();
    const savedRoom = await runAction("goal", "/goal", { goal });
    if (savedRoom) setNotice("Goal saved for this session.");
  }

  async function markGoal(completed, cycleId = mySession?.cycleId) {
    const savedRoom = await runAction("complete", "/complete", { completed, cycleId });
    if (savedRoom) setNotice(completed ? "Lovely work — your town grew!" : "Thanks for checking in. There’s always another session.");
  }

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(room.inviteCode);
      setCopied(true);
      setNotice("Invite code copied. Send it to a friend!");
      window.setTimeout(() => setCopied(false), 1800);
    } catch (copyError) {
      console.error("Could not copy the invite code.", copyError);
      setError("Clipboard access isn't available. You can select and copy the invite code.");
    }
  }

  if (loading) return <main className="loading-screen"><p>Opening your room…</p></main>;
  if (!room) {
    return (
      <main className="app-shell">
        <header className="topbar"><a className="brand" href="/">⌂ <span>studyville</span></a></header>
        <section className="error-page"><span aria-hidden="true">🌧️</span><h1>Room unavailable</h1><p>{error || "That room couldn't be loaded."}</p><button className="primary-button" onClick={onBack}>Back to your rooms</button></section>
      </main>
    );
  }

  const isRunning = room.timer.isRunning;
  const isBreak = room.timer.mode === "break";
  const reviewed = mySession?.reviewed;

  return (
    <main className="app-shell room-shell" data-theme={preferences.theme} data-reduced-motion={preferences.reducedMotion}>
      <header className="topbar">
        <a className="brand" href="/" onClick={(event) => { event.preventDefault(); onBack(); }}><span className="brand-mark" aria-hidden="true">⌂</span><span>studyville</span></a>
        <div className="room-top-actions">
          <PreferencesMenu preferences={preferences} onChange={onPreferencesChange} error={preferencesError} />
          <span className={connected ? "connection-status connected" : "connection-status"}><span />{connected ? "Live with your room" : "Reconnecting…"}</span>
          <button type="button" className="account-chip account-button" onClick={onEditProfile} aria-label={`Edit profile for ${user.name}`}>
            <UserAvatar user={user} />
            <span>{user.name}</span>
            <span aria-hidden="true">⌄</span>
          </button>
        </div>
      </header>

      <section className="room-page">
        {view === "activity" ? (
          <section className="activity-page">
            <button className="back-link" onClick={() => onNavigate("room")}>← Back to room</button>
            <div className="activity-page-heading">
              <p className="eyebrow">{isSupervisor ? "SUPERVISOR VIEW" : "YOUR PROGRESS"}</p>
              <h1>Completed goals &amp; evidence</h1>
              <p>{isSupervisor ? "Review members’ completed goals, shared evidence, and leave supportive feedback." : "Share evidence of your completed goals and see supervisor feedback."}</p>
            </div>
            {activityError && <p className="form-error" role="alert">{activityError}</p>}
            <div className="activity-page-list">
              {activitySessions.map((session) => (
                <SessionDiscussion key={session.id} roomId={roomId} session={session} user={user} canAddEvidence={!isSupervisor} onRefresh={refreshSessionActivity} />
              ))}
              {!activitySessions.length && !activityError && (
                <div className="activity-page-empty"><span aria-hidden="true">🌱</span><h2>No completed goals yet</h2><p>{isSupervisor ? "Completed goals will appear here when members check in." : "Your completed goals will appear here after you finish and check in on a session."}</p></div>
              )}
            </div>
          </section>
        ) : (
        <>
        <button className="back-link" onClick={onBack}>← Your rooms</button>
        <div className="room-heading">
          <div><p className="eyebrow">{isSupervisor ? "SUPERVISOR VIEW" : "A SHARED LITTLE SPACE"}</p><h1>{room.name}</h1><p className="room-subtitle">{studyMembers.length} {studyMembers.length === 1 ? "person" : "people"} studying together{room.members.some((member) => member.role === "supervisor") ? ` · ${room.members.filter((member) => member.role === "supervisor").length} supervisor${room.members.filter((member) => member.role === "supervisor").length === 1 ? "" : "s"}` : ""}</p></div>
          <div className="room-heading-actions">
            <button type="button" className="activity-nav-button" onClick={() => onNavigate("activity")}>
              <span className="activity-nav-icon" aria-hidden="true">◉</span>
              <span><strong>Completed goals &amp; evidence</strong><small>{activitySessions.length} {activitySessions.length === 1 ? "goal" : "goals"} {isSupervisor ? "to review" : "completed"}</small></span>
              <span className="activity-nav-arrow" aria-hidden="true">↗</span>
            </button>
            {!isSupervisor && <div className="invite-panel"><div><span className="eyebrow">INVITE FRIENDS</span><strong>{room.inviteCode}</strong></div><button className="secondary-button copy-button" onClick={copyInvite}>{copied ? "Copied!" : "Copy code"}</button></div>}
          </div>
        </div>

        {isRoomOwner && (
          <section className="supervisor-access-panel">
            <div><p className="eyebrow">PARENT & TEACHER ACCESS</p><strong>Invite someone to supervise</strong><span>They can review completed goals and leave private feedback.</span></div>
            <div className="supervisor-access-actions">
              <button type="button" className="secondary-button" onClick={createSupervisorInvite}>Create invite link</button>
              <button type="button" className="quiet-button" onClick={revokeSupervisorInvite}>Revoke invite</button>
            </div>
            {supervisorInviteToken && <code className="supervisor-invite-link">{`${window.location.origin}/?supervisorInvite=${encodeURIComponent(supervisorInviteToken)}`}</code>}
            {room.members.filter((member) => member.role === "supervisor").map((supervisor) => (
              <div className="supervisor-access-member" key={supervisor.id}>
                <span>{supervisor.name} · supervisor</span>
                <button type="button" className="quiet-button" onClick={() => removeSupervisor(supervisor.id)}>Remove access</button>
              </div>
            ))}
          </section>
        )}

        <div className={quietFocus ? "presence-strip compact" : "presence-strip"} aria-label="Room presence">
          {room.members.map((member) => {
            const isPresent = presentUserIds.includes(member.id);
            const status = !isPresent ? "Away" : member.role === "supervisor" ? "Supervising" : isFocusRunning ? "Focusing" : isBreak ? "On break" : "Here";
            return (
              <div className={isPresent ? "presence-person present" : "presence-person"} key={member.id} title={`${member.name}: ${status}`}>
                <span className="presence-avatar">
                  <UserAvatar user={member} className="presence-avatar-image" />
                  <i />
                </span>
                {!quietFocus && <span className="presence-copy"><strong>{member.id === user.id ? `${member.name} (you)` : member.name}</strong><small>{status}</small></span>}
              </div>
            );
          })}
          <span className="presence-summary">
            {room.members.filter((member) => member.role !== "supervisor" && presentUserIds.includes(member.id)).length} here
            {isFocusRunning ? " · focusing" : isBreak ? " · on break" : ""}
            {room.members.filter((member) => member.role === "supervisor" && presentUserIds.includes(member.id)).length
              ? ` · ${room.members.filter((member) => member.role === "supervisor" && presentUserIds.includes(member.id)).length} supervising`
              : ""}
          </span>
        </div>

        {isFocusRunning && !isSupervisor && (
          <div className="focus-mode-bar">
            <span>{quietFocus ? "Quiet focus is on. Room activity is tucked away." : "Room details are visible during focus."}</span>
            <button type="button" className="text-button" onClick={() => setShowFocusDetails((current) => !current)}>
              {quietFocus ? "Show room details" : "Hide room details"}
            </button>
          </div>
        )}

        {milestoneMessage && <div className="milestone-toast" role="status"><span aria-hidden="true">🌼</span>{milestoneMessage}</div>}
        {error && <p className="form-error room-error" role="alert">{error}</p>}
        {notice && !error && <p className="inline-notice" role="status">{notice}</p>}

        <div className={`${quietFocus ? "room-layout quiet-focus" : "room-layout"}${isSupervisor ? " supervisor-view" : ""}`}>
          <section className="focus-panel">
            <div className="focus-panel-top">
              <div><p className="eyebrow">ROOM TIMER</p><h2>{isBreak ? "Rest & recharge" : "Focus together"}</h2></div>
              <span className="phase-pill">{isBreak ? "☕ Break · 5 min" : "✦ Focus · 25 min"}</span>
            </div>
            <div className="room-timer-wrap">
              <svg className="timer-ring" viewBox="0 0 260 260" role="img" aria-label={`${formatTime(remainingSeconds)} remaining`}>
                <circle className="ring-track" cx="130" cy="130" r="115" />
                <circle className="ring-progress" cx="130" cy="130" r="115" style={{ strokeDashoffset: `${2 * Math.PI * 115 * (1 - progress)}` }} />
              </svg>
              <div className="time-content">
                <span className="time-label">{isRunning ? (isBreak ? "TAKE A BREATHER" : "ROOM IN FOCUS") : "READY WHEN YOU ARE"}</span>
                <span className="time-value">{formatTime(remainingSeconds)}</span>
                <span className="time-subtitle">{isRunning ? "ends at " + new Date(room.timer.endAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "waiting for the room"}</span>
              </div>
            </div>
            <p className="timer-status">{isRunning ? (isBreak ? "A well-earned pause for everyone." : "Everyone’s here, doing their own thing.") : "Start when your room is ready."}</p>
            {isSupervisor ? (
              <p className="timer-footnote">You’re observing this shared timer. Members control the session.</p>
            ) : (
              <div className="room-timer-controls">
                <button className="primary-button" disabled={busy === "timer"} onClick={() => runAction("timer", "/timer", { action: isRunning ? "pause" : "start" })}>
                  <span aria-hidden="true">{isRunning ? "Ⅱ" : "▶"}</span>{busy === "timer" ? "Saving…" : isRunning ? "Pause for everyone" : "Start for everyone"}
                </button>
                <button className="reset-button" disabled={busy === "timer"} onClick={() => runAction("timer", "/timer", { action: "reset" })} aria-label="Reset to a new focus session" title="Reset to a new focus session">↻</button>
              </div>
            )}
            <p className="timer-footnote"><span aria-hidden="true">◷</span> The room shares one timer. You can join late and still catch up.</p>
            {audioError && <p className="audio-error" role="status">{audioError}</p>}
            {preferences.ambientSound && isFocusRunning && !audioError && <p className="ambient-label">Soft rain ambience is on</p>}
          </section>

          {isSupervisor ? (
            <section className="goal-panel supervisor-room-panel">
              <span className="panel-icon lavender" aria-hidden="true">◉</span>
              <p className="eyebrow">SUPERVISOR VIEW</p>
              <h2>Here to encourage</h2>
              <p>Members control their own study goals. Visit the review page to see completed goals, evidence, and leave feedback.</p>
              <button type="button" className="secondary-button" onClick={() => onNavigate("activity")}>Review completed goals</button>
            </section>
          ) : (
          <section className="goal-panel">
            <div className="panel-heading"><span className="panel-icon lavender">✦</span><div><p className="eyebrow">YOUR SESSION GOAL</p><h2>{isBreak ? "How did it go?" : "What will you work on?"}</h2></div></div>
            {pendingReviews.map((session) => (
              <div className="pending-review" key={session.id}>
                <div><p className="eyebrow">LAST SESSION CHECK-IN</p><strong>{session.goal}</strong></div>
                <div className="pending-review-actions">
                  <button className="primary-button" disabled={busy === "complete"} onClick={() => markGoal(true, session.cycleId)}>Finished</button>
                  <button className="quiet-button" disabled={busy === "complete"} onClick={() => markGoal(false, session.cycleId)}>Not yet</button>
                </div>
              </div>
            ))}
            {!isBreak ? (
              <form className="goal-form" onSubmit={saveGoal}>
                <label htmlFor="session-goal">One small thing you’d like to finish</label>
                <textarea id="session-goal" maxLength={160} placeholder="e.g. Read chapter 4 and jot down three notes" value={goal} onChange={(event) => setGoal(event.target.value)} required />
                <div className="goal-form-footer"><span>{goal.length}/160</span><button className="secondary-button" disabled={busy === "goal" || !goal.trim()}>{busy === "goal" ? "Saving…" : mySession ? "Update my goal" : "Save my goal"}</button></div>
              </form>
            ) : mySession ? (
              <div className="reflection-card">
                <p className="goal-quote">“{mySession.goal}”</p>
                {reviewed ? (
                  <p className={mySession.completed ? "completion-result done" : "completion-result"}>{mySession.completed ? "✓ Goal complete — a new building joined your town!" : "Checked in — your next session is a fresh start."}</p>
                ) : (
                  <div className="reflection-actions"><p>Did you finish what you set out to do?</p><button className="primary-button" disabled={busy === "complete"} onClick={() => markGoal(true)}>Yes, I did</button><button className="quiet-button" disabled={busy === "complete"} onClick={() => markGoal(false)}>Not this time</button></div>
                )}
              </div>
            ) : (
              <div className="goal-empty"><span aria-hidden="true">📝</span><p>Add your goal during the focus session. You can still cheer on your friends!</p></div>
            )}
            <div className="member-progress">
              <div className="member-progress-heading"><h3>In this session</h3><span>{currentSessions.length}/{studyMembers.length} goals</span></div>
              {studyMembers.map((member) => {
                const session = currentSessions.find((item) => item.userId === member.id);
                const message = !session ? "Choosing a goal" : session.reviewed ? (session.completed ? "Goal complete" : "Checked in") : isBreak ? "Ready to check in" : "Working on it";
                return <div className="member-row" key={member.id}><UserAvatar user={member} className="avatar soft-avatar" /><div className="member-row-copy"><strong>{member.id === user.id ? `${member.name} (you)` : member.name}</strong><span>{session?.goal || message}</span></div><span className={session?.completed ? "member-check complete" : "member-check"}>{session?.completed ? "✓" : session?.goal ? "·" : "…"}</span></div>;
              })}
            </div>
          </section>
          )}
        </div>

        {!quietFocus && <section className="town-panel">
          <div className="town-panel-heading">
            <div><p className="eyebrow">GROWING TOGETHER</p><h2>{room.name} town</h2><p>Every finished goal adds a new little building.</p></div>
            <div className="town-panel-actions">
              <div className="town-view-toggle" role="group" aria-label="Town view">
                <button type="button" className={townView === "live" ? "selected" : ""} aria-pressed={townView === "live"} onClick={() => setTownView("live")}>Live</button>
                <button type="button" className={townView === "map" ? "selected" : ""} aria-pressed={townView === "map"} onClick={() => setTownView("map")}>Map</button>
              </div>
              <div className="building-count"><strong>{room.buildings.length}</strong><span>{room.buildings.length === 1 ? "building" : "buildings"}</span></div>
            </div>
          </div>
          <div className="town-personalization" aria-label="Town decorations and next unlock">
            <div className="town-personalization-heading">
              <span className="eyebrow">PERSONAL TOUCHES</span>
              <span>{townSeason[0].toUpperCase() + townSeason.slice(1)} · {isRunning ? (isBreak ? "taking a break" : "in focus") : "at rest"}</span>
            </div>
            <div className="town-unlock-list">
              {townUnlocks.map((decoration) => (
                <span className="town-unlock-badge unlocked" key={decoration.id}><span aria-hidden="true">{decoration.icon}</span>{decoration.name}</span>
              ))}
              {nextTownUnlock ? (
                <span className="town-unlock-badge next-unlock"><span aria-hidden="true">{nextTownUnlock.icon}</span>{Math.max(1, nextTownUnlock.at - room.buildings.length)} more {nextTownUnlock.at - room.buildings.length === 1 ? "goal" : "goals"} for {nextTownUnlock.name}</span>
              ) : (
                <span className="town-unlock-badge next-unlock">All town decorations unlocked</span>
              )}
            </div>
          </div>
          {townView === "live" ? (
            <div className="live-town-scene" data-season={townSeason} data-phase={isRunning ? room.timer.mode : "ready"} role="group" aria-label={`Live view of ${room.name} town`}>
              <svg className="live-town-landscape" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
                <defs>
                  <linearGradient id="town-sky" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#86c3dc" /><stop offset=".48" stopColor="#d5e9df" /><stop offset=".76" stopColor="#f1dfbd" /><stop offset="1" stopColor="#bdd9ac" /></linearGradient>
                  <linearGradient id="town-hills-far" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#a8c9a5" /><stop offset="1" stopColor="#8eb991" /></linearGradient>
                  <linearGradient id="town-hills-mid" x1="0" x2=".8" y1="0" y2="1"><stop stopColor="#90bd8d" /><stop offset="1" stopColor="#73a978" /></linearGradient>
                  <linearGradient id="town-hills-near" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#79a978" /><stop offset="1" stopColor="#568764" /></linearGradient>
                  <linearGradient id="town-road" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#d9c6a4" /><stop offset="1" stopColor="#b69a72" /></linearGradient>
                  <radialGradient id="town-sunlight"><stop stopColor="#fff8d7" stopOpacity=".98" /><stop offset=".4" stopColor="#fff0bd" stopOpacity=".5" /><stop offset="1" stopColor="#fff2bf" stopOpacity="0" /></radialGradient>
                  <linearGradient id="town-haze" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#fff5df" stopOpacity="0" /><stop offset="1" stopColor="#fff1d2" stopOpacity=".2" /></linearGradient>
                </defs>
                <rect width="1200" height="420" fill="url(#town-sky)" />
                <circle cx="1010" cy="76" r="78" fill="url(#town-sunlight)" />
                <circle cx="1010" cy="76" r="31" fill="#ffe5a0" />
                <circle cx="1010" cy="76" r="23" fill="#fff2c4" opacity=".55" />
                <g className="landscape-mobile-only">
                  <circle cx="610" cy="76" r="70" fill="url(#town-sunlight)" />
                  <circle cx="610" cy="76" r="28" fill="#ffe5a0" />
                  <circle cx="610" cy="76" r="20" fill="#fff2c4" opacity=".55" />
                </g>
                <g className="landscape-cloud cloud-one" fill="#ffffffd6">
                  <ellipse cx="202" cy="84" rx="43" ry="13" /><circle cx="185" cy="74" r="18" /><circle cx="207" cy="66" r="23" /><circle cx="230" cy="77" r="17" />
                  <path d="M170 82q31 12 62 0" fill="none" stroke="#d7e9e9" strokeWidth="2" opacity=".75" />
                </g>
                <g className="landscape-cloud cloud-two" fill="#ffffffc9">
                  <ellipse cx="738" cy="123" rx="36" ry="11" /><circle cx="724" cy="115" r="15" /><circle cx="743" cy="108" r="19" /><circle cx="761" cy="118" r="14" />
                  <path d="M710 120q26 10 54 0" fill="none" stroke="#d7e9e9" strokeWidth="2" opacity=".7" />
                </g>
                <g className="landscape-cloud cloud-mobile landscape-mobile-only" fill="#ffffffd6">
                  <ellipse cx="525" cy="109" rx="33" ry="10" /><circle cx="512" cy="101" r="14" /><circle cx="530" cy="96" r="18" /><circle cx="547" cy="104" r="12" />
                </g>
                <g transform="translate(430 97)" fill="none" stroke="#527c83" strokeLinecap="round" strokeWidth="3">
                  <g className="landscape-bird">
                    <path d="M 0 12q10-11 20 0q10-11 20 0" />
                  </g>
                </g>
                <path d="M0 247c93-47 150-50 237-20 66 23 98-18 159-42 81-31 124 39 205 43 86 5 119-67 205-64 75 2 103 48 183 48 67 0 126-35 211 12v196H0z" fill="url(#town-hills-far)" />
                <path d="M0 286q150-66 293-11t294-8q146-55 281-3t332-13v169H0z" fill="url(#town-hills-mid)" />
                <path d="M0 333q171-61 343-20t323-11q175-50 325-1t209 18v101H0z" fill="url(#town-hills-near)" />
                <path d="M0 287q150-66 293-11t294-8q146-55 281-3t332-13" fill="none" stroke="#d8e6bf" strokeWidth="2" opacity=".58" />
                <path d="M0 334q171-61 343-20t323-11q175-50 325-1t209 18" fill="none" stroke="#b6d39c" strokeWidth="2" opacity=".5" />
                <g className="distant-homes" stroke="#8d9579" strokeLinejoin="round" strokeWidth="2">
                  <path d="M328 264h35v31h-35z" fill="#dec79e" /><path d="m324 266 22-18 22 18z" fill="#a96e5d" />
                  <path d="M337 277h7v10h-7zM350 273h7v8h-7z" fill="#b9d8d5" strokeWidth="1" />
                  <path d="M855 251h44v37h-44z" fill="#e5d4ad" /><path d="m850 253 27-21 27 21z" fill="#89916e" />
                  <path d="M864 266h9v12h-9zM881 260h9v10h-9z" fill="#b9d8d5" strokeWidth="1" />
                  <path d="M902 267h27v24h-27z" fill="#d7b994" /><path d="m899 269 17-14 17 14z" fill="#9b685a" />
                  <path d="M909 278h7v9h-7z" fill="#b9d8d5" strokeWidth="1" />
                </g>
                <path d="M675 210C627 225 583 244 575 262c-10 21 35 38 50 59 15 21-29 59-133 99l123 0c72-50 90-82 65-108-18-19-48-33-42-52 5-17 44-36 80-44z" transform="translate(0 6)" fill="#405d45" opacity=".2" />
                <path d="M675 210C627 225 583 244 575 262c-10 21 35 38 50 59 15 21-29 59-133 99l123 0c72-50 90-82 65-108-18-19-48-33-42-52 5-17 44-36 80-44z" fill="url(#town-road)" stroke="#a88e6b" strokeWidth="2" strokeLinejoin="round" />
                <path d="M697 213C660 225 604 246 586 262c-18 17 36 38 64 58 28 20-44 62-96 100" fill="none" stroke="#f3e5c7" strokeWidth="2.5" strokeDasharray="6 12" strokeLinecap="round" opacity=".82" />
                <path d="M0 150h1200v270H0z" fill="url(#town-haze)" />
                <g className="landscape-tree tree-one">
                  <path d="M92 310v37" stroke="#715846" strokeWidth="8" strokeLinecap="round" />
                  <circle cx="92" cy="291" r="25" fill="#537d59" /><circle cx="76" cy="303" r="17" fill="#679365" /><circle cx="108" cy="305" r="18" fill="#78a56e" /><circle cx="92" cy="278" r="17" fill="#709d69" />
                  <circle cx="84" cy="286" r="5" fill="#9cbd78" opacity=".8" /><circle cx="103" cy="298" r="6" fill="#93b975" opacity=".7" />
                </g>
                <g className="landscape-tree tree-two">
                  <path d="M1092 296v44" stroke="#715846" strokeWidth="9" strokeLinecap="round" />
                  <circle cx="1092" cy="275" r="29" fill="#4d7955" /><circle cx="1072" cy="290" r="20" fill="#679365" /><circle cx="1115" cy="291" r="20" fill="#79a66d" /><circle cx="1092" cy="259" r="19" fill="#709d69" />
                  <circle cx="1082" cy="270" r="6" fill="#9cbd78" opacity=".8" /><circle cx="1104" cy="285" r="7" fill="#93b975" opacity=".7" />
                </g>
                <g className="landscape-tree tree-three">
                  <path d="M245 333v28" stroke="#715846" strokeWidth="6" strokeLinecap="round" />
                  <circle cx="245" cy="317" r="18" fill="#4d7955" /><circle cx="233" cy="327" r="12" fill="#699566" /><circle cx="258" cy="328" r="13" fill="#79a66d" />
                </g>
                <g className="landscape-tree tree-mobile landscape-mobile-only">
                  <path d="M610 309v38" stroke="#715846" strokeWidth="8" strokeLinecap="round" />
                  <circle cx="610" cy="289" r="24" fill="#4d7955" /><circle cx="594" cy="301" r="16" fill="#699566" /><circle cx="627" cy="301" r="17" fill="#79a66d" /><circle cx="610" cy="276" r="15" fill="#8caf6f" />
                </g>
                {townUnlockIds.has("path") && (
                  <g className="landscape-unlocked-path">
                    <path d="M624 270c-11 20 39 40 61 55 18 13 3 35-20 54" fill="none" stroke="#76674d" strokeWidth="9" strokeLinecap="round" opacity=".38" />
                    <path d="M624 270c-11 20 39 40 61 55 18 13 3 35-20 54" fill="none" stroke="#eadfc8" strokeWidth="6" strokeDasharray="1 12" strokeLinecap="round" />
                  </g>
                )}
                {townUnlockIds.has("lanterns") && (
                  <g className="landscape-town-lanterns">
                    {[420, 765].map((x) => (
                      <g key={x} transform={`translate(${x} 334)`}>
                        <path d="M0 0v19m-5-19h10" stroke="#715846" strokeWidth="2" strokeLinecap="round" />
                        <path d="M-4-7h8l2 7h-12z" fill="#9b7453" />
                        <rect x="-3" y="-6" width="6" height="7" rx="2" fill="#f3d989" className="town-lantern-light" />
                      </g>
                    ))}
                  </g>
                )}
                {townUnlockIds.has("fountain") && (
                  <g className="landscape-town-fountain" transform="translate(960 354)">
                    <ellipse cx="0" cy="12" rx="25" ry="7" fill="#587765" opacity=".42" />
                    <path d="M-21 2h42l-5 9h-32z" fill="#a8bab1" stroke="#718a7e" strokeWidth="2" />
                    <path d="M0 2c-8-10 8-10 0-19m-10 12c-5-6 4-7 1-12m19 12c5-6-4-7-1-12" fill="none" stroke="#bfe7e7" strokeWidth="2" strokeLinecap="round" />
                  </g>
                )}
                {townUnlockIds.has("garden") && <g className="landscape-flowerbed" strokeLinecap="round">
                  <path d="M135 367v-13m0 13 10-10m-10 7-9-8M886 356v-14m0 14 9-9m-9 5-9-8M1033 385v-14m0 14 9-8m-9 5-8-7" fill="none" stroke="#678f5d" strokeWidth="2" />
                  <circle cx="135" cy="352" r="3" fill="#f3d288" /><circle cx="145" cy="354" r="3" fill="#f0a98d" /><circle cx="126" cy="351" r="3" fill="#f5eee0" />
                  <circle cx="886" cy="339" r="3" fill="#f0a98d" /><circle cx="895" cy="341" r="3" fill="#f3d288" /><circle cx="877" cy="338" r="3" fill="#f5eee0" />
                  <circle cx="1033" cy="368" r="3" fill="#f5eee0" /><circle cx="1042" cy="371" r="3" fill="#f3d288" /><circle cx="1025" cy="367" r="3" fill="#f0a98d" />
                </g>}
              </svg>
              <div className={`town-season-effects season-${townSeason}`} aria-hidden="true">
                {Array.from({ length: 5 }, (_, index) => <span key={index}>{townSeason === "spring" ? "✿" : townSeason === "summer" ? "✦" : townSeason === "autumn" ? "🍂" : "❄"}</span>)}
              </div>
              {townUnlockIds.has("garden") && <div className="live-garden-label" aria-hidden="true">✿ wildflowers ✿</div>}
              {room.buildings.length ? (
                <div className="live-town-buildings" role="list" aria-label={`${room.buildings.length} town buildings`}>
                  {room.buildings.map((building) => (
                    <div className={celebratingBuildingId === building.id ? "live-town-building new-building" : "live-town-building"} key={building.id} role="listitem" title={`${building.userName} finished a goal`}>
                      <LiveBuildingArt emoji={building.emoji} />
                      <small>{building.userName}</small>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="live-town-first-seed">
                  <svg className="live-town-seed-art" viewBox="0 0 70 88" aria-hidden="true" focusable="false">
                    <ellipse cx="35" cy="81" rx="23" ry="5" fill="#3c654a30" />
                    <path d="M35 78V36" fill="none" stroke="#688c57" strokeWidth="4" strokeLinecap="round" />
                    <path d="M34 59C17 59 12 47 14 39c13-2 23 5 23 19M36 47c2-16 13-21 22-18 1 12-6 21-22 22" fill="#82ae68" stroke="#5d8852" strokeWidth="2" strokeLinejoin="round" />
                    <path d="M19 48 32 57m19-20-13 12" stroke="#b7d58d" strokeWidth="2" strokeLinecap="round" />
                    <path d="M35 78c-7-8-6-15 0-19 6 4 7 11 0 19" fill="#b79968" />
                  </svg>
                  <p>Your first finished session will plant the seed of this town.</p>
                </div>
              )}
            </div>
          ) : room.buildings.length ? (
            <div className="town-grid" data-season={townSeason} data-phase={isRunning ? room.timer.mode : "ready"} aria-label={`${room.buildings.length} buildings in the town`}>
              {townUnlockIds.has("path") && <svg className="map-stone-path" viewBox="0 0 1000 240" preserveAspectRatio="none" aria-hidden="true"><path d="M90 212C280 180 230 123 440 142s210 70 470-15" fill="none" stroke="#887454" strokeWidth="18" strokeLinecap="round" opacity=".3" /><path d="M90 212C280 180 230 123 440 142s210 70 470-15" fill="none" stroke="#e5d7bd" strokeWidth="12" strokeDasharray="2 18" strokeLinecap="round" /></svg>}
              {townUnlockIds.has("garden") && <span className="map-town-garden" aria-hidden="true">🌼 🌷 ✿</span>}
              {townUnlockIds.has("lanterns") && <span className="map-town-lanterns" aria-hidden="true">🏮</span>}
              {townUnlockIds.has("fountain") && <span className="map-town-fountain" aria-hidden="true">⛲</span>}
              {room.buildings.map((building) => <div className={celebratingBuildingId === building.id ? "town-item new-building" : "town-item"} key={building.id} title={`${building.userName} finished a goal`}><span aria-hidden="true">{building.emoji}</span><small>{building.userName}</small></div>)}
              <div className="town-landmark" aria-hidden="true">🌳</div>
            </div>
          ) : (
            <div className="town-empty"><span aria-hidden="true">🌱</span><p>Your first finished session will plant the seed of this town.</p></div>
          )}
        </section>}
        </>
        )}
      </section>
      <footer className="footer"><span>Small steps make lovely things.</span><span>StudyVille <span aria-hidden="true">✿</span> made for showing up</span></footer>
    </main>
  );
}

export default Room;
