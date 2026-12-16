import { useWeather } from '@/hooks/useWeather';
import { useSettings } from '@/hooks/useSettings';
import { formatForecastWeekday, getWeatherLabel } from '@/lib/weatherService';
import { buildCropAlerts, type CropType } from '@/lib/cropAlerts';
import { CloudRain, Droplets, Thermometer, Wind, MapPin, Loader2, CloudSun } from 'lucide-react';
import { Alert } from '@/components/Alert';
import { Badge } from '@/components/UI';

interface CropWeatherPanelProps {
  crop: CropType;
  location?: string;
}

export function CropWeatherPanel({ crop, location }: CropWeatherPanelProps) {
  const { weather, forecast, loading, error, locationName } = useWeather(location);
  const { formatTemperature } = useSettings();

  if (loading) {
    return <div className="card flex items-center gap-2 p-4 text-sm text-earth-400 dark:text-zinc-400"><Loader2 className="h-4 w-4 animate-spin" />Cargando clima…</div>;
  }
  if (error || !weather) {
    return <Alert type="info">No se pudo cargar el clima. Las alertas estarán disponibles al volver la conexión.</Alert>;
  }

  const alerts = buildCropAlerts(crop, weather, forecast);
  const cropLabel = crop === 'cafe' ? 'cafetal' : crop === 'arroz' ? 'arrozal' : 'cacaotal';

  return (
    <div className="space-y-3">
      <div className="card p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CloudSun className="h-5 w-5 text-sky-500" />
            <h3 className="text-sm font-bold text-earth-800 dark:text-zinc-100">Clima para tu {cropLabel}</h3>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-earth-400 dark:text-zinc-400"><MapPin className="h-3 w-3" />{locationName}</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <WeatherChip icon={Thermometer} label="Temperatura" value={formatTemperature(weather.temperature)} color="text-clay-600 dark:text-clay-400" />
          <WeatherChip icon={Droplets} label="Humedad" value={`${weather.humidity}%`} color="text-sky-600 dark:text-sky-400" />
          <WeatherChip icon={CloudRain} label="Lluvia hoy" value={`${weather.precipitation} mm`} color="text-sky-600 dark:text-sky-400" />
          <WeatherChip icon={Wind} label="Viento" value={`${weather.windSpeed} km/h`} color="text-earth-500 dark:text-zinc-400" />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge color="sky" dot>{getWeatherLabel(weather.weatherCode)}</Badge>
          {weather.evapotranspiration > 0 && <Badge color="harvest">ET₀ {weather.evapotranspiration.toFixed(1)} mm/día</Badge>}
        </div>
      </div>

      {alerts.length > 0 && (
        <div className="space-y-2">
          {alerts.map((alert, index) => {
            const Icon = alert.icon;
            if (alert.level === 'info') {
              return <Alert key={index} type="info" title={alert.title}>{alert.message}</Alert>;
            }
            return (
              <div key={index} className={`rounded-2xl border p-3 flex items-start gap-2.5 ${
                alert.level === 'danger' ? 'bg-clay-50 border-clay-200 dark:bg-clay-950/40 dark:border-clay-900' : 'bg-harvest-50 border-harvest-200 dark:bg-harvest-950/40 dark:border-harvest-900'
              }`}>
                <Icon className={`h-4 w-4 flex-shrink-0 mt-0.5 ${alert.level === 'danger' ? 'text-clay-600 dark:text-clay-400' : 'text-harvest-600 dark:text-harvest-400'}`} />
                <div>
                  <p className={`text-xs font-bold ${alert.level === 'danger' ? 'text-clay-700 dark:text-clay-300' : 'text-harvest-700 dark:text-harvest-300'}`}>{alert.title}</p>
                  <p className="text-[11px] leading-relaxed text-earth-600 dark:text-zinc-300 mt-0.5">{alert.message}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {forecast.length > 0 && (
        <div className="card p-4">
          <p className="mb-2 text-xs font-semibold text-earth-500 dark:text-zinc-400">Pronóstico 5 días</p>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {forecast.map((d, i) => (
              <div key={d.date} className="flex-shrink-0 rounded-xl bg-earth-50 dark:bg-[#1a1a1f] dark:border dark:border-zinc-800 px-3 py-2 text-center min-w-[68px]">
                <p className="text-[10px] font-medium text-earth-500 dark:text-zinc-400">{i === 0 ? 'Hoy' : formatForecastWeekday(d.date)}</p>
                <p className="text-xs font-bold text-earth-900 dark:text-zinc-100 tabular-nums">{formatTemperature(d.tempMax)}</p>
                <p className="text-[10px] text-earth-400 dark:text-zinc-500 tabular-nums">{formatTemperature(d.tempMin)}</p>
                <div className="mt-1 flex items-center justify-center gap-0.5">
                  <CloudRain className="h-2.5 w-2.5 text-sky-400" />
                  <span className="text-[10px] font-medium text-sky-600 dark:text-sky-400 tabular-nums">{d.precipitationProb}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function WeatherChip({ icon: Icon, label, value, color }: { icon: typeof Thermometer; label: string; value: string; color: string }) {
  return (
    <div className="rounded-xl bg-earth-50 dark:bg-[#1a1a1f] dark:border dark:border-zinc-800 p-2.5">
      <Icon className={`h-4 w-4 ${color} mb-1`} />
      <p className="text-[10px] font-medium text-earth-500 dark:text-zinc-400">{label}</p>
      <p className="text-sm font-bold text-earth-800 dark:text-zinc-100 tabular-nums">{value}</p>
    </div>
  );
}
