import { useState, useEffect } from 'react';
import type { Page } from '@/types';
import { AuthProvider, useAuth, type AppUser } from '@/hooks/useAuth';
import { useAppData } from '@/hooks/useAppData';
import { useSettings } from '@/hooks/useSettings';
import { I18nProvider } from '@/lib/i18n';
import { Sidebar, BottomNav, MobileHeader } from '@/components/Navigation';
import { Dashboard } from '@/pages/Dashboard';
import { CoffeeModule } from '@/pages/CoffeeModule';
import { RiceModule } from '@/pages/RiceModule';
import { CacaoModule } from '@/pages/CacaoModule';
import { StorePage } from '@/pages/StorePage';
import { SellerCatalogPage } from '@/pages/SellerCatalogPage';
import { MyFarmPage } from '@/pages/MyFarmPage';
import { AssistantPage } from '@/pages/AssistantPage';
import { EconomicsPage } from '@/pages/EconomicsPage';
import { CarbonPage } from '@/pages/CarbonPage';
import { BiomassPage } from '@/pages/BiomassPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { DocsPage } from '@/pages/DocsPage';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { LoginPage } from '@/pages/LoginPage';
import { Sparkles, MailCheck, RefreshCw, LogOut } from 'lucide-react';

function EmailVerificationGate({ email }: { email: string }) {
  const { resendVerification, refreshUser, signOut } = useAuth();
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'refresh' | 'resend' | null>(null);

  const handleCheck = async () => {
    setBusy('refresh');
    setStatus(null);
    setError(null);
    const verified = await refreshUser();
    setBusy(null);
    if (!verified) {
      setStatus('Tu correo aún aparece pendiente de verificación. Revisa tu bandeja de entrada o carpeta de spam.');
    }
  };

  const handleResend = async () => {
    setBusy('resend');
    setStatus(null);
    setError(null);
    const res = await resendVerification();
    setBusy(null);
    if (res.error) setError(res.error);
    else setStatus('Enviamos un nuevo enlace de verificación a tu correo.');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f8f7f4] px-4 dark:bg-earth-900">
      <div className="card w-full max-w-md p-6 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-grove-100 text-grove-700">
          <MailCheck className="h-7 w-7" />
        </div>
        <div>
          <h1 className="font-serif text-xl font-bold text-earth-900 dark:text-earth-100">Verifica tu correo electrónico</h1>
          <p className="mt-2 text-sm text-earth-600 dark:text-earth-300">
            Enviamos un enlace de confirmación a <span className="font-semibold">{email}</span>. Ábrelo para activar tu cuenta y sincronizar tus datos.
          </p>
        </div>

        {status && <p className="rounded-xl bg-grove-50 px-3 py-2 text-xs text-grove-800">{status}</p>}
        {error && <p className="rounded-xl bg-clay-50 px-3 py-2 text-xs text-clay-700">{error}</p>}

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={() => void handleCheck()}
            disabled={busy !== null}
            className="btn-primary w-full justify-center"
          >
            <RefreshCw className={`h-4 w-4 ${busy === 'refresh' ? 'animate-spin' : ''}`} />
            Ya verifiqué mi correo
          </button>
          <button
            type="button"
            onClick={() => void handleResend()}
            disabled={busy !== null}
            className="btn-secondary w-full justify-center"
          >
            Reenviar correo de verificación
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="btn-ghost w-full justify-center text-clay-600"
          >
            <LogOut className="h-4 w-4" /> Usar otra cuenta
          </button>
        </div>
      </div>
    </div>
  );
}

function AppContent() {
  const { user, loading, authReady } = useAuth();

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-[#f8f7f4] dark:bg-earth-900" />;
  }
  if (!user) {
    return <LoginPage />;
  }
  if (!user.emailVerified) {
    return <EmailVerificationGate email={user.email} />;
  }

  return <FarmWorkspace key={user.id} user={user} authReady={authReady} />;
}

function FarmWorkspace({ user, authReady }: { user: AppUser; authReady: boolean }) {
  const [page, setPage] = useState<Page>('dashboard');
  const { data, update, isOnline, resetData, exportData, importData, cloudSynced } = useAppData(user.id, authReady);
  const { settings } = useSettings();

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else if (settings.theme === 'auto') {
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (isDark) root.classList.add('dark');
      else root.classList.remove('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const handleNavigate = (p: Page) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const farmName = data.farmConfig.farmName || 'Mi Finca';
  const showFloatingButton = page !== 'assistant';

  return (
    <I18nProvider lang={settings.language}>
      <div className="min-h-screen bg-[#f8f7f4] dark:bg-earth-900 transition-colors duration-300">
        <Sidebar current={page} onNavigate={handleNavigate} farmName={farmName} user={user} />

        <div className="md:pl-64">
          <MobileHeader current={page} farmName={farmName} user={user} onNavigate={handleNavigate} />

          <main className="min-w-0 w-full px-4 py-5 sm:px-6 lg:px-8 pb-24 md:pb-8 max-w-5xl mx-auto">
            {page === 'dashboard' && <Dashboard data={data} onNavigate={handleNavigate} isOnline={isOnline} cloudSynced={cloudSynced} />}

            {page === 'coffee' && data.farmConfig.modules.coffee && (
              <CoffeeModule data={data} update={update} />
            )}

            {page === 'rice' && data.farmConfig.modules.rice && (
              <RiceModule data={data} update={update} />
            )}

            {page === 'cacao' && data.farmConfig.modules.cacao && (
              <CacaoModule data={data} update={update} />
            )}

            {page === 'economics' && (
              <EconomicsPage data={data} update={update} />
            )}

            {page === 'carbon' && (
              <CarbonPage data={data} update={update} />
            )}

            {page === 'myfarm' && (
              <MyFarmPage
                data={data}
                update={update}
                isOnline={isOnline}
                cloudSynced={cloudSynced}
                onReset={resetData}
                onExport={exportData}
                onImport={importData}
                onNavigate={handleNavigate}
              />
            )}

            {page === 'assistant' && <AssistantPage data={data} />}

            {page === 'biomass' && <BiomassPage data={data} />}

            {page === 'docs' && <DocsPage />}

            {page === 'store' && <StorePage userId={user.id} />}

            {page === 'mystore' && <SellerCatalogPage userId={user.id} />}

            {page === 'settings' && (
              <SettingsPage user={user} onNavigate={handleNavigate} />
            )}

            {/* Fallback for disabled modules */
              ((page === 'coffee' && !data.farmConfig.modules.coffee) ||
               (page === 'rice' && !data.farmConfig.modules.rice) ||
               (page === 'cacao' && !data.farmConfig.modules.cacao)) && (
                <div className="text-center py-20">
                  <p className="text-sm text-earth-500 dark:text-earth-300">Este módulo está desactivado. Actívalo desde Mi Finca.</p>
                  <button onClick={() => handleNavigate('myfarm')} className="btn-primary mt-4">
                    Ir a Mi Finca
                  </button>
                </div>
              )
            }
          </main>
        </div>

        <BottomNav current={page} onNavigate={handleNavigate} />

        {/* Floating assistant button */}
        {showFloatingButton && (
          <button
            onClick={() => handleNavigate('assistant')}
            className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-grove-600 text-white shadow-xl hover:bg-grove-700 hover:scale-105 transition-all animate-scale-in dark:bg-grove-500 dark:hover:bg-grove-400"
            aria-label="Asistente IA"
          >
            <Sparkles className="h-6 w-6" />
            <span className="absolute -top-1 -right-1 flex h-3 w-3">
              <span className="absolute h-full w-full rounded-full bg-harvest-400 animate-ping opacity-75" />
              <span className="h-3 w-3 rounded-full bg-harvest-500" />
            </span>
          </button>
        )}
      </div>
    </I18nProvider>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
