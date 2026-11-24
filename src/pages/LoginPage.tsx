import { useState } from 'react';
import { Leaf, Loader2, LogIn, UserPlus } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

type Mode = 'signin' | 'signup';

export function LoginPage() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<Mode>('signin');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    setError(null);
    if (!email.trim() || !password) {
      setError('Ingresa tu correo y contrasena.');
      return;
    }
    setBusy(true);
    const result = mode === 'signin'
      ? await signIn(email, password)
      : await signUp(firstName, lastName, email, password);
    setBusy(false);
    if (result.error) setError(result.error);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f8f7f4] px-4 dark:bg-earth-900">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-grove-600 text-white shadow-md">
            <Leaf className="h-7 w-7" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-earth-900 dark:text-earth-100">CultivaTech</h1>
          <p className="mt-1 text-sm text-earth-500 dark:text-earth-400">
            Inicia sesion para sincronizar tu finca con la nube.
          </p>
        </div>

        <div className="card p-6">
          <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl bg-earth-100 p-1 dark:bg-earth-800">
            <button
              onClick={() => { setMode('signin'); setError(null); }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition-colors ${
                mode === 'signin' ? 'bg-white text-earth-900 shadow-sm dark:bg-earth-700 dark:text-earth-100' : 'text-earth-500'
              }`}
            >
              <LogIn className="h-4 w-4" /> Iniciar sesion
            </button>
            <button
              onClick={() => { setMode('signup'); setError(null); }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition-colors ${
                mode === 'signup' ? 'bg-white text-earth-900 shadow-sm dark:bg-earth-700 dark:text-earth-100' : 'text-earth-500'
              }`}
            >
              <UserPlus className="h-4 w-4" /> Crear cuenta
            </button>
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); void submit(); }}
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
              placeholder="Correo electronico"
              autoComplete="email"
              className="input"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Contrasena"
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              className="input"
            />

            {error && (
              <p className="rounded-xl border border-clay-200 bg-clay-50 px-3 py-2 text-sm text-clay-700">{error}</p>
            )}

            <button type="submit" disabled={busy} className="btn-primary w-full justify-center disabled:opacity-60">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : mode === 'signin' ? 'Iniciar sesion' : 'Crear cuenta'}
            </button>
          </form>
        </div>

        <p className="mt-4 text-center text-xs text-earth-400">
          Tus datos se guardan en tu dispositivo y se sincronizan con tu cuenta.
        </p>
      </div>
    </div>
  );
}
