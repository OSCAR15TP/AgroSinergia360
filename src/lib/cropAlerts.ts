import { AlertTriangle, CloudRain, Droplets, Sun } from 'lucide-react';
import type { ForecastDay, WeatherData } from '@/lib/weatherService';

export type CropType = 'cafe' | 'arroz' | 'cacao';

export interface CropAlert {
  level: 'info' | 'warning' | 'danger';
  title: string;
  message: string;
  icon: typeof AlertTriangle;
}

function sumRainNextDays(days: ForecastDay[], count: number): number {
  return days.slice(0, count).reduce((sum, d) => sum + d.precipitation, 0);
}

function avgHumidityNextDays(days: ForecastDay[], count: number): number {
  const slice = days.slice(0, count);
  if (slice.length === 0) return 0;
  return Math.round(slice.reduce((sum, d) => sum + d.humidity, 0) / slice.length);
}

function maxTempNextDays(days: ForecastDay[], count: number): number {
  return Math.max(...days.slice(0, count).map((d) => d.tempMax), 0);
}

export function buildCropAlerts(crop: CropType, weather: WeatherData, forecast: ForecastDay[]): CropAlert[] {
  const alerts: CropAlert[] = [];
  const rain3d = sumRainNextDays(forecast, 3);
  const humidity3d = avgHumidityNextDays(forecast, 3);
  const tempMax3d = maxTempNextDays(forecast, 3);

  if (crop === 'cafe') {
    if (humidity3d > 80 && tempMax3d >= 20 && tempMax3d <= 28) {
      alerts.push({
        level: humidity3d > 90 ? 'danger' : 'warning',
        title: 'Riesgo alto de roya del cafeto',
        message: `Humedad promedio ${humidity3d}% y temperaturas de ${tempMax3d}°C favorecen la roya. Revisa las hojas del tercio inferior y mejora la aireación del cafetal con poda y deshierbe.`,
        icon: AlertTriangle,
      });
    }
    if (rain3d > 30) {
      alerts.push({
        level: 'warning',
        title: 'Lluvia abundante en los próximos días',
        message: `Se esperan unos ${rain3d.toFixed(0)} mm en 3 días. Revisa el drenaje del cafetal para evitar encharcamiento y pudrición de raíces.`,
        icon: CloudRain,
      });
    }
    if (weather.evapotranspiration > 5 && rain3d < 5) {
      alerts.push({
        level: 'info',
        title: 'Clima seco, vigila la sombra',
        message: `La evapotranspiración es alta (${weather.evapotranspiration.toFixed(1)} mm/día) y la lluvia prevista es baja. Asegura buena sombra para las plántulas y riega si es época seca.`,
        icon: Sun,
      });
    }
  }

  if (crop === 'arroz') {
    if (weather.evapotranspiration > 4.5 && rain3d < 10) {
      alerts.push({
        level: 'warning',
        title: 'Necesidad de riego',
        message: `Evapotranspiración alta (${weather.evapotranspiration.toFixed(1)} mm/día) y poca lluvia prevista (${rain3d.toFixed(0)} mm en 3 días). Revisa la lámina de agua de los lotes en producción.`,
        icon: Droplets,
      });
    }
    if (rain3d > 50) {
      alerts.push({
        level: 'danger',
        title: 'Riesgo de encharcamiento',
        message: `Se esperan unos ${rain3d.toFixed(0)} mm en 3 días. Prepara el drenaje de los lotes para evitar el ahogamiento del arroz, sobre todo en macollamiento.`,
        icon: CloudRain,
      });
    }
    if (humidity3d > 85 && tempMax3d >= 25 && tempMax3d <= 32) {
      alerts.push({
        level: 'warning',
        title: 'Condiciones para enfermedades foliares',
        message: `Humedad ${humidity3d}% y temperatura de ${tempMax3d}°C favorecen manchas foliares como pyricularia. Vigila las hojas y conserva la humedad del lote controlada.`,
        icon: AlertTriangle,
      });
    }
  }

  if (crop === 'cacao') {
    if (rain3d > 25) {
      alerts.push({
        level: rain3d > 50 ? 'danger' : 'warning',
        title: 'Riesgo de monilia y pudrición',
        message: `Se esperan unos ${rain3d.toFixed(0)} mm en 3 días. La lluvia prolongada favorece la monilia y la pudrición de mazorcas. Revisa mazorcas con manchas o deformaciones y retira las enfermas.`,
        icon: CloudRain,
      });
    }
    if (humidity3d > 85) {
      alerts.push({
        level: 'warning',
        title: 'Vigila la escoba de bruja',
        message: `Humedad promedio ${humidity3d}% propaga la escoba de bruja. Poda las ramas con brotes deformes y mejora la ventilación del cacaotal regulando la sombra.`,
        icon: AlertTriangle,
      });
    }
    if (tempMax3d > 34) {
      alerts.push({
        level: 'info',
        title: 'Calor intenso, ajusta la sombra',
        message: `Temperaturas máximas de ${tempMax3d}°C estresan el cacao. Mantén buena sombra con árboles compañeros y riega las plántulas jóvenes.`,
        icon: Sun,
      });
    }
  }

  return alerts;
}
