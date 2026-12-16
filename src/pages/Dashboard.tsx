import type { Page, AppData } from '@/types';
import { StatCard } from '@/components/StatCard';
import { Alert } from '@/components/Alert';
import { Badge } from '@/components/UI';
import {
  Coffee, Wheat, CloudSun, Calendar,
  Sprout, Droplets, Bell, ArrowRight, Wifi, WifiOff,
  Leaf, Thermometer, Droplet, Wind, Search, MapPin,
  Sun, Cloud, CloudRain, AlertTriangle, Eye, Loader2,
} from 'lucide-react';
import { formatDate, daysUntil } from '@/hooks/useAppData';
import { useWeather } from '@/hooks/useWeather';
import { formatForecastWeekday, getWeatherLabel } from '@/lib/weatherService';
import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { useSettings } from '@/hooks/useSettings';
import { resolveDocPath } from '@/lib/localGuides';

interface DashboardProps {
  data: AppData;
  onNavigate: (page: Page) => void;
  isOnline: boolean;
  cloudSynced?: boolean;
  cloudLoading?: boolean;
}

export function Dashboard({ data, onNavigate, isOnline, cloudSynced }: DashboardProps) {
  const { t, lang } = useI18n();
  const { formatTemperature } = useSettings();
  const locationQuery = data.farmConfig.location || undefined;
  const { weather, forecast, fungalRisk, loading, locationName, searchLocation } = useWeather(locationQuery);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');

  const activeModules = Object.entries(data.farmConfig.modules)
    .filter(([, v]) => v).length;

  const upcomingEvents = data.events
    .filter(e => !e.done && daysUntil(e.date) <= 7 && daysUntil(e.date) >= -1)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 4);

  const pendingAlerts = data.ricePlots.filter(p => p.soilMoisture < 30).length;

  const moduleCards = [
    {
      page: 'coffee' as Page,
      icon: Coffee,
      title: 'Café',
      desc: lang === 'en' ? 'AI diagnosis, soil analysis, and agronomic recommendations.' : lang === 'pt' ? 'Diagnóstico por IA, análise do solo e recomendações agronômicas.' : 'Diagnóstico por IA, análisis de suelo y recomendaciones agronómicas.',
      color: 'bg-harvest-500',
      bg: 'bg-harvest-50 dark:bg-harvest-950/50',
      text: 'text-harvest-700 dark:text-harvest-300',
      count: data.coffeeDiagnoses.length,
      countLabel: lang === 'en' ? 'diagnoses' : lang === 'pt' ? 'diagnósticos' : 'diagnósticos',
      enabled: data.farmConfig.modules.coffee,
      img: resolveDocPath('/docs/es/cafe/image.png'),
    },
    {
      page: 'rice' as Page,
      icon: Wheat,
      title: 'Arroz',
      desc: lang === 'en' ? 'SIPAS planner, smart irrigation, and agroclimatic monitoring.' : lang === 'pt' ? 'Planejador SIPAS, irrigação inteligente e monitoramento agroclimático.' : 'Planificador SIPAS, riego inteligente y monitoreo agroclimático.',
      color: 'bg-sky-500',
      bg: 'bg-sky-50 dark:bg-sky-950/50',
      text: 'text-sky-700 dark:text-sky-300',
      count: data.ricePlots.length,
      countLabel: lang === 'en' ? 'plots' : lang === 'pt' ? 'lotes' : 'lotes',
      enabled: data.farmConfig.modules.rice,
      img: resolveDocPath('/docs/es/arroz/image~1png.png'),
    },
    {
      page: 'cacao' as Page,
      icon: Sprout,
      title: 'Cacao',
      desc: lang === 'en' ? 'Cocoa lots, tree counts, and harvest records.' : lang === 'pt' ? 'Lotes de cacau, contagem de árvores e registros de colheita.' : 'Lotes de cacao, conteo de árboles y registro de cosechas.',
      color: 'bg-earth-700',
      bg: 'bg-earth-100 dark:bg-zinc-800',
      text: 'text-earth-700 dark:text-zinc-300',
      count: data.cacaoLots.length,
      countLabel: lang === 'en' ? 'lots' : lang === 'pt' ? 'lotes' : 'lotes',
      enabled: data.farmConfig.modules.cacao,
      img: resolveDocPath('/docs/es/cacao/image.jpg'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-grove-800 text-white animate-slide-up">
        <div className="absolute inset-0 opacity-20">
          <img
            src={resolveDocPath('/docs/es/arroz/image~1png.png')}
            alt="Farmland"
            className="h-full w-full object-cover"
          />
        </div>
        <div className="relative px-6 py-7 sm:px-8 sm:py-9">
          <div className="flex items-center gap-2 mb-2">
            <Badge color="grove" dot>{t('dash.operational')}</Badge>
            <span className={`inline-flex items-center gap-1 text-xs font-medium ${isOnline ? 'text-grove-200' : 'text-harvest-200'}`}>
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {isOnline ? (cloudSynced ? t('dash.synced') : t('farm.syncing_badge')) : t('dash.offline_mode')}
            </span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-balance">
            {t('dash.welcome')} {data.farmConfig.farmName}
          </h1>
          <p className="mt-1.5 text-sm text-grove-100 max-w-lg">
            {t('dash.tagline')}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {moduleCards.filter(m => m.enabled).map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.page}
                  onClick={() => onNavigate(m.page)}
                  className="inline-flex items-center gap-2 rounded-xl bg-white/15 backdrop-blur px-4 py-2 text-sm font-semibold text-white hover:bg-white/25 transition-all active:scale-95"
                >
                  <Icon className="h-4 w-4" />
                  {m.title}
                  <ArrowRight className="h-3.5 w-3.5 opacity-70" />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Weather strip — Real data from Open-Meteo */}
      <div className="card p-4 animate-slide-up" style={{ animationDelay: '60ms' }}>
        <div className="flex items-center gap-2 mb-3">
          <CloudSun className="h-5 w-5 text-sky-500" />
          <h2 className="text-sm font-bold text-earth-800 dark:text-zinc-100">{t('dash.weather')}</h2>
          <div className="ml-auto flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs text-earth-400 dark:text-zinc-400">
              <MapPin className="h-3 w-3" />
              {locationName}
            </span>
            <button
              onClick={() => setSearchOpen(s => !s)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-earth-400 hover:bg-earth-100 hover:text-earth-600 dark:text-zinc-400 dark:hover:bg-[#1a1a1f] dark:hover:text-zinc-200 transition-colors"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="mb-3 flex gap-2 animate-slide-down">
            <input
              type="text"
              value={searchValue}
              onChange={e => setSearchValue(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && searchValue.trim()) { searchLocation(searchValue); setSearchOpen(false); setSearchValue(''); } }}
              placeholder={lang === 'en' ? 'Search city or district...' : lang === 'pt' ? 'Buscar cidade ou distrito...' : 'Buscar ciudad o distrito...'}
              className="input py-2 text-sm"
              autoFocus
            />
            <button
              onClick={() => { if (searchValue.trim()) { searchLocation(searchValue); setSearchOpen(false); setSearchValue(''); } }}
              className="btn-primary py-2 px-3 text-sm shrink-0"
            >
              Buscar
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-8 text-earth-400 dark:text-zinc-400">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span className="ml-2 text-sm">{t('dash.weather_loading')}</span>
          </div>
        ) : weather ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
              <WeatherChip icon={Thermometer} label={t('dash.temp')} value={formatTemperature(weather.temperature)} sub={`Sensación ${formatTemperature(weather.feelsLike)}`} color="text-clay-600 dark:text-clay-400" />
              <WeatherChip icon={Droplet} label={t('dash.humidity')} value={`${weather.humidity}%`} sub={weather.uvIndex > 6 ? `UV ${weather.uvIndex} alto` : `UV ${weather.uvIndex}`} color="text-sky-600 dark:text-sky-400" />
              <WeatherChip icon={Droplets} label={t('dash.rain')} value={`${weather.precipitation}mm`} color="text-sky-600 dark:text-sky-400" />
              <WeatherChip icon={Wind} label={t('dash.wind')} value={`${weather.windSpeed} km/h`} color="text-earth-500 dark:text-zinc-400" />
            </div>

            {/* Weather condition + Evapotranspiration */}
            <div className="flex items-center gap-3 flex-wrap mb-3">
              <Badge color="sky" dot>
                {getWeatherLabel(weather.weatherCode)}
              </Badge>
              {weather.evapotranspiration > 0 && (
                <Badge color="harvest">
                  <Sun className="h-3 w-3" /> ET₀ {weather.evapotranspiration.toFixed(1)} mm/día
                </Badge>
              )}
            </div>

            {/* 5-day forecast */}
            {forecast.length > 0 && (
              <div className="border-t border-earth-100 dark:border-zinc-800 pt-3">
                <p className="text-xs font-semibold text-earth-500 dark:text-zinc-400 mb-2">{t('dash.forecast')}</p>
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                  {forecast.map((d, i) => (
                    <div key={d.date} className="flex-shrink-0 rounded-xl bg-earth-50 dark:bg-[#1a1a1f] dark:border dark:border-zinc-800 px-3 py-2 text-center min-w-[68px]">
                      <p className="text-[10px] font-medium text-earth-500 dark:text-zinc-400">
                        {i === 0 ? t('dash.today') : formatForecastWeekday(d.date, lang === 'pt' ? 'pt-BR' : lang)}
                      </p>
                      <div className="my-1 flex justify-center">
                        <ForecastIcon code={d.weatherCode} />
                      </div>
                      <p className="text-xs font-bold text-earth-900 dark:text-zinc-100 tabular-nums">{formatTemperature(d.tempMax)}</p>
                      <p className="text-[10px] text-earth-400 dark:text-zinc-500 tabular-nums">{formatTemperature(d.tempMin)}</p>
                      <div className="mt-1 flex items-center justify-center gap-0.5">
                        <Droplets className="h-2.5 w-2.5 text-sky-400" />
                        <span className="text-[10px] font-medium text-sky-600 dark:text-sky-400 tabular-nums">{d.precipitationProb}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Fungal risk alert */}
            {fungalRisk && fungalRisk.level !== 'bajo' && (
              <div className={`mt-3 rounded-xl border p-3 flex items-start gap-2.5 animate-slide-down ${
                fungalRisk.level === 'critico' ? 'bg-clay-50 border-clay-200 dark:bg-clay-950/40 dark:border-clay-900' :
                fungalRisk.level === 'alto' ? 'bg-harvest-50 border-harvest-200 dark:bg-harvest-950/40 dark:border-harvest-900' :
                'bg-sky-50 border-sky-200 dark:bg-sky-950/40 dark:border-sky-900'
              }`}>
                <AlertTriangle className={`h-4 w-4 flex-shrink-0 mt-0.5 ${
                  fungalRisk.level === 'critico' ? 'text-clay-600 dark:text-clay-400' :
                  fungalRisk.level === 'alto' ? 'text-harvest-600 dark:text-harvest-400' :
                  'text-sky-600 dark:text-sky-400'
                }`} />
                <div>
                  <p className={`text-xs font-bold ${
                    fungalRisk.level === 'critico' ? 'text-clay-700 dark:text-clay-300' :
                    fungalRisk.level === 'alto' ? 'text-harvest-700 dark:text-harvest-300' :
                    'text-sky-700 dark:text-sky-300'
                  }`}>
                    {t('dash.fungal_risk')}: {fungalRisk.level.toUpperCase()} ({fungalRisk.score}/100)
                  </p>
                  <p className="text-[11px] text-earth-600 dark:text-zinc-300 mt-0.5">{fungalRisk.reason}</p>
                  <p className="text-[10px] text-earth-400 dark:text-zinc-400 mt-1">
                    {t('dash.fungal_tip')}
                  </p>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="py-6 text-center text-sm text-earth-400 dark:text-zinc-400">
            {t('dash.weather_error')}
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard icon={<Leaf className="h-5 w-5" />} label={t('dash.modules_active')} value={activeModules} color="grove" />
        <StatCard icon={<Coffee className="h-5 w-5" />} label={t('dash.coffee_diag')} value={data.coffeeDiagnoses.length} color="harvest" />
        <StatCard icon={<Wheat className="h-5 w-5" />} label={t('dash.rice_plots')} value={data.ricePlots.length} color="sky" />
        <StatCard
          icon={<Sprout className="h-5 w-5" />}
          label={lang === 'en' ? 'Cocoa Lots' : lang === 'pt' ? 'Lotes de Cacau' : 'Lotes de Cacao'}
          value={data.cacaoLots.length}
          color="grove"
        />
      </div>

      {/* Alerts */}
      {pendingAlerts > 0 && (
        <Alert type="warning" title={t('dash.attention')}>
          Tienes {pendingAlerts} alerta(s) activa(s) en tus módulos. Revisa los detalles en cada sección.
        </Alert>
      )}

      {/* Module cards */}
      <div>
        <h2 className="section-title mb-3">{t('dash.modules')}</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {moduleCards.map((m, i) => {
              if (!m.enabled) {
              return (
                <div key={m.page} className="card p-5 opacity-60">
                  <div className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ${m.bg} ${m.text}`}>
                    <m.icon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-3 text-base font-bold text-earth-800 dark:text-zinc-100">{m.title}</h3>
                  <p className="mt-1 text-sm text-earth-500 dark:text-zinc-400">{t('dash.module_disabled')}</p>
                  <button onClick={() => onNavigate('myfarm')} className="mt-3 text-sm font-semibold text-grove-600 dark:text-grove-400 hover:underline">
                    {t('dash.activate')} →
                  </button>
                </div>
              );
            }
            const Icon = m.icon;
            return (
              <button
                key={m.page}
                onClick={() => onNavigate(m.page)}
                className="card card-hover overflow-hidden text-left animate-slide-up"
                style={{ animationDelay: `${i * 80}ms` }}
              >
                <div className="relative h-32 overflow-hidden">
                  <img src={m.img} alt={m.title} className="h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
                  <div className={`absolute top-3 left-3 inline-flex h-9 w-9 items-center justify-center rounded-xl ${m.color} text-white shadow-md`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="absolute bottom-3 right-3">
                    <Badge color="gray">{m.count} {m.countLabel}</Badge>
                  </div>
                </div>
                <div className="p-4">
                  <h3 className="text-base font-bold text-earth-900 dark:text-zinc-100">{m.title}</h3>
                  <p className="mt-1 text-sm text-earth-500 dark:text-zinc-400 leading-relaxed">{m.desc}</p>
                  <span className={`mt-3 inline-flex items-center gap-1 text-sm font-semibold ${m.text}`}>
                    {t('dash.open_module')} <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Upcoming events */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Calendar className="h-5 w-5 text-grove-600 dark:text-grove-400" />
          <h2 className="section-title">{t('dash.upcoming')}</h2>
        </div>
        {upcomingEvents.length === 0 ? (
          <div className="card p-6 text-center text-sm text-earth-500 dark:text-zinc-400">
            {t('dash.no_events')}
          </div>
        ) : (
          <div className="space-y-2">
            {upcomingEvents.map((e) => {
              const days = daysUntil(e.date);
              const urgencyStyles = days < 0
                ? { iconBox: 'bg-clay-100 text-clay-600 dark:bg-clay-950/60 dark:text-clay-300', text: 'text-clay-600 dark:text-clay-400' }
                : days <= 2
                ? { iconBox: 'bg-harvest-100 text-harvest-600 dark:bg-harvest-950/60 dark:text-harvest-300', text: 'text-harvest-600 dark:text-harvest-400' }
                : { iconBox: 'bg-sky-100 text-sky-600 dark:bg-sky-950/60 dark:text-sky-300', text: 'text-sky-600 dark:text-sky-400' };
              return (
                <div key={e.id} className="card p-4 flex items-center gap-3">
                  <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${urgencyStyles.iconBox}`}>
                    <EventIcon type={e.type} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-earth-800 dark:text-zinc-100 truncate">{e.title}</p>
                    <p className="text-xs text-earth-500 dark:text-zinc-400 truncate">{e.description}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs font-bold text-earth-700 dark:text-zinc-300 tabular-nums">{formatDate(e.date)}</p>
                    <p className={`text-xs font-medium ${urgencyStyles.text}`}>
                      {days < 0 ? t('dash.overdue') : days === 0 ? t('dash.today') : `${t('dash.in_days')} ${days}d`}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick tips */}
      <div className="card p-5 bg-grove-50 border-grove-200 dark:bg-grove-950/35 dark:border-grove-900">
        <div className="flex items-start gap-3">
          <Sprout className="h-5 w-5 text-grove-600 dark:text-grove-400 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold text-grove-900 dark:text-grove-200">{t('dash.tip_title')}</h3>
            <p className="mt-1 text-sm text-grove-800 dark:text-grove-300">
              {t('dash.tip_text')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function WeatherChip({ icon: Icon, label, value, sub, color }: { icon: typeof Thermometer; label: string; value: string; sub?: string; color: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl bg-earth-50 dark:bg-[#1a1a1f] dark:border dark:border-zinc-800 px-3 py-2.5">
      <Icon className={`h-5 w-5 ${color}`} />
      <div>
        <p className="text-xs text-earth-500 dark:text-zinc-400 font-medium">{label}</p>
        <p className="text-sm font-bold text-earth-800 dark:text-zinc-100 tabular-nums">{value}</p>
        {sub && <p className="text-[10px] text-earth-400 dark:text-zinc-500">{sub}</p>}
      </div>
    </div>
  );
}

function ForecastIcon({ code }: { code: number }) {
  if (code <= 1) return <Sun className="h-5 w-5 text-harvest-500" />;
  if (code <= 3) return <Cloud className="h-5 w-5 text-earth-400" />;
  if (code <= 48) return <Eye className="h-5 w-5 text-earth-400" />;
  if (code <= 67) return <CloudRain className="h-5 w-5 text-sky-500" />;
  if (code <= 75) return <CloudRain className="h-5 w-5 text-sky-300" />;
  if (code <= 82) return <CloudRain className="h-5 w-5 text-sky-500" />;
  if (code >= 95) return <CloudRain className="h-5 w-5 text-clay-500" />;
  return <Cloud className="h-5 w-5 text-earth-400" />;
}

function EventIcon({ type }: { type: string }) {
  switch (type) {
    case 'rotacion': return <Sprout className="h-5 w-5" />;
    case 'riego': return <Droplets className="h-5 w-5" />;
    case 'diagnostico': return <Coffee className="h-5 w-5" />;
    default: return <Bell className="h-5 w-5" />;
  }
}
