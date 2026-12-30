export function roleInRoom(room, userId) {
  const member = room.members.find((entry) => String(entry.user) === String(userId));
  return member ? member.role || "member" : undefined;
}

export function canAccessCompletedSession(role, userId, session) {
  if (!session.reviewed || !session.completed) return false;
  return role === "supervisor" || String(session.user) === String(userId);
}
