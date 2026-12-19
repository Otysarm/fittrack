import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

import { api, NetworkError, setToken, setUnauthorizedHandler } from "./api";
import { getJSON, removeKey, secure, setJSON } from "./storage";
import type { User } from "./types";

const TOKEN_KEY = "fittrack.token";
const USER_KEY = "fittrack.user";

type Ctx = {
  user: User | null; loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
};
const AuthContext = createContext<Ctx>(null as unknown as Ctx);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const clear = useCallback(async () => {
    setToken(null);
    await secure.del(TOKEN_KEY);
    await removeKey(USER_KEY);
    setUser(null);
  }, []);

  const accept = async (token: string, u: User) => {
    setToken(token);
    await secure.set(TOKEN_KEY, token);
    await setJSON(USER_KEY, u);
    setUser(u);
  };

  useEffect(() => {
    setUnauthorizedHandler(() => { void clear(); });
    (async () => {
      const token = await secure.get(TOKEN_KEY);
      if (token) {
        setToken(token);
        const stored = await getJSON<User | null>(USER_KEY, null);
        try {
          setUser(await api.me()); // validates the token
        } catch (e) {
          if (e instanceof NetworkError && stored) setUser(stored); // offline start: trust the saved session
        }
      }
      setLoading(false);
    })();
  }, [clear]);

  const value: Ctx = {
    user, loading,
    signIn: async (email, password) => { const r = await api.login(email.trim(), password); await accept(r.access_token, r.user); },
    signUp: async (name, email, password) => { const r = await api.register(name.trim(), email.trim(), password); await accept(r.access_token, r.user); },
    signOut: clear,
    deleteAccount: async () => { await api.deleteAccount(); await clear(); },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
