// types/strava.ts
export interface StravaActivity {
  id: number | string;
  id_str?: string;
  name: string;
  distance: number;
  moving_time: number;
  elapsed_time?: number;
  total_elevation_gain: number;
  start_date: string;
  type?: string;
  sport_type?: string;
  average_heartrate?: number;
  max_heartrate?: number;
  average_speed?: number;
  max_speed?: number;
  average_watts?: number;
  commute?: boolean;
  pr_count?: number;
  summary_polyline?: string;
  device_name?: string;
  calories?: number;
}
