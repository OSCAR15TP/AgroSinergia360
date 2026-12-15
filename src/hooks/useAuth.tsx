import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType, clampStr } from '@/lib/firebase';

export interface AppUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  emailVerified: boolean;
  createdAt: string;
}

interface AuthContextValue {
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

const AuthContext = createContext<AuthContextValue>({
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

function toAppUser(fbUser: User): AppUser {
  const fullName = fbUser.displayName?.trim() || fbUser.email || 'Usuario';
  const parts = fullName.split(/\s+/);
  const firstName = parts[0] || 'Usuario';
  const lastName = parts.slice(1).join(' ');
  return {
    id: fbUser.uid,
    email: fbUser.email ?? '',
    firstName,
    lastName,
    fullName,
    emailVerified: fbUser.emailVerified,
    createdAt: fbUser.metadata.creationTime ?? new Date().toISOString(),
  };
}

function translateFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Correo o contraseña incorrectos.';
    case 'auth/email-already-in-use':
      return 'Ya existe una cuenta con ese correo.';
    case 'auth/weak-password':
      return 'La contraseña debe tener al menos 6 caracteres.';
    case 'auth/invalid-email':
      return 'Ingresa un correo electrónico válido.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos. Espera unos minutos e intenta de nuevo.';
    case 'auth/operation-not-allowed':
      return 'El acceso con correo y contraseña aún no está habilitado en Firebase Console.';
    case 'auth/popup-closed-by-user':
      return 'Se cerró la ventana de inicio de sesión.';
    case 'auth/popup-blocked':
      return 'El navegador bloqueó la ventana emergente. Permite ventanas emergentes e intenta de nuevo.';
    default:
      return 'No se pudo completar la operación. Intenta de nuevo.';
  }
}

async function ensureUserProfile(fbUser: User): Promise<void> {
  if (!fbUser.emailVerified) return;
  const path = `users/${fbUser.uid}`;
  const ref = doc(db, 'users', fbUser.uid);
  try {
    const snap = await getDoc(ref);
    const email = clampStr(fbUser.email || `${fbUser.uid}@cultivatech.local`, 254);
    const displayName = clampStr(fbUser.displayName || email, 120) || 'Productor';
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: fbUser.uid,
        email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = snap.data();
      if (data.email !== email || data.displayName !== displayName) {
        await updateDoc(ref, {
          email,
          displayName,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        if (fbUser.emailVerified) {
          try {
            const tokenResult = await fbUser.getIdTokenResult();
            if (!tokenResult.claims.email_verified) {
              await fbUser.getIdToken(true);
            }
          } catch (err) {
            console.error('Failed to refresh verified ID token:', err);
          }
        }
        setUser(toAppUser(fbUser));
        try {
          await ensureUserProfile(fbUser);
        } catch (err) {
          console.error('Failed to sync user profile:', err);
        }
      } else {
        setUser(null);
      }
      setAuthReady(true);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async (): Promise<{ error: string | null }> => {
    try {
      await signInWithPopup(auth, googleProvider);
      return { error: null };
    } catch (err) {
      return { error: translateFirebaseAuthError(err) };
    }
  };

  const signUp = async (
    firstName: string,
    lastName: string,
    email: string,
    password: string
  ): Promise<{ error: string | null }> => {
    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    if (!trimmedFirst || !trimmedLast) {
      return { error: 'Ingresa tu nombre y apellidos.' };
    }
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const displayName = `${trimmedFirst} ${trimmedLast}`.trim();
      await updateProfile(cred.user, { displayName });
      await sendEmailVerification(cred.user).catch(() => {});
      setUser(toAppUser({ ...cred.user, displayName } as User));
      return { error: null };
    } catch (err) {
      return { error: translateFirebaseAuthError(err) };
    }
  };

  const signIn = async (email: string, password: string): Promise<{ error: string | null }> => {
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      return { error: null };
    } catch (err) {
      return { error: translateFirebaseAuthError(err) };
    }
  };

  const resendVerification = async (): Promise<{ error: string | null }> => {
    if (!auth.currentUser) return { error: 'No hay una sesión activa.' };
    try {
      await sendEmailVerification(auth.currentUser);
      return { error: null };
    } catch (err) {
      return { error: translateFirebaseAuthError(err) };
    }
  };

  const refreshUser = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    if (refreshed.emailVerified) {
      await refreshed.getIdToken(true);
    }
    setUser(toAppUser(refreshed));
    if (refreshed.emailVerified) {
      await ensureUserProfile(refreshed).catch(() => {});
    }
    return refreshed.emailVerified;
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, authReady, signInWithGoogle, signUp, signIn, resendVerification, refreshUser, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
