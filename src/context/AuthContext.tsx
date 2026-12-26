import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

interface AuthContextValue {
  user: User | null;
  isAdmin: boolean;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  recheckAdmin: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const checkSeq = useRef(0);

  const checkAdminRole = useCallback(async (uid: string | null): Promise<boolean> => {
    const seq = ++checkSeq.current;
    if (!uid) {
      setIsAdmin(false);
      return false;
    }
    const { data, error } = await supabase
      .from('admins')
      .select('user_id')
      .eq('user_id', uid)
      .maybeSingle();
    const ok = !error && Boolean(data);
    // Ignore out-of-order responses (e.g. rapid sign in / sign out).
    if (seq === checkSeq.current) setIsAdmin(ok);
    return ok;
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      const { data } = await supabase.auth.getUser();
      if (!active) return;
      const currentUser = data.user ?? null;
      setUser(currentUser);
      await checkAdminRole(currentUser?.id ?? null);
      if (active) setLoading(false);
    }

    init();

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      void checkAdminRole(nextUser?.id ?? null);
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [checkAdminRole]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<{ error: string | null }> => {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error: error.message };
      setUser(data.user);
      await checkAdminRole(data.user.id);
      return { error: null };
    },
    [checkAdminRole],
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setIsAdmin(false);
  }, []);

  const recheckAdmin = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    const u = data.user ?? null;
    setUser(u);
    return checkAdminRole(u?.id ?? null);
  }, [checkAdminRole]);

  return (
    <AuthContext.Provider value={{ user, isAdmin, loading, signIn, signOut, recheckAdmin }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve essere usato dentro AuthProvider');
  return ctx;
}
