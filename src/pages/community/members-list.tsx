import { useState, useEffect } from "react";
import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import MainNavbar from "@/components/nav/MainNavbar";
import { UserStorage3 as UserStorage } from "@/utils/userStorage";
import FollowButton from '@/components/FollowButton';
import FollowersModal from '@/components/FollowersModal';
import AvatarEffects, { AvatarEffectType } from '@/components/effects/AvatarEffects';
import { DisplayNameFont, DisplayNameEffect, getDisplayNameClasses, getDisplayNameStyle } from '@/lib/displayNameStyles';

type User = {
  id: number;
  username: string;
  email: string;
  tier?: string;
  banned?: boolean;
  guildTokens?: number;
  bio?: string;
  avatar?: string;
  banner?: string;
  joinedDate?: string;
  titles?: string[];
  badges?: string[];
  links?: { name: string; url: string }[];
  stats?: {
    totalPledges: number;
    totalVotes: number;
    dropsJoined: number;
    followers: number;
    following: number;
  };
};

type UserProfile = {
  id: number;
  username: string;
  email: string;
  bio?: string;
  avatar?: string;
  tier?: string;
  guildTokens?: number;
  joinedDate?: string;
  avatarEffect?: AvatarEffectType;
  displayNameFont?: DisplayNameFont;
  displayNameEffect?: DisplayNameEffect;
  displayNameColor?: string;
  displayNameColorSecondary?: string;
  stats?: {
    totalPledges: number;
    totalVotes: number;
    dropsJoined: number;
    followers: number;
    following: number;
  };
};

export default function CommunityMembersListPage() {
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [sortBy, setSortBy] = useState<'newest' | 'active' | 'name'>('newest');
  const [mounted, setMounted] = useState(false);
  const [followersModal, setFollowersModal] = useState<{
    isOpen: boolean;
    type: 'followers' | 'following';
    userId: number;
    username: string;
  }>({
    isOpen: false,
    type: 'followers',
    userId: 0,
    username: ''
  });

  const createSlug = (username: string) => {
    return username.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  };

  const getTierColor = (tier: string) => {
    switch (tier) {
      case "MIGISTUS":
        return "from-yellow-400 to-yellow-600";
      case "Guild":
        return "from-purple-400 to-purple-600";
      default:
        return "from-gray-400 to-gray-600";
    }
  };

  const getTierEmoji = (tier: string) => {
    switch (tier) {
      case "MIGISTUS":
        return "👑";
      case "Guild":
        return "⚔️";
      default:
        return "🛡️";
    }
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    // Get current user from session cookie/API
    // This will be handled by AuthContext

    const loadAllProfiles = async () => {
      try {
        const allProfiles: UserProfile[] = [];
        const userIds = new Set<number>();
        
        // Fetch users from the API (server-side database)
        try {
          console.log('📡 Fetching users from API...');
          const response = await fetch('/api/users', {
            cache: 'no-store',
            headers: { 'Cache-Control': 'no-cache' }
          });
          if (response.ok) {
            const data = await response.json();
            console.log(`✅ API returned ${data.users?.length || 0} users`);
            console.log('🔍 FIRST USER DATA:', data.users?.[0]);
            
            if (data.users && Array.isArray(data.users)) {
              data.users.forEach((user: any) => {
                if (user.id && user.username && !user.banned && !userIds.has(user.id)) {
                  // Use API data directly
                  const profile: UserProfile = {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    bio: user.bio || "",
                    avatar: user.avatar || null,
                    tier: user.tier || "New Member",
                    guildTokens: user.guildCoins || user.guildTokens || 0,
                    joinedDate: user.joinDate || user.createdAt?.split('T')[0] || new Date().toISOString().split('T')[0],
                    avatarEffect: user.avatarEffect,
                    displayNameFont: user.displayNameFont,
                    displayNameEffect: user.displayNameEffect,
                    displayNameColor: user.displayNameColor,
                    displayNameColorSecondary: user.displayNameColorSecondary,
                    stats: {
                      totalPledges: user.totalPledges || 0,
                      totalVotes: user.totalVotes || 0,
                      dropsJoined: user.dropsJoined || 0,
                      followers: user.followers || 0,
                      following: user.following || 0
                    }
                  };
                  
                  allProfiles.push(profile);
                  userIds.add(user.id);
                  console.log(`✅ Added user: ${user.username} (ID: ${user.id})`, {
                    avatarEffect: profile.avatarEffect,
                    displayNameFont: profile.displayNameFont,
                    displayNameEffect: profile.displayNameEffect,
                    displayNameColor: profile.displayNameColor
                  });
                }
              });
            }
          } else {
            console.warn('⚠️ API request failed');
          }
        } catch (apiError) {
          console.error('❌ Error fetching from API:', apiError);
        }
        
        console.log(`📊 Total community members loaded: ${allProfiles.length}`);
        setProfiles(allProfiles);
      } catch (error) {
        console.error('Error loading profiles:', error);
      } finally {
        setLoading(false);
      }
    };

    loadAllProfiles();
  }, [mounted]);

  // Listen for real-time follower updates
  useEffect(() => {
    if (!mounted) return;

    const handleFollowerUpdate = async (event: Event) => {
      const customEvent = event as CustomEvent;
      const { action } = customEvent.detail;
      
      console.log(`🔄 Members List: Follower update detected (${action}), refreshing counts...`);
      
      // Fetch updated user data from API to get accurate follower counts
      try {
        // Small delay to ensure API has finished updating the database
        await new Promise(resolve => setTimeout(resolve, 100));
        
        const response = await fetch('/api/users');
        if (response.ok) {
          const data = await response.json();
          
          if (data.users && Array.isArray(data.users)) {
            // Update profiles with fresh data from API
            setProfiles(prevProfiles => 
              prevProfiles.map(profile => {
                const updatedUser = data.users.find((u: any) => u.id === profile.id);
                if (updatedUser) {
                  return {
                    ...profile,
                    stats: {
                      totalPledges: updatedUser.totalPledges || 0,
                      totalVotes: updatedUser.totalVotes || 0,
                      dropsJoined: updatedUser.dropsJoined || 0,
                      followers: updatedUser.followers || 0,
                      following: updatedUser.following || 0
                    }
                  };
                }
                return profile;
              })
            );
            
            console.log(`✅ Members List: Refreshed follower counts from API`);
          }
        }
      } catch (error) {
        console.error('Failed to refresh follower counts on members list:', error);
      }
    };

    window.addEventListener('followerUpdate', handleFollowerUpdate as EventListener);
    
    return () => {
      window.removeEventListener('followerUpdate', handleFollowerUpdate as EventListener);
    };
  }, [mounted]);

  const filteredAndSortedProfiles = profiles
    .filter(profile => 
      profile.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (profile.bio && profile.bio.toLowerCase().includes(searchTerm.toLowerCase()))
    )
    .sort((a, b) => {
      switch (sortBy) {
        case 'newest':
          return new Date(b.joinedDate || '').getTime() - new Date(a.joinedDate || '').getTime();
        case 'active':
          const aActivity = (a.stats?.totalPledges || 0) + (a.stats?.totalVotes || 0) + (a.stats?.dropsJoined || 0);
          const bActivity = (b.stats?.totalPledges || 0) + (b.stats?.totalVotes || 0) + (b.stats?.dropsJoined || 0);
          return bActivity - aActivity;
        case 'name':
          return a.username.localeCompare(b.username);
        default:
          return 0;
      }
    });

  if (!mounted || loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="text-yellow-400 text-xl">Loading guild mates...</div>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Guild Mates - MIGISTUS</title>
        <meta name="description" content="Discover and connect with MIGISTUS guild mates" />
      </Head>

      <MainNavbar />

      <div className="min-h-screen bg-gradient-to-br from-zinc-950 via-zinc-900 to-black text-white">
        <div className="px-4 sm:px-8 py-8">
          <div className="max-w-7xl mx-auto">
            {/* Header */}
            <div className="text-center mb-8">
              <h1 className="text-4xl font-bold mb-4">Guild Mates</h1>
              <p className="text-gray-400 text-lg">
                Discover and connect with {profiles.length} amazing MIGISTUS guild mates
              </p>
            </div>

            {/* Search and Filter Controls */}
            <div className="bg-zinc-900 rounded-xl p-6 border border-zinc-700 mb-8">
              <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1">
                  <input
                    type="text"
                    placeholder="Search guild mates by username or bio..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full px-4 py-3 bg-zinc-800 border border-zinc-600 rounded-lg text-white focus:border-yellow-400 focus:outline-none"
                  />
                </div>
                <div>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'newest' | 'active' | 'name')}
                    className="px-4 py-3 bg-zinc-800 border border-zinc-600 rounded-lg text-white focus:border-yellow-400 focus:outline-none"
                  >
                    <option value="newest">Newest Members</option>
                    <option value="active">Most Active</option>
                    <option value="name">Alphabetical</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Members Grid */}
            {filteredAndSortedProfiles.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredAndSortedProfiles.map((profile) => {
                  const profileSlug = createSlug(profile.username);
                  const totalActivity = (profile.stats?.totalPledges || 0) + 
                                      (profile.stats?.totalVotes || 0) + 
                                      (profile.stats?.dropsJoined || 0);
                  
                  return (
                    <Link
                      key={profile.id}
                      href={`/account/profile/${profileSlug}`}
                      className="bg-zinc-900 rounded-xl border border-zinc-700 hover:border-yellow-400/50 transition-all duration-200 overflow-hidden group"
                    >
                      <div className="p-6">
                        {/* Avatar and Tier */}
                        <div className="flex items-center gap-4 mb-4">
                          <AvatarEffects effect={profile.avatarEffect || 'none'} size="md">
                            <div className="w-16 h-16 rounded-full border-2 border-yellow-400/30 overflow-hidden bg-zinc-700">
                              <Image
                                src={profile.avatar || "/Icons/New Member.png"}
                                alt={profile.username}
                                width={64}
                                height={64}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  const target = e.target as HTMLImageElement;
                                  target.src = "/Icons/New Member.png";
                                }}
                                priority
                              />
                            </div>
                          </AvatarEffects>
                          <div className="flex-1 min-w-0">
                            <h3 
                              className={`font-semibold text-lg group-hover:text-yellow-400 transition-colors truncate ${getDisplayNameClasses(
                                profile.displayNameFont || 'gg-sans',
                                profile.displayNameEffect || 'solid',
                                profile.displayNameColor || '#ffffff'
                              )}`}
                              style={getDisplayNameStyle(
                                profile.displayNameColor || '#ffffff',
                                profile.displayNameEffect || 'solid',
                                profile.displayNameColorSecondary || '#000000'
                              )}
                            >
                              {profile.username}
                            </h3>
                            <div className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-bold bg-gradient-to-r ${getTierColor(profile.tier || "New Member")} text-black`}>
                              <span>{getTierEmoji(profile.tier || "New Member")}</span>
                              {profile.tier || "New Member"}
                            </div>
                          </div>
                        </div>

                        {/* Bio */}
                        <div className="mb-4">
                          {profile.bio ? (
                            <p className="text-gray-300 text-sm leading-relaxed line-clamp-3">
                              {profile.bio}
                            </p>
                          ) : (
                            <p className="text-gray-500 text-sm italic">
                              No bio added yet
                            </p>
                          )}
                        </div>

                        {/* Stats */}
                        <div className="grid grid-cols-3 gap-2 mb-4">
                          <div className="text-center p-2 bg-zinc-800 rounded-lg">
                            <div className="text-lg font-bold text-yellow-400">
                              {profile.stats?.totalPledges || 0}
                            </div>
                            <div className="text-xs text-gray-400">Pledges</div>
                          </div>
                          <div className="text-center p-2 bg-zinc-800 rounded-lg">
                            <div className="text-lg font-bold text-blue-400">
                              {profile.stats?.totalVotes || 0}
                            </div>
                            <div className="text-xs text-gray-400">Votes</div>
                          </div>
                          <div className="text-center p-2 bg-zinc-800 rounded-lg">
                            <div className="text-lg font-bold text-green-400">
                              {profile.stats?.dropsJoined || 0}
                            </div>
                            <div className="text-xs text-gray-400">Drops</div>
                          </div>
                        </div>

                        {/* Join Date */}
                        <div className="text-xs text-gray-400 text-center">
                          Member since {new Date(profile.joinedDate || '').toLocaleDateString("en-US", {
                            month: "short",
                            year: "numeric",
                          })}
                        </div>

                        {/* Enhanced Action Buttons */}
                        <div className="flex gap-2 mt-4">
                          <Link
                            href={`/account/profile/${createSlug(profile.username)}`}
                            className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2 px-4 rounded-lg transition-colors text-center"
                          >
                            👤 View Profile
                          </Link>
                          {currentUser?.id !== profile.id && (
                            <div className="flex-1">
                              <FollowButton
                                targetUserId={profile.id}
                                targetUsername={profile.username}
                                initialFollowersCount={profile.stats?.followers || 0}
                                size="md"
                                variant="default"
                              />
                            </div>
                          )}
                        </div>

                        {/* Enhanced Stats */}
                        <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setFollowersModal({
                                isOpen: true,
                                type: 'followers',
                                userId: profile.id,
                                username: profile.username
                              });
                            }}
                            className="text-blue-400 hover:text-blue-300 transition-colors hover:underline"
                          >
                            👥 {profile.stats?.followers || 0} followers
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setFollowersModal({
                                isOpen: true,
                                type: 'following',
                                userId: profile.id,
                                username: profile.username
                              });
                            }}
                            className="text-orange-400 hover:text-orange-300 transition-colors hover:underline"
                          >
                            ⚡ {profile.stats?.following || 0} following
                          </button>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-16">
                <div className="text-6xl mb-4">🔍</div>
                <h3 className="text-xl font-semibold mb-2">No guild mates found</h3>
                <p className="text-gray-400">
                  {searchTerm ? 'Try adjusting your search terms' : 'No guild mates found'}
                </p>
              </div>
            )}

            {/* Community Stats */}
            <div className="mt-12 bg-zinc-900 rounded-xl p-6 border border-zinc-700">
              <h2 className="text-2xl font-bold mb-6 text-center">Community Overview</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-yellow-400 mb-2">
                    {profiles.length}
                  </div>
                  <div className="text-gray-400">Total Members</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-400 mb-2">
                    {profiles.reduce((sum, p) => sum + (p.stats?.totalVotes || 0), 0)}
                  </div>
                  <div className="text-gray-400">Total Votes</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-green-400 mb-2">
                    {profiles.reduce((sum, p) => sum + (p.stats?.totalPledges || 0), 0)}
                  </div>
                  <div className="text-gray-400">Total Pledges</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-purple-400 mb-2">
                    {profiles.reduce((sum, p) => sum + (p.stats?.dropsJoined || 0), 0)}
                  </div>
                  <div className="text-gray-400">Drops Joined</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Followers/Following Modal */}
      <FollowersModal
        userId={followersModal.userId}
        username={followersModal.username}
        type={followersModal.type}
        isOpen={followersModal.isOpen}
        onClose={() => setFollowersModal(prev => ({ ...prev, isOpen: false }))}
      />
    </>
  );
}
