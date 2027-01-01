import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { UserStorage3 as UserStorage } from '@/utils/userStorage';
import { useSessionHeartbeat } from '@/hooks/useSessionHeartbeat';
import type { StaffRole } from '@/lib/staffRoles';

interface User {
  id: number;
  username: string;
  email: string;
  sessionId: string;
  tier?: string;
  staffRole?: StaffRole;
  realStaffRole?: StaffRole;
  staffViewOnly?: boolean;
  isMasterAdmin?: boolean;
  staffPermissions?: string[];
  firstName?: string;
  lastName?: string;
  avatar?: string | null;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  stripeSubscriptionStatus?: string;
  subscriptionCurrentPeriodEnd?: string;
}

interface RegistrationData {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  country: string;
  state?: string;
  city?: string;
  phoneNumber?: string;
  referralSource?: string;
  agreeToTerms?: boolean;
  agreeToMarketing?: boolean;
}

interface AuthContextType {
  user: User | null;
  login: (
    email: string,
    password: string,
    username?: string,
    registrationData?: RegistrationData
  ) => Promise<boolean>;
  logout: () => Promise<void>;
  updateUser: (updates: Partial<User>) => void;
  isAuthenticated: boolean;
  loading: boolean;
  setUser: (user: User | null) => void;
  setIsAuthenticated: (isAuthenticated: boolean) => void;
}

interface SessionResponse {
  authenticated?: boolean;
  user?: Omit<User, 'sessionId'>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

function withClientSessionId(user: Omit<User, 'sessionId'>): User {
  return {
    ...user,
    sessionId: `client-${user.id}`,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useSessionHeartbeat(!!user);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      try {
        const response = await fetch('/api/auth/status', {
          credentials: 'include',
          cache: 'no-store',
        });

        if (!response.ok) {
          if (!cancelled) setUser(null);
          return;
        }

        const data: SessionResponse = await response.json();
        if (!cancelled) {
          setUser(data.user ? withClientSessionId(data.user) : null);
        }
      } catch (error) {
        console.error('Unable to restore authenticated session:', error);
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const persistProfileCache = (authenticatedUser: User, registrationData?: RegistrationData) => {
    const existingProfile = UserStorage.getUserProfile(authenticatedUser.id);
    if (existingProfile) return;

    UserStorage.setUserProfile(authenticatedUser.id, {
      id: authenticatedUser.id,
      username: authenticatedUser.username,
      email: authenticatedUser.email,
      bio: '',
      avatar: authenticatedUser.avatar || null,
      banner: null,
      tier: authenticatedUser.tier || 'Initiate',
      guildTokens: 100,
      joinedDate: new Date().toISOString().split('T')[0],
      titles: [],
      badges: [],
      links: [],
      stats: {
        totalPledges: 0,
        totalVotes: 0,
        dropsJoined: 0,
        followers: 0,
        following: 0,
      },
      ...(registrationData || {}),
    });
  };

  const login = async (
    email: string,
    password: string,
    username?: string,
    registrationData?: RegistrationData
  ): Promise<boolean> => {
    try {
      let response: Response;

      if (username && registrationData) {
        const formData = new FormData();
        formData.set('username', username);
        formData.set('email', email);
        formData.set('password', password);
        formData.set('firstName', registrationData.firstName);
        formData.set('lastName', registrationData.lastName);
        formData.set('dateOfBirth', registrationData.dateOfBirth);
        formData.set('country', registrationData.country);
        if (registrationData.state) formData.set('state', registrationData.state);
        if (registrationData.city) formData.set('city', registrationData.city);
        if (registrationData.phoneNumber) formData.set('phoneNumber', registrationData.phoneNumber);
        if (registrationData.referralSource) formData.set('referralSource', registrationData.referralSource);
        formData.set('agreeToTerms', String(registrationData.agreeToTerms !== false));
        formData.set('agreeToMarketing', String(registrationData.agreeToMarketing === true));

        response = await fetch('/api/auth/register', {
          method: 'POST',
          credentials: 'include',
          body: formData,
        });
      } else {
        response = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ email, password }),
        });
      }

      const data = await response.json();
      if (!response.ok || !data.user) {
        console.error('Authentication failed:', data.error || 'Unknown error');
        return false;
      }

      const authenticatedUser = withClientSessionId(data.user);
      persistProfileCache(authenticatedUser, registrationData);
      setUser(authenticatedUser);

      const { activityTracker } = await import('@/utils/activityTracker');
      activityTracker.initialize(authenticatedUser.id, authenticatedUser.sessionId);

      return true;
    } catch (error) {
      console.error('Authentication request failed:', error);
      return false;
    }
  };

  const logout = async () => {
    try {
      const { activityTracker } = await import('@/utils/activityTracker');
      activityTracker.trackLogout();
    } catch (error) {
      console.warn('Unable to record logout activity:', error);
    }

    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } finally {
      setUser(null);
      localStorage.removeItem('userSession');
      localStorage.removeItem('currentUserId');
      localStorage.removeItem('isAdmin');
      localStorage.removeItem('isSupplier');
    }
  };

  const updateUser = (updates: Partial<User>) => {
    setUser((current) => current ? { ...current, ...updates } : current);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        updateUser,
        isAuthenticated: !!user,
        loading,
        setUser,
        setIsAuthenticated: (isAuthenticated) => {
          if (!isAuthenticated) setUser(null);
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
