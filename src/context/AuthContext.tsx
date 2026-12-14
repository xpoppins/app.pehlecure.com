import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as api from '../api/client';
import { Family, Member, User, UserRole } from '../types';
import { clearAllBackHandlers } from '../utils/backNavigation';
import { clearBootCache, readBootCache, writeBootCache } from '../utils/bootCache';
import { clearAllOfflineReports } from '../utils/reportsOfflineDb';
import { unsubscribeThisDevice } from '../utils/pushClient';

export type SyncStatus = 'idle' | 'syncing' | 'offline';

interface AuthContextType {
  user: User | null;
  family: Family | null;
  members: Member[];
  currentMember: Member | null;
  isManager: boolean;
  loading: boolean;
  isSyncing: boolean;
  syncStatus: SyncStatus;
  login: (email: string, password?: string) => Promise<void>;
  registerManager: (name: string, email: string, password: string, familyName: string) => Promise<void>;
  joinFamily: (
    name: string,
    email: string,
    password: string,
    inviteCode: string,
    profile?: api.JoinFamilyProfileData
  ) => Promise<void>;
  logout: () => void;
  refreshMembers: () => Promise<void>;
  refreshFamily: () => Promise<void>;
  switchDemo: (role: UserRole) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

function getInitialBootSnapshot() {
  const token = api.getToken();
  if (!token) return null;
  return readBootCache(token);
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Synchronously read tiny boot cache on first render for instant 0ms PWA launch
  const [initialBoot] = useState(() => getInitialBootSnapshot());

  const [user, setUser] = useState<User | null>(() => initialBoot?.user ?? null);
  const [family, setFamily] = useState<Family | null>(() => initialBoot?.family ?? null);
  const [members, setMembers] = useState<Member[]>(() => initialBoot?.members ?? []);
  const [loading, setLoading] = useState<boolean>(() => {
    const token = api.getToken();
    // If no token at all OR valid boot cache hydrated user -> 0ms first render (no spinner!)
    if (!token || initialBoot?.user) return false;
    return true;
  });
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');

  const clearAllSessionData = useCallback(() => {
    const tokenBeforeClear = api.getToken();
    void unsubscribeThisDevice(tokenBeforeClear).catch(() => {});
    api.logoutUser();
    clearBootCache();
    clearAllBackHandlers();
    void clearAllOfflineReports();
    setUser(null);
    setFamily(null);
    setMembers([]);
    setSyncStatus('idle');
    setIsSyncing(false);
  }, []);

  const syncSessionInBackground = useCallback(
    async (hadCachedUser: boolean) => {
      const token = api.getToken();
      if (!token) {
        setLoading(false);
        setIsSyncing(false);
        setSyncStatus('idle');
        return;
      }

      setIsSyncing(true);
      setSyncStatus('syncing');

      try {
        const res = await api.getMe();
        const me = res?.user || res || null;
        if (!me) {
          clearAllSessionData();
          return;
        }

        setUser(me);
        const [fam, mems] = await Promise.all([api.getFamily(), api.getMembers()]);
        setFamily(fam);
        setMembers(mems);

        writeBootCache(api.getToken(), {
          user: me,
          family: fam,
          members: mems,
        });
        setSyncStatus('idle');
      } catch (err: any) {
        const status = err?.status;
        if (status === 401 || status === 403) {
          // Expired or revoked JWT -> strict wipe & force re-login
          clearAllSessionData();
        } else {
          // Network error / offline / 5xx server wake-up:
          // Keep cached dashboard usable and show calm non-blocking offline pill
          console.warn('Background session sync deferred (offline or server waking up):', err);
          if (hadCachedUser) {
            setSyncStatus('offline');
          } else {
            // No cached snapshot to render yet -> keep token intact for retry, stop spinner
            setSyncStatus('offline');
          }
        }
      } finally {
        setIsSyncing(false);
        setLoading(false);
      }
    },
    [clearAllSessionData]
  );

  useEffect(() => {
    syncSessionInBackground(Boolean(initialBoot?.user));
  }, [initialBoot, syncSessionInBackground]);

  // Automatically re-sync silently when connectivity returns
  useEffect(() => {
    const handleOnline = () => {
      if (api.getToken() && syncStatus === 'offline') {
        void syncSessionInBackground(Boolean(user));
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [syncStatus, syncSessionInBackground, user]);

  const login = async (email: string, password?: string) => {
    setLoading(true);
    try {
      const res = await api.login(email, password || '');
      clearBootCache();
      api.setToken(res.token);
      setUser(res.user);
      const [fam, mems] = await Promise.all([api.getFamily(), api.getMembers()]);
      setFamily(fam);
      setMembers(mems);
      writeBootCache(res.token, {
        user: res.user,
        family: fam,
        members: mems,
      });
      setSyncStatus('idle');
    } finally {
      setLoading(false);
    }
  };

  const registerManager = async (name: string, email: string, password: string, familyName: string) => {
    setLoading(true);
    try {
      const res = await api.registerManager(name, email, password, familyName);
      clearBootCache();
      api.setToken(res.token);
      setUser(res.user);
      setFamily(res.family);
      const mems = await api.getMembers();
      setMembers(mems);
      writeBootCache(res.token, {
        user: res.user,
        family: res.family,
        members: mems,
      });
      setSyncStatus('idle');
    } finally {
      setLoading(false);
    }
  };

  const joinFamily = async (
    name: string,
    email: string,
    password: string,
    inviteCode: string,
    profile?: api.JoinFamilyProfileData
  ) => {
    setLoading(true);
    try {
      const res = await api.joinFamily(name, email, password, inviteCode, profile);
      clearBootCache();
      api.setToken(res.token);
      setUser(res.user);
      const fam = await api.getFamily();
      setFamily(fam);
      const mems = await api.getMembers();
      setMembers(mems);
      writeBootCache(res.token, {
        user: res.user,
        family: fam,
        members: mems,
      });
      setSyncStatus('idle');
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    clearAllSessionData();
  };

  const refreshMembers = async () => {
    const mems = await api.getMembers();
    setMembers(mems);
    writeBootCache(api.getToken(), { members: mems });
  };

  const refreshFamily = async () => {
    const fam = await api.getFamily();
    setFamily(fam);
    writeBootCache(api.getToken(), { family: fam });
  };

  const switchDemo = async (role: UserRole) => {
    setLoading(true);
    try {
      clearBootCache();
      const res = await api.switchDemoUser(role);
      const switchedUser = res.user || res;
      setUser(switchedUser);
      const [fam, mems] = await Promise.all([api.getFamily(), api.getMembers()]);
      setFamily(fam);
      setMembers(mems);
      writeBootCache(api.getToken(), {
        user: switchedUser,
        family: fam,
        members: mems,
      });
      setSyncStatus('idle');
    } finally {
      setLoading(false);
    }
  };

  const isManager = user?.role === 'manager';
  const currentMember = members.find((m) => m.id === user?.memberId) || members[0] || null;

  return (
    <AuthContext.Provider
      value={{
        user,
        family,
        members,
        currentMember,
        isManager,
        loading,
        isSyncing,
        syncStatus,
        login,
        registerManager,
        joinFamily,
        logout,
        refreshMembers,
        refreshFamily,
        switchDemo,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};