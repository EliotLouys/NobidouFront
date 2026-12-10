export interface LatLng {
  lat: number;
  lng: number;
}

export interface ProjectedPoint {
  x: number;
  y: number;
}

export interface ProjectedPolyline {
  points: ProjectedPoint[];
  pathData: string;
  start: ProjectedPoint;
  end: ProjectedPoint;
  scaleBar: {
    label: string;
    widthPx: number;
  } | null;
}

const PACE_SPORTS = new Set([
  "Run",
  "VirtualRun",
  "TrailRun",
  "Walk",
  "Hike",
]);

const SPORT_META_MAP: Record<string, { icon: string; label: string }> = {
  Ride: { icon: "🚲", label: "Vélo" },
  EBikeRide: { icon: "⚡", label: "VAE" },
  VirtualRide: { icon: "🖥️", label: "Home Trainer" },
  GravelRide: { icon: "🚵", label: "Gravel" },
  MountainBikeRide: { icon: "🚵", label: "VTT" },
  EMountainBikeRide: { icon: "⚡", label: "VTTAE" },
  Handcycle: { icon: "🚲", label: "Handbike" },
  Velomobile: { icon: "🚲", label: "Vélomobile" },
  Run: { icon: "🏃", label: "Course" },
  VirtualRun: { icon: "🏃", label: "Tapis" },
  TrailRun: { icon: "⛰️", label: "Trail" },
  Walk: { icon: "🚶", label: "Marche" },
  Hike: { icon: "🥾", label: "Randonnée" },
  Workout: { icon: "💪", label: "Entraînement" },
  WeightTraining: { icon: "🏋️", label: "Musculation" },
  Crossfit: { icon: "🏋️", label: "CrossFit" },
  Weightlifting: { icon: "🏋️", label: "Haltérophilie" },
  Yoga: { icon: "🧘", label: "Yoga" },
  Pilates: { icon: "🧘", label: "Pilates" },
  HighIntensityIntervalTraining: { icon: "🔥", label: "HIIT" },
  Elliptical: { icon: "🏃", label: "Elliptique" },
  StairStepper: { icon: "🪜", label: "Stepper" },
  Swim: { icon: "🏊", label: "Natation" },
};

export const getSportMeta = (sportType?: string): { icon: string; label: string } => {
  if (!sportType) return { icon: "🏅", label: "Sport" };
  return SPORT_META_MAP[sportType] ?? { icon: "🏅", label: sportType };
};

export const isPaceSport = (sportType?: string): boolean =>
  Boolean(sportType && PACE_SPORTS.has(sportType));

export const formatDistanceKm = (meters: number, decimals = 2): string =>
  `${(meters / 1000).toFixed(decimals)} km`;

export const formatDuration = (seconds: number): string => {
  if (!seconds || seconds <= 0) return "0 min";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) {
    return `${h}h ${m < 10 ? "0" : ""}${m}m`;
  }
  if (m > 0) return `${m} min`;
  return `${Math.round(seconds)} s`;
};

export const formatSpeedOrPace = (
  metersPerSecond?: number,
  sportType?: string,
): string | null => {
  if (!metersPerSecond || metersPerSecond <= 0) return null;
  if (isPaceSport(sportType)) {
    const secondsPerKm = 1000 / metersPerSecond;
    const mins = Math.floor(secondsPerKm / 60);
    const secs = Math.round(secondsPerKm % 60);
    if (secs === 60) {
      return `${mins + 1}'00"/km`;
    }
    return `${mins}'${secs < 10 ? "0" : ""}${secs}"/km`;
  }
  return `${(metersPerSecond * 3.6).toFixed(1)} km/h`;
};

export const getSpeedMetricLabel = (sportType?: string): string =>
  isPaceSport(sportType) ? "Allure" : "Vitesse";

/**
 * Decodes a Google Encoded Polyline string (precision 1e-5) into lat/lng coordinates.
 */
export const decodePolyline = (encoded?: string | null): LatLng[] => {
  if (!encoded || encoded.length === 0) return [];

  const points: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte: number;

    do {
      if (index >= encoded.length) return points;
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    const deltaLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += deltaLat;

    result = 0;
    shift = 0;

    do {
      if (index >= encoded.length) return points;
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    const deltaLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += deltaLng;

    points.push({
      lat: lat / 1e5,
      lng: lng / 1e5,
    });
  }

  return points;
};

const NICE_SCALE_METERS = [
  50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 20000, 50000,
];

const formatScaleLabel = (meters: number): string =>
  meters >= 1000 ? `${meters / 1000} km` : `${meters} m`;

/**
 * Projects lat/lng coordinates onto an SVG canvas using cosine-corrected
 * equirectangular projection so route shapes preserve true proportions offline.
 */
export const projectPolylineToSvg = (
  coords: LatLng[],
  width: number,
  height: number,
  padding = 10,
): ProjectedPolyline | null => {
  if (coords.length < 2) return null;

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const pt of coords) {
    if (pt.lat < minLat) minLat = pt.lat;
    if (pt.lat > maxLat) maxLat = pt.lat;
    if (pt.lng < minLng) minLng = pt.lng;
    if (pt.lng > maxLng) maxLng = pt.lng;
  }

  const midLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
  const lngCorrection = Math.max(0.1, Math.cos(midLatRad));

  const rawWidth = (maxLng - minLng) * lngCorrection;
  const rawHeight = maxLat - minLat;

  const drawableWidth = Math.max(1, width - padding * 2);
  const drawableHeight = Math.max(1, height - padding * 2);

  let scale = 1;
  if (rawWidth === 0 && rawHeight === 0) {
    scale = 1;
  } else if (rawWidth === 0) {
    scale = drawableHeight / rawHeight;
  } else if (rawHeight === 0) {
    scale = drawableWidth / rawWidth;
  } else {
    scale = Math.min(drawableWidth / rawWidth, drawableHeight / rawHeight);
  }

  const projectedWidth = rawWidth * scale;
  const projectedHeight = rawHeight * scale;
  const offsetX = padding + (drawableWidth - projectedWidth) / 2;
  const offsetY = padding + (drawableHeight - projectedHeight) / 2;

  const points: ProjectedPoint[] = coords.map((pt) => ({
    x: offsetX + (pt.lng - minLng) * lngCorrection * scale,
    // Latitude increases northward, SVG y increases downward
    y: offsetY + (maxLat - pt.lat) * scale,
  }));

  const pathData = points
    .map((pt, idx) => `${idx === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(" ");

  // 1 degree of latitude ≈ 111,320 meters
  const metersPerUnit = 111320;
  const metersPerPx = scale > 0 ? metersPerUnit / scale : 0;

  let scaleBar: ProjectedPolyline["scaleBar"] = null;
  if (metersPerPx > 0) {
    const targetMaxWidthPx = width * 0.28;
    const maxMeters = targetMaxWidthPx * metersPerPx;
    const chosenMeters =
      [...NICE_SCALE_METERS].reverse().find((m) => m <= maxMeters) ??
      NICE_SCALE_METERS[0];
    const widthPx = chosenMeters / metersPerPx;
    if (widthPx >= 18 && widthPx <= width * 0.45) {
      scaleBar = {
        label: formatScaleLabel(chosenMeters),
        widthPx,
      };
    }
  }

  return {
    points,
    pathData,
    start: points[0],
    end: points[points.length - 1],
    scaleBar,
  };
};
