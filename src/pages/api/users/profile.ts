import type { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';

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
        
        return res.status(200).json({
          profile: await db.getUserProfile(userId),
          stats: await db.getUserStats(userId),
          settings: await db.getUserSettings(userId)
        });
      }

      return res.status(200).json({ profile, stats, settings });
    } catch (error) {
      console.error('Error fetching profile:', error);
      return res.status(500).json({ error: 'Failed to fetch profile' });
    }
  }

  if (req.method === 'PUT') {
    try {
      console.log('📝 PUT /api/users/profile - Request body:', JSON.stringify(req.body, null, 2));

      const { bio, badges, titles, links, isInvisible, avatarEffect, profileEffect, displayNameFont, displayNameEffect, displayNameColor, displayNameColorSecondary } = req.body;

      // First check if profile exists, create if it doesn't
      let existingProfile = await db.getUserProfile(userId);
      if (!existingProfile) {
        console.log('📋 Creating new profile for user', userId);
        await db.createUserProfile(userId, {});
        existingProfile = await db.getUserProfile(userId);
      }

      console.log('📊 Updating profile with:', { bio, avatarEffect, profileEffect, displayNameFont, displayNameEffect, displayNameColor, displayNameColorSecondary });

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
        displayNameColorSecondary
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

      return res.status(200).json({ success: true, profile });
    } catch (error) {
      console.error('❌ Error updating profile:', error);
      console.error('❌ Error stack:', error instanceof Error ? error.stack : 'No stack trace');
      return res.status(500).json({ error: 'Failed to update profile', details: error instanceof Error ? error.message : String(error) });
    }
  }

  res.status(405).json({ error: 'Method not allowed' });
}
