import Room from "./models/Room.js";
import Session from "./models/Session.js";
import User from "./models/User.js";

export async function findMemberRoom(roomId, userId) {
  return Room.findOne({ _id: roomId, "members.user": userId });
}

export async function makeRoomView(room) {
  const memberIds = room.members.map((member) => member.user);
  const [users, sessions] = await Promise.all([
    User.find({ _id: { $in: memberIds } }).select("name updatedAt +avatarStorageName"),
    Session.find({
      room: room._id,
      $or: [
        { cycleId: room.timer.cycleId },
        { reviewable: true, reviewed: false },
      ],
    }).sort({ date: -1 }).limit(200),
  ]);
  const namesById = new Map(users.map((user) => [String(user._id), user.name]));
  const avatarsById = new Map(users.map((user) => [
    String(user._id),
    user.avatarStorageName ? `/api/profile/avatar/${user._id}?v=${user.updatedAt?.getTime() || ""}` : null,
  ]));

  return {
    id: String(room._id),
    name: room.name,
    inviteCode: room.inviteCode,
    ownerId: String(room.owner),
    members: room.members.map((member) => ({
      id: String(member.user),
      name: namesById.get(String(member.user)) || "Study friend",
      avatarUrl: avatarsById.get(String(member.user)) || null,
      role: member.role || "member",
      joinedAt: member.joinedAt,
    })),
    timer: {
      mode: room.timer.mode,
      isRunning: room.timer.isRunning,
      endAt: room.timer.endAt ? room.timer.endAt.getTime() : null,
      remainingSeconds: room.timer.remainingSeconds,
      cycleId: room.timer.cycleId,
    },
    sessions: sessions.map((session) => ({
      id: String(session._id),
      userId: String(session.user),
      userName: namesById.get(String(session.user)) || "Study friend",
      cycleId: session.cycleId,
      goal: session.goal,
      completed: session.completed,
      reviewed: session.reviewed,
      reviewable: session.reviewable,
      date: session.date,
    })),
    buildings: room.buildings.map((building) => ({
      id: String(building.session),
      userId: String(building.user),
      userName: namesById.get(String(building.user)) || "Study friend",
      emoji: building.emoji,
      createdAt: building.createdAt,
    })),
  };
}
