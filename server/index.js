import "dotenv/config";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { access, readFile, unlink as unlinkFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { parseCookie } from "cookie";
import express from "express";
import multer from "multer";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { Server } from "socket.io";
import { clearAuthCookie, COOKIE_NAME, requireAuth, setAuthCookie, signToken, verifyToken } from "./auth.js";
import Room from "./models/Room.js";
import SessionEvidence from "./models/SessionEvidence.js";
import SessionFeedback from "./models/SessionFeedback.js";
import Session from "./models/Session.js";
import User from "./models/User.js";
import { findMemberRoom, makeRoomView } from "./room-view.js";
import { detectAvatarContentType } from "./avatar.js";
import { canAccessCompletedSession, roleInRoom } from "./permissions.js";
import { advanceTimer, BREAK_SECONDS, createTimer, FOCUS_SECONDS } from "./timer.js";

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be set to at least 32 characters. Copy .env.example to .env and replace it.");
}

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const scheduledTimers = new Map();
const port = Number(process.env.PORT || 3001);
const root = path.dirname(fileURLToPath(import.meta.url));
const buildingEmojis = ["🏠", "📚", "🏡", "🏫", "🏘️", "🏛️"];
const evidenceStorageDir = path.resolve(process.env.EVIDENCE_STORAGE_DIR || path.join(root, "data", "evidence"));
const avatarStorageDir = path.resolve(process.env.AVATAR_STORAGE_DIR || path.join(root, "data", "avatars"));
const maxEvidenceFileSize = 25 * 1024 * 1024;
const maxAvatarFileSize = 5 * 1024 * 1024;
const avatarMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
mkdirSync(evidenceStorageDir, { recursive: true });
mkdirSync(avatarStorageDir, { recursive: true });

const evidenceUpload = multer({
  storage: multer.diskStorage({
    destination: evidenceStorageDir,
    filename: (_req, _file, callback) => callback(null, randomUUID()),
  }),
  limits: { fileSize: maxEvidenceFileSize, files: 1, fields: 1, fieldSize: 16 * 1024, parts: 2 },
});
const avatarUpload = multer({
  storage: multer.diskStorage({
    destination: avatarStorageDir,
    filename: (_req, _file, callback) => callback(null, randomUUID()),
  }),
  limits: { fileSize: maxAvatarFileSize, files: 1, fields: 2, fieldSize: 1024, parts: 3 },
  fileFilter: (_req, file, callback) => {
    if (avatarMimeTypes.has(file.mimetype)) return callback(null, true);
    return callback(Object.assign(new Error("Profile pictures must be PNG, JPEG, or WebP images."), { status: 400 }));
  },
});

app.disable("x-powered-by");
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "default-src": ["'self'"],
        "script-src": ["'self'"],
        "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        "font-src": ["'self'", "https://fonts.gstatic.com"],
        "img-src": ["'self'", "data:"],
        "connect-src": ["'self'", "ws:", "wss:"],
      },
    },
  }),
);
app.use(express.json({ limit: "10kb" }));
app.use((req, _res, next) => {
  req.cookies = parseCookie(req.headers.cookie || "");
  next();
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many sign-in attempts. Please wait a little and try again." },
});
const inviteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many invite-code attempts. Please wait a little and try again." },
});
const evidenceLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many evidence uploads. Please wait a little and try again." },
});
const feedbackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many feedback messages. Please wait a little and try again." },
});
const avatarLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many profile picture uploads. Please wait a little and try again." },
});

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function toUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarStorageName ? `/api/profile/avatar/${user._id}?v=${user.updatedAt?.getTime() || ""}` : null,
  };
}

async function getRoomForParticipant(roomId, userId, res) {
  if (!mongoose.isValidObjectId(roomId)) {
    res.status(404).json({ error: "That room could not be found." });
    return null;
  }
  const room = await Room.findOne({ _id: roomId, "members.user": userId });
  if (!room) {
    res.status(404).json({ error: "That room could not be found, or you do not have access." });
    return null;
  }
  return room;
}

async function getRoomForMember(roomId, userId, res) {
  const room = await getRoomForParticipant(roomId, userId, res);
  if (room && roleInRoom(room, userId) !== "member") {
    res.status(403).json({ error: "Only study-room members can do that." });
    return null;
  }
  return room;
}

async function getRoomForOwner(roomId, userId, res) {
  const room = await getRoomForMember(roomId, userId, res);
  if (room && String(room.owner) !== String(userId)) {
    res.status(403).json({ error: "Only the room owner can manage supervisor access." });
    return null;
  }
  return room;
}

async function publishRoom(room) {
  io.to(String(room._id)).emit("room:update", await makeRoomView(room));
}

function publishSessionActivity(room, sessionUserId) {
  const payload = { roomId: String(room._id) };
  io.to(`user:${String(sessionUserId)}`).emit("session:activity", payload);
  io.to(`supervisors:${String(room._id)}`).emit("session:activity", payload);
}

function hashInvite(token) {
  return createHash("sha256").update(token).digest("hex");
}

function safeOriginalFilename(value) {
  const basename = String(value || "evidence").split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return (basename || "evidence").slice(0, 180);
}

function contentDispositionFilename(value) {
  const filename = safeOriginalFilename(value);
  const fallback = filename.replace(/[^\x20-\x7e]|["\\;]/g, "_");
  const encoded = encodeURIComponent(filename).replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

function makeEvidenceView(evidence, roomId) {
  return {
    id: String(evidence._id),
    userId: String(evidence.user),
    note: evidence.note,
    originalName: evidence.originalName,
    contentType: evidence.contentType,
    size: evidence.size,
    createdAt: evidence.createdAt,
    fileUrl: evidence.storageName ? `/api/rooms/${roomId}/evidence/${evidence._id}/file` : null,
  };
}

async function makeSessionActivityView(sessions, roomId) {
  const sessionIds = sessions.map((session) => session._id);
  if (!sessionIds.length) return [];
  const [evidence, feedback] = await Promise.all([
    SessionEvidence.find({ session: { $in: sessionIds } }).select("+storageName").sort({ createdAt: 1 }),
    SessionFeedback.find({ session: { $in: sessionIds } }).sort({ createdAt: 1 }),
  ]);
  const authorIds = [...new Set([
    ...sessions.map((session) => String(session.user)),
    ...feedback.map((item) => String(item.author)),
  ])];
  const authors = await User.find({ _id: { $in: authorIds } }).select("name");
  const namesById = new Map(authors.map((author) => [String(author._id), author.name]));
  const evidenceBySession = new Map();
  const feedbackBySession = new Map();
  for (const item of evidence) {
    const key = String(item.session);
    if (!evidenceBySession.has(key)) evidenceBySession.set(key, []);
    evidenceBySession.get(key).push(makeEvidenceView(item, roomId));
  }
  for (const item of feedback) {
    const key = String(item.session);
    if (!feedbackBySession.has(key)) feedbackBySession.set(key, []);
    feedbackBySession.get(key).push({
      id: String(item._id),
      authorId: String(item.author),
      authorName: namesById.get(String(item.author)) || "Study friend",
      body: item.body,
      createdAt: item.createdAt,
    });
  }
  return sessions.map((session) => ({
    id: String(session._id),
    userId: String(session.user),
    userName: namesById.get(String(session.user)) || "Study friend",
    goal: session.goal,
    completed: session.completed,
    reviewed: session.reviewed,
    date: session.date,
    completedAt: session.completedAt,
    evidence: evidenceBySession.get(String(session._id)) || [],
    feedback: feedbackBySession.get(String(session._id)) || [],
  }));
}

async function publishPresence(roomId) {
  const sockets = await io.in(String(roomId)).fetchSockets();
  const userIds = [...new Set(sockets.map((socket) => String(socket.data.userId)))];
  io.to(String(roomId)).emit("room:presence", { roomId: String(roomId), userIds });
}

async function makeCycleReviewable(roomId, cycleId) {
  await Session.updateMany(
    { room: roomId, cycleId, reviewed: false },
    { $set: { reviewable: true } },
  );
}

function scheduleRoomTimer(room) {
  const roomId = String(room._id);
  const previous = scheduledTimers.get(roomId);
  if (previous) clearTimeout(previous);

  if (!room.timer.isRunning || !room.timer.endAt) {
    scheduledTimers.delete(roomId);
    return;
  }

  const delay = Math.max(0, room.timer.endAt.getTime() - Date.now());
  const timeout = setTimeout(async () => {
    scheduledTimers.delete(roomId);
    try {
      const currentRoom = await Room.findById(roomId);
      if (!currentRoom) return;
      const previousMode = currentRoom.timer.mode;
      const previousCycleId = currentRoom.timer.cycleId;
      const advanced = advanceTimer(currentRoom.timer);
      if (advanced) await currentRoom.save();
      scheduleRoomTimer(currentRoom);
      if (advanced && previousMode === "focus") {
        await makeCycleReviewable(currentRoom._id, previousCycleId);
      }
      if (advanced) await publishRoom(currentRoom);
    } catch (error) {
      console.error(`Could not advance the timer for room ${roomId}.`, error);
    }
  }, delay);
  scheduledTimers.set(roomId, timeout);
}

async function synchronizeTimer(room) {
  const previousMode = room.timer.mode;
  const previousCycleId = room.timer.cycleId;
  const advanced = advanceTimer(room.timer);
  if (advanced) await room.save();
  scheduleRoomTimer(room);
  if (advanced) {
    await makeCycleReviewable(room._id, previousCycleId);
  } else if (room.timer.mode === "break") {
    await makeCycleReviewable(room._id, room.timer.cycleId);
  }
  if (advanced) await publishRoom(room);
}

async function ensureBuilding(room, session) {
  const sessionId = String(session._id);
  if (room.buildings.some((building) => String(building.session) === sessionId)) return;
  const emoji = buildingEmojis[room.buildings.length % buildingEmojis.length];
  await Room.updateOne(
    { _id: room._id, "buildings.session": { $ne: session._id } },
    { $push: { buildings: { session: session._id, user: session.user, emoji } } },
  );
}

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.post(
  "/api/auth/register",
  authLimiter,
  asyncRoute(async (req, res) => {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!name || name.length > 40) return res.status(400).json({ error: "Name must be between 1 and 40 characters." });
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Enter a valid email address." });
    }
    if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({ error: "Password must be at least 8 characters and no more than 72 bytes." });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, passwordHash });
    setAuthCookie(res, signToken(user._id));
    return res.status(201).json({ user: toUser(user) });
  }),
);

app.post(
  "/api/auth/login",
  authLimiter,
  asyncRoute(async (req, res) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const user = await User.findOne({ email }).select("+passwordHash +avatarStorageName");
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: "Email or password is not correct." });
    }
    setAuthCookie(res, signToken(user._id));
    return res.json({ user: toUser(user) });
  }),
);

app.post("/api/auth/logout", (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

app.get(
  "/api/auth/me",
  requireAuth,
  asyncRoute(async (req, res) => {
    const user = await User.findById(req.userId).select("name email updatedAt +avatarStorageName");
    if (!user) return res.status(401).json({ error: "Please sign in to continue." });
    return res.json({ user: toUser(user) });
  }),
);

app.use("/api", requireAuth);

app.put(
  "/api/profile",
  avatarLimiter,
  avatarUpload.single("avatar"),
  asyncRoute(async (req, res) => {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!name || name.length > 40) {
      if (req.file) await unlinkFile(req.file.path);
      return res.status(400).json({ error: "Name must be between 1 and 40 characters." });
    }

    if (req.file) {
      const signatureType = detectAvatarContentType(await readFile(req.file.path));
      if (signatureType !== req.file.mimetype) {
        await unlinkFile(req.file.path);
        return res.status(400).json({ error: "That file is not a supported PNG, JPEG, or WebP image." });
      }
    }

    const user = await User.findById(req.userId).select("+avatarStorageName +avatarContentType");
    if (!user) {
      if (req.file) await unlinkFile(req.file.path);
      return res.status(401).json({ error: "Please sign in to continue." });
    }

    const previousAvatar = user.avatarStorageName;
    user.name = name;
    if (req.file) {
      user.avatarStorageName = req.file.filename;
      user.avatarContentType = req.file.mimetype;
    } else if (req.body?.removeAvatar === "true") {
      user.avatarStorageName = null;
      user.avatarContentType = null;
    }
    try {
      await user.save();
    } catch (error) {
      if (req.file) {
        await unlinkFile(req.file.path).catch((cleanupError) => {
          console.error("Could not remove profile picture after a save failure.", cleanupError);
        });
      }
      throw error;
    }

    if (previousAvatar && previousAvatar !== user.avatarStorageName) {
      await unlinkFile(path.join(avatarStorageDir, previousAvatar)).catch((error) => {
        if (error.code !== "ENOENT") throw error;
      });
    }
    const rooms = await Room.find({ "members.user": user._id });
    await Promise.all(rooms.map(publishRoom));
    return res.json({ user: toUser(user) });
  }),
);

app.get(
  "/api/profile/avatar/:userId",
  asyncRoute(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.userId)) {
      return res.status(404).json({ error: "That profile picture could not be found." });
    }
    const user = await User.findById(req.params.userId).select("+avatarStorageName +avatarContentType");
    if (
      !user
      || !user.avatarStorageName
      || !/^[\da-f-]{36}$/i.test(user.avatarStorageName)
      || !avatarMimeTypes.has(user.avatarContentType)
    ) {
      return res.status(404).json({ error: "That profile picture could not be found." });
    }
    if (String(user._id) !== String(req.userId)) {
      const sharedRoom = await Room.exists({
        $and: [
          { members: { $elemMatch: { user: req.userId } } },
          { members: { $elemMatch: { user: user._id } } },
        ],
      });
      if (!sharedRoom) return res.status(404).json({ error: "That profile picture could not be found." });
    }

    const filePath = path.join(avatarStorageDir, user.avatarStorageName);
    await access(filePath).catch(() => {
      throw Object.assign(new Error("That profile picture is missing from private storage."), { status: 404 });
    });
    return res.sendFile(filePath, {
      headers: {
        "Content-Type": user.avatarContentType,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }),
);

app.get(
  "/api/rooms",
  asyncRoute(async (req, res) => {
    const rooms = await Room.find({ "members.user": req.userId }).sort({ updatedAt: -1 });
    for (const room of rooms) {
      await synchronizeTimer(room);
    }
    return res.json({ rooms: await Promise.all(rooms.map(makeRoomView)) });
  }),
);

app.post(
  "/api/rooms",
  asyncRoute(async (req, res) => {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!name || name.length > 40) return res.status(400).json({ error: "Room name must be between 1 and 40 characters." });

    let room;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const inviteCode = randomBytes(4).toString("hex").toUpperCase();
      try {
        room = await Room.create({
          name,
          inviteCode,
          owner: req.userId,
          members: [{ user: req.userId }],
          timer: createTimer(),
        });
        break;
      } catch (error) {
        if (error?.code !== 11000) throw error;
      }
    }
    if (!room) return res.status(503).json({ error: "Could not create an invite code. Please try again." });
    scheduleRoomTimer(room);
    return res.status(201).json({ room: await makeRoomView(room) });
  }),
);

app.post(
  "/api/rooms/join",
  inviteLimiter,
  asyncRoute(async (req, res) => {
    const inviteCode = typeof req.body?.inviteCode === "string" ? req.body.inviteCode.trim().toUpperCase() : "";
    if (!/^[A-F0-9]{8}$/.test(inviteCode)) {
      return res.status(400).json({ error: "Invite codes are 8 characters long." });
    }
    const found = await Room.findOne({ inviteCode });
    if (!found) return res.status(404).json({ error: "No room matches that invite code." });
    let room = await Room.findOneAndUpdate(
      { _id: found._id, "members.user": { $ne: req.userId } },
      { $push: { members: { user: req.userId } } },
      { returnDocument: "after" },
    );
    if (!room) room = await Room.findOne({ _id: found._id, "members.user": req.userId });
    if (!room) return res.status(409).json({ error: "Could not join that room. Please try again." });
    await synchronizeTimer(room);
    await publishRoom(room);
    return res.json({ room: await makeRoomView(room) });
  }),
);

app.post(
  "/api/rooms/:roomId/supervisor-invites",
  asyncRoute(async (req, res) => {
    const room = await getRoomForOwner(req.params.roomId, req.userId, res);
    if (!room) return;
    const token = randomBytes(32).toString("base64url");
    room.supervisorInviteHash = hashInvite(token);
    room.supervisorInviteExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await room.save();
    return res.status(201).json({ inviteToken: token, expiresAt: room.supervisorInviteExpiresAt });
  }),
);

app.delete(
  "/api/rooms/:roomId/supervisor-invites",
  asyncRoute(async (req, res) => {
    const room = await getRoomForOwner(req.params.roomId, req.userId, res);
    if (!room) return;
    room.supervisorInviteHash = null;
    room.supervisorInviteExpiresAt = null;
    await room.save();
    return res.json({ ok: true });
  }),
);

app.post(
  "/api/rooms/join-supervisor",
  inviteLimiter,
  asyncRoute(async (req, res) => {
    const token = typeof req.body?.inviteToken === "string" ? req.body.inviteToken.trim() : "";
    if (!/^[\w-]{40,50}$/.test(token)) {
      return res.status(400).json({ error: "Enter a valid supervisor invite link." });
    }
    const room = await Room.findOne({
      supervisorInviteHash: hashInvite(token),
      supervisorInviteExpiresAt: { $gt: new Date() },
    }).select("+supervisorInviteHash");
    if (!room) return res.status(404).json({ error: "That supervisor invite is invalid or has expired." });
    if (String(room.owner) === String(req.userId)) {
      return res.status(409).json({ error: "The room owner already has access to this room." });
    }

    const existing = room.members.find((member) => String(member.user) === String(req.userId));
    if (existing) {
      existing.role = "supervisor";
    } else {
      room.members.push({ user: req.userId, role: "supervisor" });
    }
    await room.save();
    await synchronizeTimer(room);
    await publishRoom(room);
    return res.json({ room: await makeRoomView(room) });
  }),
);

app.delete(
  "/api/rooms/:roomId/supervisors/:userId",
  asyncRoute(async (req, res) => {
    const room = await getRoomForOwner(req.params.roomId, req.userId, res);
    if (!room) return;
    if (!mongoose.isValidObjectId(req.params.userId)) {
      return res.status(400).json({ error: "That supervisor could not be found." });
    }
    const supervisor = room.members.find(
      (member) => String(member.user) === req.params.userId && roleInRoom(room, member.user) === "supervisor",
    );
    if (!supervisor) return res.status(404).json({ error: "That supervisor could not be found." });
    room.members.pull({ user: req.params.userId, role: "supervisor" });
    await room.save();
    for (const socket of await io.in(String(room._id)).fetchSockets()) {
      if (String(socket.data.userId) === req.params.userId) {
        socket.emit("room:access-revoked", { roomId: String(room._id) });
        await socket.leave(String(room._id));
        await socket.leave(`supervisors:${String(room._id)}`);
        socket.data.joinedRooms?.delete(String(room._id));
      }
    }
    await publishRoom(room);
    await publishPresence(room._id);
    return res.json({ room: await makeRoomView(room) });
  }),
);

app.get(
  "/api/rooms/:roomId",
  asyncRoute(async (req, res) => {
    const room = await getRoomForParticipant(req.params.roomId, req.userId, res);
    if (!room) return;
    await synchronizeTimer(room);
    return res.json({ room: await makeRoomView(room) });
  }),
);

app.get(
  "/api/rooms/:roomId/supervision",
  asyncRoute(async (req, res) => {
    const room = await getRoomForParticipant(req.params.roomId, req.userId, res);
    if (!room) return;
    if (roleInRoom(room, req.userId) !== "supervisor") {
      return res.status(403).json({ error: "Supervisor access is required." });
    }
    const sessions = await Session.find({ room: room._id, reviewed: true, completed: true })
      .sort({ completedAt: -1, date: -1 })
      .limit(100);
    return res.json({ sessions: await makeSessionActivityView(sessions, room._id) });
  }),
);

app.get(
  "/api/rooms/:roomId/my-sessions",
  asyncRoute(async (req, res) => {
    const room = await getRoomForMember(req.params.roomId, req.userId, res);
    if (!room) return;
    const sessions = await Session.find({ room: room._id, user: req.userId, reviewed: true, completed: true })
      .sort({ completedAt: -1, date: -1 })
      .limit(50);
    return res.json({ sessions: await makeSessionActivityView(sessions, room._id) });
  }),
);

async function findAccessibleSession(room, sessionId, userId, res) {
  if (!mongoose.isValidObjectId(sessionId)) {
    res.status(404).json({ error: "That session could not be found." });
    return null;
  }
  const session = await Session.findOne({ _id: sessionId, room: room._id, reviewed: true, completed: true });
  if (!session) {
    res.status(404).json({ error: "That completed session could not be found." });
    return null;
  }
  if (!canAccessCompletedSession(roleInRoom(room, userId), userId, session)) {
    res.status(404).json({ error: "That completed session could not be found." });
    return null;
  }
  return session;
}

app.get(
  "/api/rooms/:roomId/sessions/:sessionId/discussion",
  asyncRoute(async (req, res) => {
    const room = await getRoomForParticipant(req.params.roomId, req.userId, res);
    if (!room) return;
    const session = await findAccessibleSession(room, req.params.sessionId, req.userId, res);
    if (!session) return;
    const [activity] = await makeSessionActivityView([session], room._id);
    return res.json({ session: activity });
  }),
);

app.post(
  "/api/rooms/:roomId/sessions/:sessionId/evidence",
  evidenceLimiter,
  asyncRoute(async (req, res, next) => {
    const room = await getRoomForMember(req.params.roomId, req.userId, res);
    if (!room) return;
    const session = await findAccessibleSession(room, req.params.sessionId, req.userId, res);
    if (!session) return;
    if (String(session.user) !== String(req.userId)) {
      return res.status(403).json({ error: "You can only add evidence to your own goal." });
    }
    req.sessionRoom = room;
    req.evidenceSession = session;
    next();
  }),
  evidenceUpload.single("file"),
  asyncRoute(async (req, res) => {
    const note = typeof req.body?.note === "string" ? req.body.note.trim() : "";
    if (note.length > 2000) {
      if (req.file) await unlinkFile(req.file.path).catch((error) => console.error("Could not remove rejected evidence upload.", error));
      return res.status(400).json({ error: "Evidence notes must be 2000 characters or fewer." });
    }
    if (!note && !req.file) {
      return res.status(400).json({ error: "Add an evidence note or attach a file." });
    }
    let evidence;
    try {
      evidence = await SessionEvidence.create({
        room: req.sessionRoom._id,
        session: req.evidenceSession._id,
        user: req.userId,
        note,
        originalName: req.file ? safeOriginalFilename(req.file.originalname) : "",
        storageName: req.file?.filename || null,
        contentType: req.file?.mimetype || "",
        size: req.file?.size || 0,
      });
    } catch (error) {
      if (req.file) await unlinkFile(req.file.path).catch((cleanupError) => console.error("Could not remove evidence after a save failure.", cleanupError));
      throw error;
    }
    publishSessionActivity(req.sessionRoom, req.userId);
    return res.status(201).json({ evidence: makeEvidenceView(evidence, req.sessionRoom._id) });
  }),
);

app.delete(
  "/api/rooms/:roomId/evidence/:evidenceId",
  asyncRoute(async (req, res) => {
    const room = await getRoomForMember(req.params.roomId, req.userId, res);
    if (!room) return;
    if (!mongoose.isValidObjectId(req.params.evidenceId)) {
      return res.status(404).json({ error: "That evidence item could not be found." });
    }
    const evidence = await SessionEvidence.findOne({
      _id: req.params.evidenceId,
      room: room._id,
      user: req.userId,
    }).select("+storageName");
    if (!evidence) return res.status(404).json({ error: "That evidence item could not be found." });
    if (evidence.storageName) {
      const filePath = path.join(evidenceStorageDir, evidence.storageName);
      await unlinkFile(filePath).catch((error) => {
        if (error.code !== "ENOENT") throw error;
      });
    }
    await evidence.deleteOne();
    publishSessionActivity(room, req.userId);
    return res.json({ ok: true });
  }),
);

app.get(
  "/api/rooms/:roomId/evidence/:evidenceId/file",
  asyncRoute(async (req, res, next) => {
    const room = await getRoomForParticipant(req.params.roomId, req.userId, res);
    if (!room) return;
    if (!mongoose.isValidObjectId(req.params.evidenceId)) {
      return res.status(404).json({ error: "That evidence file could not be found." });
    }
    const evidence = await SessionEvidence.findOne({ _id: req.params.evidenceId, room: room._id })
      .select("+storageName");
    if (!evidence?.storageName) return res.status(404).json({ error: "That evidence file could not be found." });
    const session = await Session.findOne({ _id: evidence.session, room: room._id });
    if (!session || (roleInRoom(room, req.userId) !== "supervisor" && String(session.user) !== String(req.userId))) {
      return res.status(404).json({ error: "That evidence file could not be found." });
    }
    const filePath = path.join(evidenceStorageDir, evidence.storageName);
    if (!/^[\da-f-]{36}$/i.test(evidence.storageName)) {
      return res.status(404).json({ error: "That evidence file could not be found." });
    }
    await access(filePath).catch(() => {
      throw Object.assign(new Error("That evidence file is missing from private storage."), { status: 404 });
    });
    return res.sendFile(filePath, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": contentDispositionFilename(evidence.originalName),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    }, (error) => {
      if (error && !res.headersSent) return next(error);
      return undefined;
    });
  }),
);

app.post(
  "/api/rooms/:roomId/sessions/:sessionId/feedback",
  feedbackLimiter,
  asyncRoute(async (req, res) => {
    const room = await getRoomForParticipant(req.params.roomId, req.userId, res);
    if (!room) return;
    const session = await findAccessibleSession(room, req.params.sessionId, req.userId, res);
    if (!session) return;
    const body = typeof req.body?.body === "string" ? req.body.body.trim() : "";
    if (!body || body.length > 2000) {
      return res.status(400).json({ error: "Feedback must be between 1 and 2000 characters." });
    }
    const feedback = await SessionFeedback.create({
      room: room._id,
      session: session._id,
      author: req.userId,
      body,
    });
    publishSessionActivity(room, session.user);
    return res.status(201).json({
      feedback: {
        id: String(feedback._id),
        authorId: String(req.userId),
        authorName: (await User.findById(req.userId).select("name"))?.name || "Study friend",
        body: feedback.body,
        createdAt: feedback.createdAt,
      },
    });
  }),
);

app.post(
  "/api/rooms/:roomId/timer",
  asyncRoute(async (req, res) => {
    const room = await getRoomForMember(req.params.roomId, req.userId, res);
    if (!room) return;
    await synchronizeTimer(room);
    const action = req.body?.action;

    if (action === "start") {
      if (!room.timer.isRunning) {
        if (room.timer.remainingSeconds <= 0) {
          room.timer.remainingSeconds = room.timer.mode === "focus" ? FOCUS_SECONDS : BREAK_SECONDS;
        }
        room.timer.endAt = new Date(Date.now() + room.timer.remainingSeconds * 1000);
        room.timer.isRunning = true;
      }
    } else if (action === "pause") {
      if (room.timer.isRunning) {
        room.timer.remainingSeconds = Math.max(
          0,
          Math.ceil((room.timer.endAt.getTime() - Date.now()) / 1000),
        );
        room.timer.endAt = null;
        room.timer.isRunning = false;
      }
    } else if (action === "reset") {
      room.timer.mode = "focus";
      room.timer.isRunning = false;
      room.timer.endAt = null;
      room.timer.remainingSeconds = FOCUS_SECONDS;
      room.timer.cycleId = randomUUID();
    } else {
      return res.status(400).json({ error: "Choose start, pause, or reset." });
    }

    await room.save();
    scheduleRoomTimer(room);
    await publishRoom(room);
    return res.json({ room: await makeRoomView(room) });
  }),
);

app.post(
  "/api/rooms/:roomId/goal",
  asyncRoute(async (req, res) => {
    const room = await getRoomForMember(req.params.roomId, req.userId, res);
    if (!room) return;
    await synchronizeTimer(room);
    if (room.timer.mode !== "focus") {
      return res.status(409).json({ error: "Goals can be changed during the focus part of a session." });
    }
    const goal = typeof req.body?.goal === "string" ? req.body.goal.trim() : "";
    if (!goal || goal.length > 160) {
      return res.status(400).json({ error: "Your goal must be between 1 and 160 characters." });
    }

    await Session.findOneAndUpdate(
      { room: room._id, user: req.userId, cycleId: room.timer.cycleId },
      { $set: { goal }, $setOnInsert: { reviewed: false, completed: false, date: new Date() } },
      { returnDocument: "after", upsert: true, runValidators: true },
    );
    await publishRoom(room);
    return res.json({ room: await makeRoomView(room) });
  }),
);

app.post(
  "/api/rooms/:roomId/complete",
  asyncRoute(async (req, res) => {
    const room = await getRoomForMember(req.params.roomId, req.userId, res);
    if (!room) return;
    await synchronizeTimer(room);
    if (typeof req.body?.completed !== "boolean") {
      return res.status(400).json({ error: "Choose whether you finished your goal." });
    }
    const cycleId = typeof req.body?.cycleId === "string" ? req.body.cycleId : room.timer.cycleId;
    const session = await Session.findOne({ room: room._id, user: req.userId, cycleId });
    if (!session) return res.status(409).json({ error: "Add a goal for this session first." });
    if (session.reviewed && session.completed !== req.body.completed) {
      return res.status(409).json({ error: "Your result for this session has already been saved." });
    }
    if (!session.reviewed && !session.reviewable) {
      return res.status(409).json({ error: "You can mark your goal after the focus timer ends." });
    }
    if (!session.reviewed) {
      session.reviewed = true;
      session.completed = req.body.completed;
      session.completedAt = new Date();
      await session.save();
    }
    if (session.completed) await ensureBuilding(room, session);

    const updatedRoom = await Room.findById(room._id);
    await publishRoom(updatedRoom);
    publishSessionActivity(updatedRoom, session.user);
    return res.json({ room: await makeRoomView(updatedRoom) });
  }),
);

app.use("/api", (_req, res) => res.status(404).json({ error: "That API route could not be found." }));

app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
    const maxSize = error.field === "avatar" ? maxAvatarFileSize : maxEvidenceFileSize;
    const fileType = error.field === "avatar" ? "Profile pictures" : "Evidence files";
    return res.status(413).json({ error: `${fileType} must be no larger than ${maxSize / (1024 * 1024)} MB.` });
    }
    return res.status(400).json({ error: "The file upload could not be accepted." });
  }
  if (Number.isInteger(error.status) && error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ error: error.message });
  }
  if (error?.code === 11000) return res.status(409).json({ error: "That email address is already registered." });
  if (error?.name === "ValidationError") return res.status(400).json({ error: "Please check the submitted information." });
  if (error?.type === "entity.parse.failed") return res.status(400).json({ error: "The request body must be valid JSON." });
  console.error("Request failed.", error);
  return res.status(500).json({ error: "Something went wrong. Please try again." });
});

if (process.env.NODE_ENV === "production") {
  const dist = path.resolve(root, "..", "dist");
  app.use(express.static(dist));
  app.get(/.*/, (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

io.use((socket, next) => {
  try {
    const cookies = parseCookie(socket.handshake.headers.cookie || "");
    socket.data.userId = verifyToken(cookies[COOKIE_NAME]);
    return next();
  } catch {
    return next(new Error("Please sign in to connect."));
  }
});

io.on("connection", (socket) => {
  socket.join(`user:${String(socket.data.userId)}`);
  socket.on("room:join", async (payload, acknowledge) => {
    try {
      const roomId = typeof payload?.roomId === "string" ? payload.roomId : "";
      if (!mongoose.isValidObjectId(roomId)) throw new Error("That room could not be found.");
      const room = await findMemberRoom(roomId, socket.data.userId);
      if (!room) throw new Error("That room could not be found, or you are not a member.");
      await synchronizeTimer(room);
      await socket.join(String(room._id));
      if (roleInRoom(room, socket.data.userId) === "supervisor") {
        await socket.join(`supervisors:${String(room._id)}`);
      }
      if (!socket.data.joinedRooms) socket.data.joinedRooms = new Set();
      socket.data.joinedRooms.add(String(room._id));
      socket.emit("room:update", await makeRoomView(room));
      await publishPresence(room._id);
      if (typeof acknowledge === "function") acknowledge({ ok: true });
    } catch (error) {
      if (typeof acknowledge === "function") acknowledge({ error: error.message });
    }
  });

  socket.on("room:leave", async (payload) => {
    const roomId = typeof payload?.roomId === "string" ? payload.roomId : "";
    if (!mongoose.isValidObjectId(roomId)) return;
    try {
      await socket.leave(roomId);
      await socket.leave(`supervisors:${roomId}`);
      socket.data.joinedRooms?.delete(roomId);
      await publishPresence(roomId);
    } catch (error) {
      console.error(`Could not update presence for room ${roomId}.`, error);
    }
  });

  socket.on("disconnect", () => {
    for (const roomId of socket.data.joinedRooms || []) {
      publishPresence(roomId).catch((error) => console.error(`Could not publish presence for room ${roomId}.`, error));
    }
  });
});

async function start() {
  await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/studyville");
  await Promise.all([
    User.init(),
    Room.init(),
    Session.init(),
    SessionEvidence.init(),
    SessionFeedback.init(),
  ]);
  const runningRooms = await Room.find({ "timer.isRunning": true });
  for (const room of runningRooms) {
    const previousMode = room.timer.mode;
    const previousCycleId = room.timer.cycleId;
    if (advanceTimer(room.timer)) await room.save();
    scheduleRoomTimer(room);
    if (previousMode === "break") {
      await makeCycleReviewable(room._id, previousCycleId);
    }
  }
  const breakRooms = await Room.find({ "timer.mode": "break" }).select("_id timer.cycleId");
  for (const room of breakRooms) await makeCycleReviewable(room._id, room.timer.cycleId);
  server.listen(port, () => console.log(`StudyVille API and Socket.IO listening on http://localhost:${port}`));
}

start().catch((error) => {
  console.error("StudyVille could not connect to MongoDB or start.", error);
  process.exitCode = 1;
});
