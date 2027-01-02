import type { NextApiRequest, NextApiResponse } from "next";
import { db } from '@/lib/db';
import { appCache as cache } from '@/lib/cache';
import { getSessionFromRequest } from '@/lib/session';
import { sanitizeAdminUser, sanitizePublicUser } from '@/lib/userSanitizer';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  console.log(`Users API: ${req.method} request received`);

  if (req.method === "GET") {
    try {
      const session = await getSessionFromRequest(req);
      const isAdmin = session?.tier === 'Admin';
      const cacheKey = `users:all:${isAdmin ? 'admin' : 'public'}`;

      // Try cache first
      const cached = cache.get(cacheKey);
      if (cached) {
        console.log("✅ Returning cached users");
        return res.status(200).json(cached);
      }

      console.log("🔐 Fetching users from database");
      const users = await db.getAllUsers();
      console.log(`✅ Database returned ${users.length} users`);
      
      // Fetch profiles for all users to get updated avatars, banners, effects
      const usersWithProfiles = await Promise.all(
        users.map(async (user) => {
          try {
            const profile = await db.getUserProfile(user.id);
            if (profile) {
              const merged = {
                ...user,
                avatar: profile.avatar || user.avatar,
                banner: profile.banner,
                bio: profile.bio,
                avatarEffect: profile.avatar_effect || 'none',
                profileEffect: profile.profile_effect || 'none',
                displayNameFont: profile.display_name_font || 'gg-sans',
                displayNameEffect: profile.display_name_effect || 'solid',
                displayNameColor: profile.display_name_color || '#ffffff',
                displayNameColorSecondary: profile.display_name_color_secondary || '#000000',
                location: profile.location,
                isInvisible: profile.is_invisible,
                interests: profile.interests || [],
                privacy: profile.privacy,
              };
              return isAdmin ? sanitizeAdminUser(merged) : sanitizePublicUser(merged);
            }
            // No profile exists - return user with default effects
            const fallback = {
              ...user,
              avatarEffect: 'none',
              profileEffect: 'none',
              displayNameFont: 'gg-sans',
              displayNameEffect: 'solid',
              displayNameColor: '#ffffff',
              displayNameColorSecondary: '#000000',
              interests: [],
            };
            return isAdmin ? sanitizeAdminUser(fallback) : sanitizePublicUser(fallback);
          } catch (error) {
            console.error(`Error fetching profile for user ${user.id}:`, error);
            const fallback = {
              ...user,
              avatarEffect: 'none',
              profileEffect: 'none',
              displayNameFont: 'gg-sans',
              displayNameEffect: 'solid',
              displayNameColor: '#ffffff',
              displayNameColorSecondary: '#000000',
            };
            return isAdmin ? sanitizeAdminUser(fallback) : sanitizePublicUser(fallback);
          }
        })
      );
      
      const response = {
        users: usersWithProfiles,
        totalUsers: usersWithProfiles.length,
        lastUpdated: new Date().toISOString()
      };
      
      // Cache for 10 seconds for faster updates
      cache.set(cacheKey, response, 10 * 1000);
      
      return res.status(200).json(response);
    } catch (error) {
      console.error('Users API GET error:', error);
      return res.status(500).json({ 
        error: "Failed to read users", 
        users: [], 
        totalUsers: 0 
      });
    }
  }

  if (req.method === "POST") {
    return res.status(501).json({ 
      error: "User creation via bulk POST is not supported",
      message: "Use the registration endpoint to create users"
    });
  }

  res.setHeader("Allow", ["GET", "POST"]);
  res.status(405).end(`Method ${req.method} Not Allowed`);
}
