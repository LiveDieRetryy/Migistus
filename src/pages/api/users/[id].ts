import type { NextApiRequest, NextApiResponse } from "next";
import { db } from '@/lib/db';
import { getSessionFromRequest, requireAdmin, requireAuth } from '@/lib/session';
import { sanitizeAdminUser, sanitizePublicUser } from '@/lib/userSanitizer';
import { requireStaffApproval } from '@/lib/staffApprovals';
import { getGuildProfile } from '@/lib/guild';
import { normalizePrivacy, profileCompletion, recordProfileAnalytics, sanitizeUserProfile } from '@/lib/profiles';
import { sql } from '@vercel/postgres';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;
  const userId = parseInt(String(id));

  if (req.method === "GET") {
    try {
      console.log("🔐 Fetching user from database");
      const user = await db.getUserById(userId);
      
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      
      // Also fetch user profile to get effects and other profile data
      const profile = await db.getUserProfile(userId);
      const session = await getSessionFromRequest(req);
      const isOwner = session?.userId === userId;
      
      // Fetch live stats from database
      const [followers, following, pledges, votes, guild] = await Promise.all([
        db.getFollowers(userId).then(f => f.length).catch(() => 0),
        db.getFollowing(userId).then(f => f.length).catch(() => 0),
        db.getUserPledges(userId).then(p => p.length).catch(() => 0),
        db.getUserVotes(userId).then(v => v.length).catch(() => 0),
        getGuildProfile(userId).catch(() => null)
      ]);
      
      // Merge user and profile data with live stats
      const userData = sanitizePublicUser({
        ...user,
        bio: profile?.bio,
        avatar: profile?.avatar || user.avatar,
        banner: profile?.banner,
        badges: profile?.badges,
        titles: profile?.titles,
        links: profile?.links,
        avatarEffect: profile?.avatar_effect || 'none',
        profileEffect: profile?.profile_effect || 'none',
        displayNameFont: profile?.display_name_font || 'gg-sans',
        displayNameEffect: profile?.display_name_effect || 'solid',
        displayNameColor: profile?.display_name_color || '#ffffff',
        displayNameColorSecondary: profile?.display_name_color_secondary || '#000000',
        location: profile?.location || { country: user.country },
        isInvisible: profile?.is_invisible,
        interests: profile?.interests || [],
        privacy: normalizePrivacy(profile?.privacy),
        sectionOrder: profile?.section_order || undefined,
        hiddenSections: profile?.hidden_sections || undefined,
        guild,
        stats: {
          followers,
          following,
          totalVotes: votes,
          totalPledges: pledges,
          dropsJoined: 0 // TODO: Implement drops tracking
        }
      });
      const visible = sanitizeUserProfile({ ...userData, guild }, Boolean(session), isOwner);
      if (!visible) return res.status(404).json({ error: 'Profile is private' });
      if (isOwner || normalizePrivacy(profile?.privacy).activity !== 'private') {
        const featured = await sql`
          SELECT
            (SELECT json_build_object('id', p.id, 'content', p.content, 'imageUrl', p.image_url, 'createdAt', p.created_at)
             FROM posts p WHERE p.id = ${profile?.featured_post_id || null} AND p.visibility <> 'private') AS post,
            (SELECT json_build_object('id', pr.id, 'name', pr.name, 'slug', pr.slug, 'image', pr.image, 'price', pr.price)
             FROM products pr WHERE pr.id = ${profile?.featured_product_id || null}) AS product,
            (SELECT json_build_object('id', gp.id, 'name', gp.name, 'icon', gp.icon, 'description', gp.description)
             FROM guild_parties gp WHERE gp.id = ${profile?.featured_party_id || null} AND gp.archived_at IS NULL) AS party,
            (SELECT json_build_object('id', r.id, 'title', r.title, 'rating', r.rating, 'content', r.content)
             FROM product_reviews r WHERE r.id = ${profile?.featured_review_id || null} AND r.status = 'published') AS review
        `;
        visible.featured = featured.rows[0] || {};
      }
      visible.completeness = profileCompletion(profile || {}, 'user');
      await recordProfileAnalytics('user', userId, 'views');
      return res.status(200).json(visible);
    } catch (error) {
      console.error('Error in user GET:', error);
      return res.status(500).json({ error: "Failed to fetch user" });
    }
  }

  if (req.method === "PUT") {
    try {
      console.log(`📝 PUT request for user ID: ${userId}`);
      console.log('📦 Update data:', JSON.stringify(req.body, null, 2));
      
      const { action, reason, durationMinutes, ...updateData } = req.body;
      
      // Handle enforcement actions
      if (action) {
        const adminSession = await requireAdmin(req, res);
        if (!adminSession) return;

        console.log(`⚖️ Enforcement action: ${action} for user ${userId}`);
        
        let result;
        try {
          switch (action) {
            case 'ban':
              result = await db.banUser(userId, adminSession.userId, reason);
              break;
            case 'unban':
              result = await db.unbanUser(userId, adminSession.userId);
              break;
            case 'mute':
              if (!durationMinutes) {
                return res.status(400).json({ error: 'Duration required for mute action' });
              }
              result = await db.muteUser(userId, adminSession.userId, durationMinutes, reason);
              break;
            case 'unmute':
              result = await db.unmuteUser(userId, adminSession.userId);
              break;
            default:
              return res.status(400).json({ error: 'Invalid action' });
          }

          if (!result) {
            return res.status(404).json({ error: 'User not found' });
          }

          console.log(`✅ User ${action}ned successfully`);
          return res.status(200).json({ 
            success: true, 
            message: `User ${action}ned successfully`,
            user: sanitizeAdminUser(result)
          });
        } catch (enforcementError) {
          console.error('❌ Enforcement error:', enforcementError);
          return res.status(500).json({ 
            error: 'Failed to execute enforcement action',
            details: enforcementError instanceof Error ? enforcementError.message : 'Unknown error'
          });
        }
      }
      
      const session = await requireAuth(req, res);
      if (!session) return;

      if (session.userId !== userId) {
        const adminSession = await requireAdmin(req, res);
        if (!adminSession) return;

        const allowedAdminUpdates: Record<string, unknown> = {};
        const adminFields = ['banned', 'tier', 'guildCoins', 'wallet', 'isActive', 'emailVerified'];
        for (const field of adminFields) {
          if (updateData[field] !== undefined) allowedAdminUpdates[field] = updateData[field];
        }

        if (Object.keys(allowedAdminUpdates).length === 0) {
          return res.status(400).json({ error: 'No permitted fields to update' });
        }

        const updatedUser = await db.updateUser(userId, allowedAdminUpdates);
        if (!updatedUser) {
          return res.status(404).json({ error: 'User not found' });
        }
        return res.status(200).json({
          success: true,
          user: sanitizeAdminUser(updatedUser)
        });
      }

      const allowedSelfUpdates: Record<string, unknown> = {};
      const selfFields = ['firstName', 'lastName', 'country', 'state', 'city', 'phoneNumber'];
      for (const field of selfFields) {
        if (updateData[field] !== undefined) allowedSelfUpdates[field] = updateData[field];
      }

      if (Object.keys(allowedSelfUpdates).length === 0) {
        return res.status(400).json({ error: 'No permitted fields to update' });
      }

      const updatedUser = await db.updateUser(userId, allowedSelfUpdates);
      if (!updatedUser) {
        return res.status(404).json({ error: 'User not found' });
      }
      return res.status(200).json({
        success: true,
        user: sanitizePublicUser(updatedUser)
      });
    } catch (error) {
      console.error('❌ Error in user PUT:', error);
      return res.status(500).json({ 
        error: "Failed to update user",
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  if (req.method === "DELETE") {
    try {
      const adminSession = await requireAdmin(req, res);
      if (!adminSession) return;
      if (!await requireStaffApproval(
        req, res, adminSession, 'user_delete', 'user', userId, {}
      )) return;

      console.log(`🗑️ DELETE request for user ID: ${userId}`);
      console.log("🔐 Deleting user from database");
      
      const deletedUser = await db.deleteUser(userId);
      
      if (!deletedUser) {
        console.error(`❌ User ${userId} not found for deletion`);
        return res.status(404).json({ error: "User not found" });
      }
      
      console.log(`✅ User ${deletedUser.username} deleted successfully`);
      console.log(`✅ Successfully deleted user ${deletedUser.username} (ID: ${userId})`);
      
      return res.status(200).json({
        success: true,
        message: `User ${deletedUser.username} and all associated data has been permanently deleted`,
        deletedUser: sanitizeAdminUser(deletedUser),
        cleanupPerformed: true
      });
    } catch (error) {
      console.error('❌ Error in user DELETE:', error);
      return res.status(500).json({ 
        error: "Failed to delete user",
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  res.setHeader("Allow", ["GET", "PUT", "DELETE"]);
  res.status(405).end(`Method ${req.method} Not Allowed`);
}
