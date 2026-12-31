export function canUseDirectTierChange(targetTier: unknown, stripeSubscriptionId: unknown): boolean {
  return targetTier === 'Initiate' && !stripeSubscriptionId;
}

export function isConversationMember(
  userId: number,
  user1Id: number,
  user2Id: number
): boolean {
  return userId === Number(user1Id) || userId === Number(user2Id);
}

export function canActOnMessageRequest(
  actorId: number,
  participantIds: [number, number],
  initiatedBy: number | null,
  status: string
): boolean {
  return (
    status === 'pending' &&
    initiatedBy !== null &&
    initiatedBy !== actorId &&
    isConversationMember(actorId, participantIds[0], participantIds[1])
  );
}

interface Reaction {
  emoji: string;
  users: number[];
}

export function toggleMessageReaction(
  currentReactions: unknown,
  userId: number,
  emoji: string
): Reaction[] {
  const reactions: Reaction[] = Array.isArray(currentReactions)
    ? currentReactions.map((reaction) => ({
        emoji: String(reaction?.emoji || ''),
        users: Array.isArray(reaction?.users)
          ? reaction.users.map(Number).filter(Number.isInteger)
          : [],
      }))
    : [];

  const existing = reactions.find((reaction) => reaction.emoji === emoji);
  if (!existing) {
    return [...reactions, { emoji, users: [userId] }];
  }

  const hasReacted = existing.users.includes(userId);
  const updated = {
    ...existing,
    users: hasReacted
      ? existing.users.filter((id) => id !== userId)
      : [...existing.users, userId],
  };

  return reactions
    .map((reaction) => reaction === existing ? updated : reaction)
    .filter((reaction) => reaction.users.length > 0);
}
