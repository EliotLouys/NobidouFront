// hooks/useActivityStats.ts
import { useState, useMemo } from "react";
import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  isWithinInterval,
} from "date-fns";
import { StravaActivity } from "../types/strava";

export interface ActivityPeriodStats {
  count: number;
  distance: number;
  movingTime: number;
  calories: number;
  elevationGain: number;
  averageSpeed: number;
  maxSpeed: number;
  averageHeartrate: number | null;
  averageWatts: number | null;
  commuteCount: number;
  prCount: number;
  activities: StravaActivity[];
}

const EMPTY_STATS: ActivityPeriodStats = {
  count: 0,
  distance: 0,
  movingTime: 0,
  calories: 0,
  elevationGain: 0,
  averageSpeed: 0,
  maxSpeed: 0,
  averageHeartrate: null,
  averageWatts: null,
  commuteCount: 0,
  prCount: 0,
  activities: [],
};

function computeWeightedAverage(
  items: StravaActivity[],
  getValue: (act: StravaActivity) => number | undefined,
): number | null {
  let weightedSum = 0;
  let totalWeight = 0;

  for (const act of items) {
    const val = getValue(act);
    if (val !== undefined && val > 0) {
      const weight = act.moving_time > 0 ? act.moving_time : 1;
      weightedSum += val * weight;
      totalWeight += weight;
    }
  }

  return totalWeight > 0 ? weightedSum / totalWeight : null;
}

export function useActivityStats(activities: StravaActivity[]) {
  const [viewMode, setViewMode] = useState<"day" | "week">("week");
  const [selectedDate, setSelectedDate] = useState(new Date());

  const stats = useMemo<ActivityPeriodStats>(() => {
    if (!activities || activities.length === 0) {
      return EMPTY_STATS;
    }

    const start =
      viewMode === "day"
        ? startOfDay(selectedDate)
        : startOfWeek(selectedDate, { weekStartsOn: 1 });

    const end =
      viewMode === "day"
        ? endOfDay(selectedDate)
        : endOfWeek(selectedDate, { weekStartsOn: 1 });

    const periodActivities = activities
      .filter((act) => {
        if (!act.start_date) return false;
        const actDate = new Date(act.start_date);
        return isWithinInterval(actDate, { start, end });
      })
      .sort(
        (a, b) =>
          new Date(b.start_date).getTime() - new Date(a.start_date).getTime(),
      );

    if (periodActivities.length === 0) {
      return EMPTY_STATS;
    }

    const distance = periodActivities.reduce(
      (acc, curr) => acc + (curr.distance || 0),
      0,
    );
    const movingTime = periodActivities.reduce(
      (acc, curr) => acc + (curr.moving_time || 0),
      0,
    );
    const calories = periodActivities.reduce(
      (acc, curr) => acc + (curr.calories || 0),
      0,
    );
    const elevationGain = periodActivities.reduce(
      (acc, curr) => acc + (curr.total_elevation_gain || 0),
      0,
    );
    const maxSpeed = periodActivities.reduce(
      (max, curr) => Math.max(max, curr.max_speed || 0),
      0,
    );
    const commuteCount = periodActivities.filter((a) => Boolean(a.commute)).length;
    const prCount = periodActivities.reduce(
      (acc, curr) => acc + (curr.pr_count || 0),
      0,
    );

    // Exclut les séances sans distance (salle, danse, yoga...) du calcul de vitesse moyenne
    const distanceActivities = periodActivities.filter(
      (a) => (a.distance || 0) > 0 && (a.moving_time || 0) > 0,
    );
    const distanceWithMovement = distanceActivities.reduce(
      (acc, curr) => acc + (curr.distance || 0),
      0,
    );
    const timeWithDistance = distanceActivities.reduce(
      (acc, curr) => acc + (curr.moving_time || 0),
      0,
    );
    const averageSpeed =
      timeWithDistance > 0 ? distanceWithMovement / timeWithDistance : 0;
    const averageHeartrate = computeWeightedAverage(
      periodActivities,
      (a) => a.average_heartrate,
    );
    const averageWatts = computeWeightedAverage(
      periodActivities,
      (a) => a.average_watts,
    );

    return {
      count: periodActivities.length,
      distance,
      movingTime,
      calories,
      elevationGain,
      averageSpeed,
      maxSpeed,
      averageHeartrate,
      averageWatts,
      commuteCount,
      prCount,
      activities: periodActivities,
    };
  }, [activities, selectedDate, viewMode]);

  return { viewMode, setViewMode, selectedDate, setSelectedDate, stats };
}
