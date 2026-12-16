import { createContext, useContext } from 'react';

export interface AppUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  emailVerified: boolean;
  createdAt: string;
}

export interface AuthContextValue {
  user: AppUser | null;
  loading: boolean;
  authReady: boolean;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  signUp: (firstName: string, lastName: string, email: string, password: string) => Promise<{ error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  resendVerification: () => Promise<{ error: string | null }>;
  refreshUser: () => Promise<boolean>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  authReady: false,
  signInWithGoogle: async () => ({ error: null }),
  signUp: async () => ({ error: null }),
  signIn: async () => ({ error: null }),
  resendVerification: async () => ({ error: null }),
  refreshUser: async () => false,
  signOut: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}
