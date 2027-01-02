import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { getSessionFromRequest } from '@/lib/session';
import { isRateLimited, getClientIp } from '@/lib/rateLimit';
import { db } from '@/lib/db';
import {
  claimQuestReward,
  getGuildDashboard,
  getGuildProfile,
  recordGuildContribution,
} from '@/lib/guild';

const text = (value: unknown, max: number) => String(value || '').trim().slice(0, max);
const identifier = (value: unknown) => Number.parseInt(String(value), 10);
const safeWebUrl = (value: unknown) => {
  const candidate = text(value, 1000);
  if (!candidate) return '';
  try {
    const url = new URL(candidate);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : '';
  } catch {
    return '';
  }
};

async function partyMembership(partyId: number, userId: number) {
  const result = await sql`
    SELECT pm.*, p.visibility, p.created_by
    FROM guild_party_members pm
    JOIN guild_parties p ON p.id = pm.party_id
    WHERE pm.party_id = ${partyId} AND pm.user_id = ${userId}
    LIMIT 1
  `;
  return result.rows[0] || null;
}

async function getParties(userId: number) {
  const result = await sql`
    SELECT
      p.*,
      COUNT(m.id) FILTER (WHERE m.status = 'active')::int AS member_count,
      MAX(CASE WHEN m.user_id = ${userId} THEN m.status ELSE NULL END) AS my_status
    FROM guild_parties p
    LEFT JOIN guild_party_members m ON m.party_id = p.id
    WHERE p.archived_at IS NULL
      AND (p.visibility = 'public' OR EXISTS (
        SELECT 1 FROM guild_party_members own
        WHERE own.party_id = p.id AND own.user_id = ${userId}
      ))
    GROUP BY p.id
    ORDER BY member_count DESC, p.created_at DESC
  `;
  return result.rows;
}

async function getParty(partyId: number, userId: number) {
  const party = await sql`
    SELECT
      p.*,
      COUNT(m.id) FILTER (WHERE m.status = 'active')::int AS member_count
    FROM guild_parties p
    LEFT JOIN guild_party_members m ON m.party_id = p.id
    WHERE p.id = ${partyId} AND p.archived_at IS NULL
    GROUP BY p.id
    LIMIT 1
  `;
  if (!party.rows[0]) return null;
  const membership = await partyMembership(partyId, userId);
  if (party.rows[0].visibility === 'private' && membership?.status !== 'active') return null;
  const [members, posts] = await Promise.all([
    sql`
      SELECT pm.user_id, pm.role, pm.status, u.username, u.avatar
      FROM guild_party_members pm
      JOIN users u ON u.id = pm.user_id
      WHERE pm.party_id = ${partyId} AND pm.status <> 'banned'
      ORDER BY CASE pm.role WHEN 'owner' THEN 0 WHEN 'coordinator' THEN 1 ELSE 2 END, pm.joined_at
    `,
    membership?.status === 'active'
      ? sql`
          SELECT p.id, p.user_id, p.content, p.pinned, p.created_at, u.username, u.avatar
          FROM guild_party_posts p
          JOIN users u ON u.id = p.user_id
          WHERE p.party_id = ${partyId}
          ORDER BY p.pinned DESC, p.created_at DESC
          LIMIT 100
        `
      : Promise.resolve({ rows: [] }),
  ]);
  return { ...party.rows[0], membership: membership || null, members: members.rows, posts: posts.rows };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getSessionFromRequest(req);
  if (!session?.userId) return res.status(401).json({ error: 'Sign in to enter the Guild Hall' });
  const path = (Array.isArray(req.query.path) ? req.query.path : [req.query.path]).filter(Boolean).map(String);

  try {
    if (req.method === 'GET') {
      if (path[0] === 'dashboard') return res.status(200).json(await getGuildDashboard(session.userId));
      if (path[0] === 'profile') {
        const userId = path[1] ? identifier(path[1]) : session.userId;
        if (!Number.isInteger(userId)) return res.status(400).json({ error: 'Invalid member' });
        return res.status(200).json({ profile: await getGuildProfile(userId) });
      }
      if (path[0] === 'parties') {
        if (path[1]) {
          const party = await getParty(identifier(path[1]), session.userId);
          return party
            ? res.status(200).json({ party })
            : res.status(404).json({ error: 'Party not found' });
        }
        return res.status(200).json({ parties: await getParties(session.userId) });
      }
      if (path[0] === 'events') {
        const events = await sql`
          SELECT e.*,
            COUNT(r.id) FILTER (WHERE r.status IN ('going', 'attended'))::int AS attendee_count,
            MAX(CASE WHEN r.user_id = ${session.userId} THEN r.status ELSE NULL END) AS my_status,
            COALESCE(json_agg(
              DISTINCT jsonb_build_object('userId', r.user_id, 'username', u.username, 'status', r.status)
            ) FILTER (WHERE r.user_id IS NOT NULL AND r.status IN ('going', 'attended')), '[]'::json) AS attendees
          FROM guild_events e
          LEFT JOIN guild_event_rsvps r ON r.event_id = e.id
          LEFT JOIN users u ON u.id = r.user_id
          WHERE e.status IN ('published', 'completed')
          GROUP BY e.id
          ORDER BY e.starts_at ASC
          LIMIT 100
        `;
        return res.status(200).json({ events: events.rows });
      }
      if (path[0] === 'mentors') {
        const mentors = await sql`
          SELECT
            gm.*, u.username, u.avatar,
            COUNT(m.id) FILTER (WHERE m.status = 'active')::int AS active_mentees,
            MAX(CASE WHEN m.mentee_id = ${session.userId} THEN m.status ELSE NULL END) AS my_status
          FROM guild_mentors gm
          JOIN users u ON u.id = gm.user_id
          LEFT JOIN guild_mentorships m ON m.mentor_id = gm.user_id
          WHERE gm.accepting_requests = true
          GROUP BY gm.user_id, u.username, u.avatar
          ORDER BY active_mentees, available_since
        `;
        const requests = await sql`
          SELECT ms.*, mentor.username AS mentor_name, mentee.username AS mentee_name
          FROM guild_mentorships ms
          JOIN users mentor ON mentor.id = ms.mentor_id
          JOIN users mentee ON mentee.id = ms.mentee_id
          WHERE ms.mentor_id = ${session.userId} OR ms.mentee_id = ${session.userId}
          ORDER BY ms.created_at DESC
          LIMIT 50
        `;
        const mine = await sql`SELECT * FROM guild_mentors WHERE user_id = ${session.userId}`;
        return res.status(200).json({
          mentors: mentors.rows,
          requests: requests.rows,
          mine: mine.rows[0] || null,
        });
      }
      if (path[0] === 'governance') {
        await sql`
          UPDATE guild_proposals
          SET status = CASE
            WHEN (SELECT COUNT(*) FROM guild_proposal_votes v WHERE v.proposal_id = guild_proposals.id AND v.choice = 'yes')
              > (SELECT COUNT(*) FROM guild_proposal_votes v WHERE v.proposal_id = guild_proposals.id AND v.choice = 'no')
            THEN 'passed'
            ELSE 'rejected'
          END
          WHERE status = 'open' AND closes_at <= CURRENT_TIMESTAMP
        `;
        const proposals = await sql`
          SELECT
            p.*,
            u.username AS author_name,
            COUNT(v.id) FILTER (WHERE v.choice = 'yes')::int AS yes_votes,
            COUNT(v.id) FILTER (WHERE v.choice = 'no')::int AS no_votes,
            MAX(CASE WHEN v.user_id = ${session.userId} THEN v.choice ELSE NULL END) AS my_vote
          FROM guild_proposals p
          JOIN users u ON u.id = p.created_by
          LEFT JOIN guild_proposal_votes v ON v.proposal_id = p.id
          GROUP BY p.id, u.username
          ORDER BY CASE p.status WHEN 'open' THEN 0 ELSE 1 END, p.closes_at, p.created_at DESC
          LIMIT 50
        `;
        return res.status(200).json({ proposals: proposals.rows });
      }
      return res.status(404).json({ error: 'Guild resource not found' });
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', ['GET', 'POST']);
      return res.status(405).json({ error: 'Method not allowed' });
    }
    if (isRateLimited(`guild:${session.userId}:${getClientIp(req)}`, 60, 60 * 1000)) {
      return res.status(429).json({ error: 'Too many guild actions. Please slow down.' });
    }

    if (path[0] === 'quests' && path[1] === 'claim') {
      const claimed = await claimQuestReward(session.userId, identifier(req.body.questId));
      return res.status(claimed ? 200 : 409).json({ success: claimed, error: claimed ? undefined : 'Quest reward is unavailable or already claimed' });
    }

    if (path[0] === 'parties' && path[1] === 'create') {
      const name = text(req.body.name, 160);
      const description = text(req.body.description, 2000);
      const category = text(req.body.category, 80) || 'general';
      const icon = text(req.body.icon, 20) || '🛡️';
      if (name.length < 3 || description.length < 10) {
        return res.status(400).json({ error: 'Party name and description are required' });
      }
      const existing = await sql`SELECT COUNT(*)::int AS count FROM guild_parties WHERE created_by = ${session.userId} AND archived_at IS NULL`;
      if (Number(existing.rows[0]?.count) >= 5) return res.status(409).json({ error: 'You can lead up to five active parties.' });
      const baseSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'party';
      const slug = `${baseSlug}-${Date.now().toString(36)}`;
      const created = await sql`
        INSERT INTO guild_parties (slug, name, description, category, icon, visibility, created_by)
        VALUES (${slug}, ${name}, ${description}, ${category}, ${icon}, ${req.body.visibility === 'private' ? 'private' : 'public'}, ${session.userId})
        RETURNING *
      `;
      await sql`
        INSERT INTO guild_party_members (party_id, user_id, role, status)
        VALUES (${created.rows[0].id}, ${session.userId}, 'owner', 'active')
      `;
      await recordGuildContribution({
        userId: session.userId,
        type: 'party_created',
        points: 30,
        sourceType: 'party',
        sourceId: created.rows[0].id,
      });
      return res.status(201).json({ party: created.rows[0] });
    }

    const partyId = identifier(path[1]);
    if (path[0] === 'parties' && path[2] === 'join') {
      const party = await sql`SELECT visibility FROM guild_parties WHERE id = ${partyId} AND archived_at IS NULL`;
      if (!party.rows[0]) return res.status(404).json({ error: 'Party not found' });
      const status = party.rows[0].visibility === 'private' ? 'pending' : 'active';
      const membershipResult = await sql`
        INSERT INTO guild_party_members (party_id, user_id, status)
        VALUES (${partyId}, ${session.userId}, ${status})
        ON CONFLICT (party_id, user_id) DO UPDATE
        SET status = CASE WHEN guild_party_members.status = 'banned' THEN 'banned' ELSE EXCLUDED.status END
        RETURNING status
      `;
      return res.status(200).json({ success: true, status: membershipResult.rows[0]?.status });
    }
    if (path[0] === 'parties' && path[2] === 'post') {
      const membership = await partyMembership(partyId, session.userId);
      if (membership?.status !== 'active') return res.status(403).json({ error: 'Join this party before posting' });
      const content = text(req.body.content, 5000);
      if (content.length < 3) return res.status(400).json({ error: 'Party post is too short' });
      const created = await sql`
        INSERT INTO guild_party_posts (party_id, user_id, content)
        VALUES (${partyId}, ${session.userId}, ${content})
        RETURNING *
      `;
      await recordGuildContribution({
        userId: session.userId,
        type: 'community_contribution',
        points: 5,
        sourceType: 'party_post',
        sourceId: created.rows[0].id,
      });
      return res.status(201).json({ post: created.rows[0] });
    }
    if (path[0] === 'parties' && path[2] === 'manage') {
      const manager = await partyMembership(partyId, session.userId);
      if (!manager || !['owner', 'coordinator'].includes(manager.role) || manager.status !== 'active') {
        return res.status(403).json({ error: 'Party leadership access required' });
      }
      const targetUserId = identifier(req.body.userId);
      const target = await partyMembership(partyId, targetUserId);
      if (!target) return res.status(404).json({ error: 'Party member not found' });
      if (target.role === 'owner' || (manager.role === 'coordinator' && target.role === 'coordinator')) {
        return res.status(403).json({ error: 'You cannot change this party member' });
      }
      const action = String(req.body.action);
      if (!['approve', 'decline', 'promote', 'demote', 'remove'].includes(action)) {
        return res.status(400).json({ error: 'Invalid party action' });
      }
      if (manager.role !== 'owner' && ['promote', 'demote'].includes(action)) {
        return res.status(403).json({ error: 'Only the party owner can change roles' });
      }
      const status = action === 'approve'
        ? 'active'
        : action === 'remove'
          ? 'banned'
          : action === 'decline'
            ? 'banned'
            : target.status;
      const role = action === 'promote' ? 'coordinator' : action === 'demote' ? 'member' : target.role;
      await sql`
        UPDATE guild_party_members
        SET status = ${status}, role = ${role}
        WHERE party_id = ${partyId} AND user_id = ${targetUserId}
      `;
      return res.status(200).json({ success: true });
    }

    if (path[0] === 'events' && path[1] === 'create') {
      const profile = await getGuildProfile(session.userId);
      if (session.tier !== 'Admin' && profile.points < 50) {
        return res.status(403).json({ error: 'Guild Initiates and staff can host events' });
      }
      const title = text(req.body.title, 180);
      const description = text(req.body.description, 5000);
      const startsAt = new Date(req.body.startsAt);
      if (title.length < 4 || description.length < 10 || Number.isNaN(startsAt.getTime()) || startsAt.getTime() <= Date.now()) {
        return res.status(400).json({ error: 'Provide a title, description, and future start time.' });
      }
      const capacity = req.body.capacity == null ? null : identifier(req.body.capacity);
      if (capacity !== null && (!Number.isInteger(capacity) || capacity < 2 || capacity > 10000)) {
        return res.status(400).json({ error: 'Event capacity must be between 2 and 10,000' });
      }
      const endsAt = req.body.endsAt ? new Date(req.body.endsAt) : null;
      if (endsAt && (Number.isNaN(endsAt.getTime()) || endsAt <= startsAt)) {
        return res.status(400).json({ error: 'Event end must be after the start time.' });
      }
      const created = await sql`
        INSERT INTO guild_events (
          title, description, event_type, location_url, starts_at, ends_at, capacity, created_by
        ) VALUES (
          ${title}, ${description}, ${text(req.body.eventType, 60) || 'gathering'},
          ${safeWebUrl(req.body.locationUrl) || null}, ${startsAt.toISOString()},
          ${endsAt ? endsAt.toISOString() : null}, ${capacity}, ${session.userId}
        )
        RETURNING *
      `;
      return res.status(201).json({ event: created.rows[0] });
    }
    if (path[0] === 'events' && path[2] === 'rsvp') {
      const eventId = identifier(path[1]);
      const status = req.body.status === 'cancelled' ? 'cancelled' : req.body.status === 'interested' ? 'interested' : 'going';
      const event = await sql`
        SELECT e.*, COUNT(r.id) FILTER (WHERE r.status IN ('going', 'attended'))::int AS attendee_count
        FROM guild_events e
        LEFT JOIN guild_event_rsvps r ON r.event_id = e.id
        WHERE e.id = ${eventId} AND e.status = 'published'
        GROUP BY e.id
        LIMIT 1
      `;
      if (!event.rows[0]) return res.status(404).json({ error: 'Event not found' });
      if (status === 'going' && event.rows[0].capacity && Number(event.rows[0].attendee_count) >= Number(event.rows[0].capacity)) {
        return res.status(409).json({ error: 'This event is full' });
      }
      await sql`
        INSERT INTO guild_event_rsvps (event_id, user_id, status)
        VALUES (${eventId}, ${session.userId}, ${status})
        ON CONFLICT (event_id, user_id)
        DO UPDATE SET status = EXCLUDED.status, updated_at = CURRENT_TIMESTAMP
        RETURNING id
      `;
      if (status === 'going' || status === 'interested') {
        await recordGuildContribution({
          userId: session.userId,
          type: 'event_participation',
          points: status === 'going' ? 10 : 3,
          sourceType: 'event_rsvp',
          sourceId: eventId,
        });
      }
      return res.status(200).json({ success: true, status });
    }
    if (path[0] === 'events' && path[2] === 'attend') {
      const eventId = identifier(path[1]);
      const isAdmin = session.tier === 'Admin';
      const event = await sql`
        SELECT * FROM guild_events
        WHERE id = ${eventId} AND starts_at <= CURRENT_TIMESTAMP
          AND (created_by = ${session.userId} OR ${isAdmin})
        LIMIT 1
      `;
      if (!event.rows[0]) return res.status(403).json({ error: 'Event organizer access required' });
      const attendeeId = identifier(req.body.userId);
      const attendance = await sql`
        UPDATE guild_event_rsvps
        SET status = 'attended', updated_at = CURRENT_TIMESTAMP
        WHERE event_id = ${eventId} AND user_id = ${attendeeId} AND status = 'going'
        RETURNING *
      `;
      if (!attendance.rows[0]) return res.status(404).json({ error: 'Going attendee not found' });
      await recordGuildContribution({
        userId: attendeeId,
        type: 'event_attendance',
        points: 30,
        sourceType: 'event',
        sourceId: eventId,
      });
      return res.status(200).json({ attendance: attendance.rows[0] });
    }

    if (path[0] === 'governance' && path[1] === 'create') {
      const profile = await getGuildProfile(session.userId);
      if (profile.points < 150 && session.tier !== 'Admin') {
        return res.status(403).json({ error: 'Guildmates and staff can create proposals.' });
      }
      const title = text(req.body.title, 180);
      const description = text(req.body.description, 5000);
      const days = Math.min(30, Math.max(1, identifier(req.body.durationDays) || 7));
      if (title.length < 5 || description.length < 20) {
        return res.status(400).json({ error: 'Provide a clear title and detailed proposal.' });
      }
      const proposal = await sql`
        INSERT INTO guild_proposals (title, description, proposal_type, created_by, closes_at)
        VALUES (
          ${title}, ${description}, ${text(req.body.proposalType, 40) || 'suggestion'},
          ${session.userId}, CURRENT_TIMESTAMP + (${days} * INTERVAL '1 day')
        )
        RETURNING *
      `;
      return res.status(201).json({ proposal: proposal.rows[0] });
    }
    if (path[0] === 'governance' && path[1] === 'vote') {
      const proposalId = identifier(req.body.proposalId);
      const choice = String(req.body.choice);
      if (!['yes', 'no'].includes(choice)) return res.status(400).json({ error: 'Vote yes or no' });
      const proposal = await sql`
        SELECT id FROM guild_proposals
        WHERE id = ${proposalId} AND status = 'open' AND closes_at > CURRENT_TIMESTAMP
        LIMIT 1
      `;
      if (!proposal.rows[0]) return res.status(409).json({ error: 'This proposal is closed' });
      await sql`
        INSERT INTO guild_proposal_votes (proposal_id, user_id, choice)
        VALUES (${proposalId}, ${session.userId}, ${choice})
        ON CONFLICT (proposal_id, user_id)
        DO UPDATE SET choice = EXCLUDED.choice, updated_at = CURRENT_TIMESTAMP
      `;
      return res.status(200).json({ success: true });
    }

    if (path[0] === 'mentors' && path[1] === 'profile') {
      const headline = text(req.body.headline, 180);
      const bio = text(req.body.bio, 3000);
      const expertise = Array.isArray(req.body.expertise)
        ? req.body.expertise.map((item: unknown) => text(item, 80)).filter(Boolean).slice(0, 8)
        : [];
      if (headline.length < 5 || bio.length < 20 || expertise.length === 0) {
        return res.status(400).json({ error: 'Provide a headline, bio, and at least one area of expertise.' });
      }
      const profile = await getGuildProfile(session.userId);
      if (profile.points < 50) return res.status(403).json({ error: 'Guild Initiates can become Guides.' });
      const result = await sql`
        INSERT INTO guild_mentors (user_id, headline, bio, expertise, accepting_requests, max_active_mentees)
        VALUES (
          ${session.userId}, ${headline}, ${bio}, ${expertise},
          ${req.body.acceptingRequests !== false}, ${Math.min(10, Math.max(1, identifier(req.body.maxActiveMentees) || 3))}
        )
        ON CONFLICT (user_id) DO UPDATE SET
          headline = EXCLUDED.headline,
          bio = EXCLUDED.bio,
          expertise = EXCLUDED.expertise,
          accepting_requests = EXCLUDED.accepting_requests,
          max_active_mentees = EXCLUDED.max_active_mentees,
          available_since = CURRENT_TIMESTAMP
        RETURNING *
      `;
      return res.status(200).json({ mentor: result.rows[0] });
    }
    if (path[0] === 'mentors' && path[1] === 'request') {
      const mentorId = identifier(req.body.mentorId);
      if (!mentorId || mentorId === session.userId) return res.status(400).json({ error: 'Choose a different Guild Guide.' });
      const mentor = await sql`
        SELECT gm.*, COUNT(ms.id) FILTER (WHERE ms.status = 'active')::int AS active_mentees
        FROM guild_mentors gm
        LEFT JOIN guild_mentorships ms ON ms.mentor_id = gm.user_id
        WHERE gm.user_id = ${mentorId} AND gm.accepting_requests = true
        GROUP BY gm.user_id
      `;
      if (!mentor.rows[0] || Number(mentor.rows[0].active_mentees) >= Number(mentor.rows[0].max_active_mentees)) {
        return res.status(409).json({ error: 'This Guide is not accepting another request.' });
      }
      const result = await sql`
        INSERT INTO guild_mentorships (mentor_id, mentee_id, message)
        VALUES (${mentorId}, ${session.userId}, ${text(req.body.message, 2000) || null})
        ON CONFLICT (mentor_id, mentee_id) DO UPDATE
        SET status = 'requested', message = EXCLUDED.message, created_at = CURRENT_TIMESTAMP
        WHERE guild_mentorships.status IN ('declined', 'cancelled', 'completed')
        RETURNING *
      `;
      return result.rows[0]
        ? await (async () => {
            await db.createNotification({
              userId: mentorId,
              type: 'system_update',
              title: `New Guide request from ${session.username || 'a guild member'}`,
              message: 'A member would like your help through Guild Guides.',
              actionUrl: '/community/mentors',
              actionText: 'Review request',
              metadata: { mentorshipId: result.rows[0].id, menteeId: session.userId },
              priority: 'normal',
            });
            return res.status(201).json({ request: result.rows[0] });
          })()
        : res.status(409).json({ error: 'A mentorship request already exists.' });
    }
    if (path[0] === 'mentors' && path[1] === 'respond') {
      const mentorshipId = identifier(req.body.mentorshipId);
      const action = String(req.body.action);
      const request = await sql`
        SELECT * FROM guild_mentorships
        WHERE id = ${mentorshipId} AND mentor_id = ${session.userId}
        LIMIT 1
      `;
      if (!request.rows[0]) return res.status(404).json({ error: 'Mentorship request not found' });
      if (!['accept', 'decline', 'complete'].includes(action)) return res.status(400).json({ error: 'Invalid response' });
      const status = action === 'accept' ? 'active' : action === 'decline' ? 'declined' : 'completed';
      if (action === 'complete' && request.rows[0].status !== 'active') {
        return res.status(409).json({ error: 'Only an active mentorship can be completed.' });
      }
      const updated = await sql`
        UPDATE guild_mentorships
        SET status = ${status},
            accepted_at = CASE WHEN ${status} = 'active' THEN CURRENT_TIMESTAMP ELSE accepted_at END,
            completed_at = CASE WHEN ${status} = 'completed' THEN CURRENT_TIMESTAMP ELSE completed_at END
        WHERE id = ${mentorshipId}
        RETURNING *
      `;
      if (status === 'completed') {
        await recordGuildContribution({
          userId: session.userId,
          type: 'mentorship_completed',
          points: 50,
          sourceType: 'mentorship',
          sourceId: mentorshipId,
        });
        await recordGuildContribution({
          userId: Number(request.rows[0].mentee_id),
          type: 'onboarding_completed',
          points: 20,
          sourceType: 'mentorship',
          sourceId: mentorshipId,
        });
      }
      return res.status(200).json({ request: updated.rows[0] });
    }

    return res.status(404).json({ error: 'Guild action not found' });
  } catch (error) {
    console.error('Guild API failed:', error);
    return res.status(500).json({ error: 'Unable to complete guild action' });
  }
}
