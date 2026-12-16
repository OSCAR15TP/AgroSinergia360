import { useState } from 'react';
import { Leaf, Loader2, LogIn, Moon, Sun, UserPlus } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useSettings } from '@/hooks/useSettings';

type Mode = 'signin' | 'signup';

export function LoginPage() {
  const { signIn, signUp, signInWithGoogle } = useAuth();
  const { resolvedTheme, toggleDarkTheme } = useSettings();
  const [mode, setMode] = useState<Mode>('signin');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'email' | 'google' | null>(null);

  const submitEmail = async () => {
    if (busy) return;
    setError(null);
    if (!email.trim() || !password) {
      setError('Ingresa tu correo y contraseña.');
      return;
    }
    setBusy('email');
    const result = mode === 'signin'
      ? await signIn(email, password)
      : await signUp(firstName, lastName, email, password);
    setBusy(null);
    if (result.error) setError(result.error);
  };

  const handleGoogleSignIn = async () => {
    if (busy) return;
    setError(null);
    setBusy('google');
    const result = await signInWithGoogle();
    setBusy(null);
    if (result.error) setError(result.error);
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#f8f7f4] px-4 dark:bg-[#09090b] transition-colors duration-200">
      <button
        type="button"
        onClick={toggleDarkTheme}
        aria-label={resolvedTheme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo negro'}
        className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-xl border border-earth-200 bg-white text-earth-600 hover:bg-earth-50 transition-colors dark:border-zinc-800 dark:bg-[#121215] dark:text-zinc-300 dark:hover:bg-zinc-800"
      >
        {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-grove-600 text-white shadow-md">
            <Leaf className="h-7 w-7" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-earth-900 dark:text-zinc-100">CulticaTech</h1>
          <p className="mt-1 text-sm text-earth-500 dark:text-zinc-400">
            Inicia sesión o crea una cuenta para sincronizar tu finca en la nube.
          </p>
        </div>

        <div className="card p-6 space-y-5">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-earth-100 p-1 dark:bg-[#1a1a1f]">
            <button
              type="button"
              onClick={() => { setMode('signin'); setError(null); }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition-colors ${
                mode === 'signin' ? 'bg-white text-earth-900 shadow-sm dark:bg-[#121215] dark:text-zinc-100' : 'text-earth-500 dark:text-zinc-400'
              }`}
            >
              <LogIn className="h-4 w-4" /> Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => { setMode('signup'); setError(null); }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition-colors ${
                mode === 'signup' ? 'bg-white text-earth-900 shadow-sm dark:bg-[#121215] dark:text-zinc-100' : 'text-earth-500 dark:text-zinc-400'
              }`}
            >
              <UserPlus className="h-4 w-4" /> Crear cuenta
            </button>
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); void submitEmail(); }}
            className="space-y-3"
          >
            {mode === 'signup' && (
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Nombre"
                  autoComplete="given-name"
                  className="input"
                />
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Apellidos"
                  autoComplete="family-name"
                  className="input"
                />
              </div>
            )}
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Correo electrónico"
              autoComplete="email"
              className="input"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Contraseña"
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              className="input"
            />

            {error && (
              <p className="rounded-xl border border-clay-200 bg-clay-50 px-3 py-2 text-sm text-clay-700 dark:border-clay-900/60 dark:bg-clay-950/40 dark:text-clay-300">{error}</p>
            )}

            <button
              type="submit"
              disabled={busy !== null}
              className="btn-primary w-full justify-center disabled:opacity-60"
            >
              {busy === 'email' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : mode === 'signin' ? (
                'Iniciar sesión'
              ) : (
                'Crear cuenta'
              )}
            </button>
          </form>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-earth-200 dark:bg-zinc-800" />
            <span className="text-xs font-medium uppercase tracking-wide text-earth-400 dark:text-zinc-500">o</span>
            <div className="h-px flex-1 bg-earth-200 dark:bg-zinc-800" />
          </div>

          <button
            type="button"
            onClick={() => void handleGoogleSignIn()}
            disabled={busy !== null}
            className="btn-secondary w-full justify-center disabled:opacity-60"
          >
            {busy === 'google' ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
            {busy === 'google' ? 'Conectando...' : 'Continuar con Google'}
          </button>
        </div>

        <p className="mt-4 text-center text-xs text-earth-400 dark:text-zinc-500">
          Tus datos de finca, registros de cultivos, tienda y asistente se guardan de forma privada en Firestore.
        </p>
      </div>
    </div>
  );
}
