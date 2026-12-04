export interface Provenance {
  source: string;
  observedAt: string;
  retrievedAt: string;
}
export interface Measurement extends Provenance {
  metric: string;
  value: number | null;
  unit: string;
}
export interface Forecast extends Measurement {
  validAt: string;
}
export interface CatalogSpot {
  id: string;
  name: string;
  city: string;
  country: string;
  source: string;
  latitude: number | null;
  longitude: number | null;
}
export interface WeatherProvider {
  weather(spotId: string): Promise<Measurement[] | null>;
}
export interface MarineForecastProvider {
  forecast(spotId: string): Promise<Forecast[] | null>;
}
export interface WaterQualityProvider {
  waterQuality(spotId: string): Promise<Measurement[] | null>;
}
export interface SurfSpotProvider {
  spots(): Promise<CatalogSpot[]>;
}
export interface EnvironmentalDatasetProvider {
  measurements(
    spotId: string,
    interval: { from: string; to: string },
  ): Promise<Measurement[] | null>;
}
export const unavailable: WeatherProvider &
  MarineForecastProvider &
  WaterQualityProvider &
  EnvironmentalDatasetProvider = {
  weather: async () => null,
  forecast: async () => null,
  waterQuality: async () => null,
  measurements: async () => null,
};
