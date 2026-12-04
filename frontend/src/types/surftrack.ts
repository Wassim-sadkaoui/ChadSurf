export interface SurfSpot {
  id: string;
  name: string;
  region: string;
  country: string;
  image: string;
  wave: string;
  wind: number | null;
  period: number | null;
  quality: "Good" | "Fair" | "Excellent" | null;
  type: string;
  observations: number;
  x: number;
  y: number;
}
export interface SurfSession {
  id: string;
  spotId: string;
  date: string;
  duration: number;
  waves: number;
  report: boolean;
}
export interface ObservationReport {
  id: string;
  spotId: string;
  date: string;
  swimmers: number;
  participants: number;
  boats: number;
  boatTypes: string[];
  pollution: string[];
  products: string[];
  notes: string;
  photos: string[];
}
export interface UserProfile {
  name: string;
  email: string;
  location: string;
  level: string;
  units: string;
  publicProfile: boolean;
  researchConsent: boolean;
}
export interface ForecastPoint {
  time: string;
  wave: number;
  swell: number;
  tide: number;
  wind: number;
}
export interface ResearchObservation {
  id: string;
  spotId: string;
  date: string;
  category: string;
  count: number;
  status: string;
}
