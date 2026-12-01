export enum AppTab {
  OVERVIEW = 'overview',
  PLOTS = 'plots',
  OBSERVATIONS = 'observations',
  VERIFY = 'verify',
}

export enum AuthMode {
  LOGIN = 'login',
  REGISTER = 'register',
}

export enum CropType {
  MAIZE = 'Maize',
  ARABICA_COFFEE = 'Arabica Coffee',
  TEA = 'Tea',
  BEANS = 'Common Beans',
  HASS_AVOCADO = 'Hass Avocado',
  SORGHUM = 'Sorghum',
  POTATOES = 'Irish Potatoes',
  VEGETABLES = 'Horticulture',
}

export enum SoilType {
  VOLCANIC_LOAM = 'Volcanic Loam',
  CLAY_LOAM = 'Clay Loam',
  SANDY_LOAM = 'Sandy Loam',
  RED_NITISOL = 'Red Nitisol',
  BLACK_COTTON = 'Black Cotton (Vertisol)',
}

export enum GrowthStage {
  GERMINATION = 'Germination',
  VEGETATIVE = 'Vegetative',
  FLOWERING = 'Flowering',
  FRUITING = 'Grain / Fruit Fill',
  MATURATION = 'Maturation',
  HARVEST = 'Harvest Ready',
}

export enum HealthStatus {
  OPTIMAL = 'Optimal',
  WATCH = 'Watch',
  ACTION_NEEDED = 'Action Needed',
}

export interface UserProfile {
  id: number;
  full_name: string;
  identifier: string;
  region: string;
}

export interface Plot {
  id: number;
  user_id: number;
  name: string;
  crop_type: string;
  soil_type: string;
  acreage: number;
  region: string;
  planting_date: string;
  created_at: string;
  observation_count: number;
  head_hash: string | null;
  last_observed_at: string | null;
}

export interface FieldObservation {
  id: number;
  plot_id: number;
  user_id: number;
  recorded_at: string;
  growth_stage: string;
  soil_moisture_pct: number;
  rainfall_mm: number;
  input_applied: string;
  notes: string;
  latitude: number | null;
  longitude: number | null;
  image_sha256: string;
  prev_hash: string;
  record_hash: string;
  attestation_sig: string;
}

export interface ChainLinkVerification {
  observation_id: number;
  recorded_at: string;
  prev_hash: string;
  record_hash: string;
  verified: boolean;
}

export interface ChainVerificationReport {
  plot_id: number;
  plot_name: string;
  valid: boolean;
  verified_count: number;
  broken_at_id: number | null;
  genesis_hash: string;
  head_hash: string | null;
  verified_at: string;
  links: ChainLinkVerification[];
}

export interface AgronomyAdvisory {
  id: number;
  plot_id: number;
  user_id: number;
  anchored_hash: string;
  health_status: HealthStatus | string;
  summary: string;
  irrigation_guidance: string;
  soil_nutrition: string;
  pest_watch: string;
  action_plan: string[];
  created_at: string;
}
