import type { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';
import { normalizeInterests, normalizePrivacy, normalizeProfileSections, profileCompletion } from '@/lib/profiles';
import { sql } from '@vercel/postgres';

// Extend global type to include Socket.IO
declare global {
  var io: any;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const session = await getSessionFromRequest(req);

  if (!session || !session.userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const userId = session.userId;

  if (req.method === 'GET') {
    try {
      // Get profile data
      const profile = await db.getUserProfile(userId);
      const stats = await db.getUserStats(userId);
      const settings = await db.getUserSettings(userId);

      // If profile doesn't exist, create it
      if (!profile) {
        await db.createUserProfile(userId, {});
        await db.createUserStats(userId);
        await db.createUserSettings(userId);
        
        const createdProfile = await db.getUserProfile(userId);
        return res.status(200).json({
          profile: createdProfile,
          stats: await db.getUserStats(userId),
          settings: await db.getUserSettings(userId),
          completeness: profileCompletion(createdProfile, 'user'),
        });
      }

      return res.status(200).json({ profile, stats, settings, completeness: profileCompletion(profile, 'user') });
    } catch (error) {
      console.error('Error fetching profile:', error);
      return res.status(500).json({ error: 'Failed to fetch profile' });
    }
  }

  if (req.method === 'PUT') {
    try {
      console.log('📝 PUT /api/users/profile - Request body:', JSON.stringify(req.body, null, 2));

      const { bio, badges, titles, links, isInvisible, avatarEffect, profileEffect, displayNameFont, displayNameEffect, displayNameColor, displayNameColorSecondary, interests, privacy, featured } = req.body;
      const sections = req.body.sectionOrder !== undefined || req.body.hiddenSections !== undefined
        ? normalizeProfileSections(req.body.sectionOrder, req.body.hiddenSections)
        : null;

      // First check if profile exists, create if it doesn't
      let existingProfile = await db.getUserProfile(userId);
      if (!existingProfile) {
        console.log('📋 Creating new profile for user', userId);
        await db.createUserProfile(userId, {});
        existingProfile = await db.getUserProfile(userId);
      }

      console.log('📊 Updating profile with:', { bio, avatarEffect, profileEffect, displayNameFont, displayNameEffect, displayNameColor, displayNameColorSecondary });
      const featuredIds = {
        post: Number(featured?.postId) || null,
        product: Number(featured?.productId) || null,
        party: Number(featured?.partyId) || null,
        review: Number(featured?.reviewId) || null,
      };
      if (featuredIds.post) {
        const owned = await sql`SELECT id FROM posts WHERE id = ${featuredIds.post} AND user_id = ${userId}`;
        if (!owned.rows[0]) return res.status(403).json({ error: 'Featured post must belong to you' });
      }
      if (featuredIds.review) {
        const owned = await sql`SELECT id FROM product_reviews WHERE id = ${featuredIds.review} AND user_id = ${userId}`;
        if (!owned.rows[0]) return res.status(403).json({ error: 'Featured review must belong to you' });
      }
      if (featuredIds.party) {
        const member = await sql`SELECT id FROM guild_party_members WHERE party_id = ${featuredIds.party} AND user_id = ${userId} AND status = 'active'`;
        if (!member.rows[0]) return res.status(403).json({ error: 'Featured party must be one you joined' });
      }
      if (featuredIds.product) {
        const related = await sql`
          SELECT 1
          FROM products p
          WHERE p.id = ${featuredIds.product}
            AND (
              EXISTS (SELECT 1 FROM wishlist w WHERE w.product_id = p.id AND w.user_id = ${userId})
              OR EXISTS (
                SELECT 1 FROM order_items oi
                JOIN orders o ON o.id = oi.order_id
                WHERE oi.product_id = p.id AND o.user_id = ${userId}
              )
              OR EXISTS (SELECT 1 FROM pledges pl WHERE pl.product_id = p.id AND pl.user_id = ${userId})
            )
          LIMIT 1
        `;
        if (!related.rows[0]) return res.status(403).json({ error: 'Featured product must be purchased, pledged, or wishlisted' });
      }

      const profile = await db.updateUserProfile(userId, {
        bio,
        badges,
        titles,
        links,
        isInvisible,
        avatarEffect,
        profileEffect,
        displayNameFont,
        displayNameEffect,
        displayNameColor,
        displayNameColorSecondary,
        interests: interests === undefined ? undefined : normalizeInterests(interests),
        privacy: privacy === undefined ? undefined : normalizePrivacy(privacy),
        featuredPostId: featured?.postId === undefined ? undefined : featuredIds.post,
        featuredProductId: featured?.productId === undefined ? undefined : featuredIds.product,
        featuredPartyId: featured?.partyId === undefined ? undefined : featuredIds.party,
        featuredReviewId: featured?.reviewId === undefined ? undefined : featuredIds.review,
        sectionOrder: sections?.sectionOrder,
        hiddenSections: sections?.hiddenSections,
      });

      console.log('✅ Profile updated successfully:', profile ? 'Success' : 'No profile returned');

      if (!profile) {
        console.error('⚠️ Profile update returned null');
        return res.status(500).json({ error: 'Profile update returned no data' });
      }

      // Clear users list cache so changes appear immediately
      const { appCache } = require('@/lib/cache');
      appCache.invalidatePattern('users:all');

      // Emit socket event if avatar or effects were updated
      if (global.io) {
        if (avatarEffect) {
          global.io.emit('user-avatar-updated', { 
            userId, 
            avatarEffect,
            timestamp: Date.now()
          });
        }
        
        // Emit profile updated event for full profile refresh
        global.io.emit('user-profile-updated', {
          userId,
          bio,
          avatarEffect,
          profileEffect,
          timestamp: Date.now()
        });
      }

      return res.status(200).json({
        success: true,
        profile,
        completeness: profileCompletion(profile, 'user'),
      });
    } catch (error) {
      console.error('❌ Error updating profile:', error);
      console.error('❌ Error stack:', error instanceof Error ? error.stack : 'No stack trace');
      return res.status(500).json({ error: 'Failed to update profile', details: error instanceof Error ? error.message : String(error) });
    }
  }

  res.status(405).json({ error: 'Method not allowed' });
}
