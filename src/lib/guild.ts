import { sql } from '@vercel/postgres';
import { db } from '@/lib/db';

type Contribution = {
  userId: number;
  type: string;
  points: number;
  sourceType: string;
  sourceId: string | number;
  metadata?: Record<string, unknown>;
};

export type GuildRank = {
  name: string;
  level: number;
  next: number | null;
  progress: number;
};

export function guildRank(points: number): GuildRank {
  const ranks = [
    [0, 'Recruit'],
    [50, 'Initiate'],
    [150, 'Guildmate'],
    [400, 'Veteran'],
    [900, 'Champion'],
    [1800, 'Guild Guardian'],
  ] as const;
  let level = 0;
  for (let index = 0; index < ranks.length; index += 1) {
    if (points >= ranks[index][0]) level = index;
  }
  const next = ranks[level + 1]?.[0] ?? null;
  const base = ranks[level][0];
  return {
    name: ranks[level][1],
    level: level + 1,
    next,
    progress: next ? Math.round(((points - base) / (next - base)) * 100) : 100,
  };
}

export async function recordGuildContribution(input: Contribution) {
  if (!Number.isInteger(input.userId) || input.points < 0) {
    throw new Error('Invalid guild contribution');
  }
  const result = await sql`
    INSERT INTO guild_contributions (
      user_id, contribution_type, points, source_type, source_id, metadata
    ) VALUES (
      ${input.userId}, ${input.type}, ${input.points},
      ${input.sourceType}, ${String(input.sourceId)}, ${JSON.stringify(input.metadata || {})}::jsonb
    )
    ON CONFLICT (user_id, contribution_type, source_type, source_id)
    DO NOTHING
    RETURNING id
  `;
  if (result.rows.length === 0) return false;

  await sql`
    INSERT INTO guild_quest_progress (
      user_id, quest_id, period_start, current_count, completed_at, updated_at
    )
    SELECT
      ${input.userId},
      q.id,
      CASE q.cadence
        WHEN 'one_time' THEN DATE '1970-01-01'
        WHEN 'weekly' THEN date_trunc('week', CURRENT_DATE)::date
        ELSE CURRENT_DATE
      END,
      1,
      CASE WHEN q.target_count <= 1 THEN CURRENT_TIMESTAMP ELSE NULL END,
      CURRENT_TIMESTAMP
    FROM guild_quests q
    WHERE q.active = true AND q.contribution_type = ${input.type}
    ON CONFLICT (user_id, quest_id, period_start)
    DO UPDATE SET
      current_count = LEAST(
        guild_quest_progress.current_count + 1,
        (SELECT target_count FROM guild_quests WHERE id = guild_quest_progress.quest_id)
      ),
      completed_at = CASE
        WHEN guild_quest_progress.completed_at IS NOT NULL THEN guild_quest_progress.completed_at
        WHEN guild_quest_progress.current_count + 1 >=
          (SELECT target_count FROM guild_quests WHERE id = guild_quest_progress.quest_id)
        THEN CURRENT_TIMESTAMP
        ELSE NULL
      END,
      updated_at = CURRENT_TIMESTAMP
  `;

  await unlockGuildAchievements(input.userId);
  return true;
}

export async function unlockGuildAchievements(userId: number) {
  const unlocked = await sql`
    INSERT INTO guild_user_achievements (user_id, achievement_key)
    SELECT ${userId}, a.key
    FROM guild_achievements a
    WHERE a.active = true
      AND (
        SELECT COUNT(*)
        FROM guild_contributions gc
        WHERE gc.user_id = ${userId}
          AND gc.contribution_type = a.required_contribution
      ) >= a.required_count
    ON CONFLICT (user_id, achievement_key) DO NOTHING
    RETURNING achievement_key
  `;
  for (const achievement of unlocked.rows) {
    const preference = await sql`
      SELECT notify_on_guild_rank
      FROM notification_preferences
      WHERE user_id = ${userId}
      LIMIT 1
    `;
    if (preference.rows[0]?.notify_on_guild_rank === false) continue;
    const details = await sql`
      SELECT name, icon, reward_title
      FROM guild_achievements
      WHERE key = ${achievement.achievement_key}
      LIMIT 1
    `;
    await db.createNotification({
      userId,
      type: 'system_update',
      title: `Guild achievement unlocked: ${details.rows[0]?.name || achievement.achievement_key}`,
      message: details.rows[0]?.reward_title
        ? `You earned the "${details.rows[0].reward_title}" guild title.`
        : 'Your guild contribution has been recognized.',
      actionUrl: '/community',
      actionText: 'View Guild Hall',
      metadata: { achievementKey: achievement.achievement_key },
      priority: 'normal',
    });
  }
}

export async function getGuildProfile(userId: number) {
  const [summary, achievements, quests, recent] = await Promise.all([
    sql`
      SELECT
        COALESCE(SUM(points), 0)::int AS points,
        COUNT(*)::int AS contributions,
        COUNT(*) FILTER (WHERE created_at >= CURRENT_DATE - INTERVAL '7 days')::int AS weekly_contributions
      FROM guild_contributions
      WHERE user_id = ${userId}
    `,
    sql`
      SELECT a.key, a.name, a.description, a.icon, a.category, a.reward_title, ua.earned_at, ua.equipped
      FROM guild_user_achievements ua
      JOIN guild_achievements a ON a.key = ua.achievement_key
      WHERE ua.user_id = ${userId}
      ORDER BY ua.earned_at DESC
    `,
    sql`
      SELECT
        q.id, q.key, q.name, q.description, q.icon, q.target_count,
        q.reward_points, q.reward_badge, q.cadence, q.sort_order,
        COALESCE(p.current_count, 0)::int AS current_count,
        p.completed_at, p.reward_claimed_at
      FROM guild_quests q
      LEFT JOIN guild_quest_progress p
        ON p.quest_id = q.id
       AND p.user_id = ${userId}
       AND p.period_start = CASE q.cadence
         WHEN 'one_time' THEN DATE '1970-01-01'
         WHEN 'weekly' THEN date_trunc('week', CURRENT_DATE)::date
         ELSE CURRENT_DATE
       END
      WHERE q.active = true
      ORDER BY q.sort_order, q.id
    `,
    sql`
      SELECT contribution_type, points, source_type, source_id, metadata, created_at
      FROM guild_contributions
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
      LIMIT 20
    `,
  ]);
  const row = summary.rows[0] || {};
  const points = Number(row.points || 0);
  return {
    points,
    contributions: Number(row.contributions || 0),
    weeklyContributions: Number(row.weekly_contributions || 0),
    rank: guildRank(points),
    achievements: achievements.rows,
    quests: quests.rows,
    recent: recent.rows,
  };
}

export async function claimQuestReward(userId: number, questId: number) {
  const result = await sql`
    SELECT
      q.reward_points, q.reward_badge, p.id AS progress_id, p.reward_claimed_at
    FROM guild_quest_progress p
    JOIN guild_quests q ON q.id = p.quest_id
    WHERE p.user_id = ${userId}
      AND p.quest_id = ${questId}
      AND p.completed_at IS NOT NULL
    ORDER BY p.period_start DESC
    LIMIT 1
  `;
  const row = result.rows[0];
  if (!row || row.reward_claimed_at) return false;
  await sql`
    UPDATE guild_quest_progress
    SET reward_claimed_at = CURRENT_TIMESTAMP
    WHERE id = ${row.progress_id}
  `;
  if (Number(row.reward_points) > 0) {
    await recordGuildContribution({
      userId,
      type: 'quest_reward',
      points: Number(row.reward_points),
      sourceType: 'quest_progress',
      sourceId: Number(row.progress_id),
    });
  }
  if (row.reward_badge) {
    await sql`
      INSERT INTO guild_user_achievements (user_id, achievement_key)
      VALUES (${userId}, ${row.reward_badge})
      ON CONFLICT (user_id, achievement_key) DO NOTHING
    `;
  }
  return true;
}

export async function getGuildDashboard(userId: number) {
  const profile = await getGuildProfile(userId);
  const [events, parties, recent, leaderboard] = await Promise.all([
    sql`
      SELECT e.*,
        COUNT(r.id) FILTER (WHERE r.status IN ('going', 'attended'))::int AS attendee_count,
        MAX(CASE WHEN r.user_id = ${userId} THEN r.status ELSE NULL END) AS my_status
      FROM guild_events e
      LEFT JOIN guild_event_rsvps r ON r.event_id = e.id
      WHERE e.status = 'published' AND e.starts_at >= CURRENT_TIMESTAMP - INTERVAL '1 day'
      GROUP BY e.id
      ORDER BY e.starts_at
      LIMIT 8
    `,
    sql`
      SELECT
        p.id, p.slug, p.name, p.description, p.category, p.icon, p.visibility,
        COUNT(m.id) FILTER (WHERE m.status = 'active')::int AS member_count,
        MAX(CASE WHEN m.user_id = ${userId} THEN m.status ELSE NULL END) AS my_status
      FROM guild_parties p
      LEFT JOIN guild_party_members m ON m.party_id = p.id
      WHERE p.archived_at IS NULL
      GROUP BY p.id
      ORDER BY member_count DESC, p.created_at DESC
      LIMIT 12
    `,
    sql`
      SELECT
        gc.id, gc.user_id, gc.contribution_type, gc.points, gc.created_at,
        u.username, u.avatar
      FROM guild_contributions gc
      JOIN users u ON u.id = gc.user_id
      ORDER BY gc.created_at DESC
      LIMIT 30
    `,
    sql`
      SELECT
        gc.user_id, u.username, u.avatar, COALESCE(SUM(gc.points), 0)::int AS points
      FROM guild_contributions gc
      JOIN users u ON u.id = gc.user_id
      GROUP BY gc.user_id, u.username, u.avatar
      ORDER BY points DESC
      LIMIT 10
    `,
  ]);
  return {
    profile,
    events: events.rows,
    parties: parties.rows,
    activity: recent.rows,
    leaderboard: leaderboard.rows,
  };
}
