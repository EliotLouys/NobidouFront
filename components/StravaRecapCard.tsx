import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { StravaActivity } from "../types/strava";
import { SportFilterType } from "../context/StravaContext";
import PolylineMap from "./PolylineMap";
import ActivityDetailModal from "./ActivityDetailModal";
import {
  formatDistanceKm,
  formatDuration,
  formatSpeedOrPace,
  getSpeedMetricLabel,
  getSportMeta,
  isPaceSport,
} from "../utils/strava";

interface Props {
  count: number;
  distance: number;
  movingTime: number;
  elevationGain: number;
  averageSpeed: number;
  maxSpeed: number;
  averageHeartrate: number | null;
  averageWatts: number | null;
  commuteCount: number;
  prCount: number;
  stravaCalories: number;
  activities: StravaActivity[];
  sportFilter?: SportFilterType;
}

export default function StravaRecapCard({
  count,
  distance,
  movingTime,
  elevationGain,
  averageSpeed,
  maxSpeed,
  averageHeartrate,
  averageWatts,
  commuteCount,
  prCount,
  stravaCalories,
  activities,
  sportFilter,
}: Props) {
  const [selectedActivity, setSelectedActivity] =
    useState<StravaActivity | null>(null);

  const distanceActivities = activities.filter((act) => (act.distance || 0) > 0);
  const allPaceActivities =
    distanceActivities.length > 0 &&
    distanceActivities.every((act) => isPaceSport(act.sport_type ?? act.type));
  const speedSportRef =
    sportFilter !== "Ride" && allPaceActivities ? "Run" : "Ride";
  const speedLabel = getSpeedMetricLabel(speedSportRef);
  const avgSpeedDisplay = formatSpeedOrPace(averageSpeed, speedSportRef) ?? "--";
  const maxSpeedDisplay = formatSpeedOrPace(maxSpeed, speedSportRef);

  const sixthMetric =
    averageWatts && averageWatts > 0
      ? { label: "Puiss. moy.", value: `${Math.round(averageWatts)} W` }
      : prCount > 0
        ? { label: "Records (PR)", value: `🏅 ${prCount}` }
        : {
            label: `${speedLabel} max`,
            value: maxSpeedDisplay ?? "--",
          };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>
            {count === 0
              ? "Aucune sortie sur la période"
              : `${count} sortie${count > 1 ? "s" : ""}`}
          </Text>
          {commuteCount > 0 && (
            <View style={styles.commutePill}>
              <Text style={styles.commutePillText}>
                🚲 {commuteCount} vélotaf
              </Text>
            </View>
          )}
        </View>

        <View style={styles.kcalPill}>
          <Text style={styles.kcalPillText}>
            🔥 {Math.round(stravaCalories)} kcal
          </Text>
        </View>
      </View>

      <View style={styles.metricsGrid}>
        <View style={styles.metricBox}>
          <Text style={styles.metricValue}>{formatDistanceKm(distance, 1)}</Text>
          <Text style={styles.metricLabel}>Distance</Text>
        </View>
        <View style={styles.metricBox}>
          <Text style={styles.metricValue}>{formatDuration(movingTime)}</Text>
          <Text style={styles.metricLabel}>Temps actif</Text>
        </View>
        <View style={styles.metricBox}>
          <Text style={styles.metricValue}>+{Math.round(elevationGain)} m</Text>
          <Text style={styles.metricLabel}>Dénivelé</Text>
        </View>
        <View style={styles.metricBox}>
          <Text style={[styles.metricValue, { color: "#fc4c02" }]}>
            {avgSpeedDisplay}
          </Text>
          <Text style={styles.metricLabel}>{speedLabel} moy.</Text>
        </View>
        <View style={styles.metricBox}>
          <Text style={styles.metricValue}>
            {averageHeartrate ? `${Math.round(averageHeartrate)} bpm` : "--"}
          </Text>
          <Text style={styles.metricLabel}>FC moy.</Text>
        </View>
        <View style={styles.metricBox}>
          <Text style={styles.metricValue}>{sixthMetric.value}</Text>
          <Text style={styles.metricLabel}>{sixthMetric.label}</Text>
        </View>
      </View>

      {activities.length > 0 && (
        <View style={styles.listSection}>
          <Text style={styles.listHeading}>Sorties de la période</Text>
          {activities.map((act, index) => {
            const actSport = act.sport_type ?? act.type;
            const sportMeta = getSportMeta(actSport);
            const hasPolyline = Boolean(
              act.summary_polyline && act.summary_polyline.length > 0,
            );
            const actAvgSpeed =
              act.average_speed && act.average_speed > 0
                ? act.average_speed
                : act.moving_time > 0
                  ? act.distance / act.moving_time
                  : undefined;
            const actSpeedStr = formatSpeedOrPace(actAvgSpeed, actSport);
            const actDateStr = new Date(act.start_date).toLocaleDateString(
              "fr-FR",
              { weekday: "short", day: "numeric", month: "short" },
            );

            return (
              <TouchableOpacity
                key={act.id_str ?? String(act.id)}
                style={[
                  styles.activityRow,
                  index === activities.length - 1 && styles.activityRowLast,
                ]}
                onPress={() => setSelectedActivity(act)}
                activeOpacity={0.75}
              >
                {hasPolyline ? (
                  <PolylineMap
                    polyline={act.summary_polyline}
                    variant="thumbnail"
                    width={56}
                    height={42}
                  />
                ) : (
                  <View style={styles.iconFallback}>
                    <Text style={styles.iconFallbackText}>{sportMeta.icon}</Text>
                  </View>
                )}

                <View style={styles.activityInfo}>
                  <View style={styles.activityTitleRow}>
                    <Text style={styles.activityName} numberOfLines={1}>
                      {act.name}
                    </Text>
                    {act.commute && <Text style={styles.commuteEmoji}>🚲</Text>}
                  </View>
                  <Text style={styles.activityMeta} numberOfLines={1}>
                    {actDateStr} · {formatDistanceKm(act.distance, 1)} ·{" "}
                    {formatDuration(act.moving_time)}
                    {actSpeedStr ? ` · ${actSpeedStr}` : ""}
                  </Text>
                </View>

                <View style={styles.activityRight}>
                  <Text style={styles.activityKcal}>
                    {act.calories ? `${Math.round(act.calories)} kcal` : "--"}
                  </Text>
                  <Text style={styles.chevron}>›</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      <ActivityDetailModal
        activity={selectedActivity}
        visible={Boolean(selectedActivity)}
        onClose={() => setSelectedActivity(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 18,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
    gap: 8,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
  },
  commutePill: {
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  commutePillText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#047857",
  },
  kcalPill: {
    backgroundColor: "#fff7ed",
    borderWidth: 1,
    borderColor: "#fed7aa",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  kcalPillText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#ea580c",
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  metricBox: {
    width: "31.5%",
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#f1f5f9",
  },
  metricValue: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111827",
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#6b7280",
    marginTop: 3,
    textTransform: "uppercase",
  },
  listSection: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
  },
  listHeading: {
    fontSize: 11,
    fontWeight: "700",
    color: "#9ca3af",
    textTransform: "uppercase",
    letterSpacing: 0.7,
    marginBottom: 8,
  },
  activityRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
    gap: 10,
  },
  activityRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 2,
  },
  iconFallback: {
    width: 56,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#f3f4f6",
    alignItems: "center",
    justifyContent: "center",
  },
  iconFallbackText: {
    fontSize: 20,
  },
  activityInfo: {
    flex: 1,
  },
  activityTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  activityName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
    flexShrink: 1,
  },
  commuteEmoji: {
    fontSize: 12,
  },
  activityMeta: {
    fontSize: 12,
    color: "#6b7280",
    marginTop: 2,
    textTransform: "capitalize",
  },
  activityRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  activityKcal: {
    fontSize: 12,
    fontWeight: "700",
    color: "#ea580c",
  },
  chevron: {
    fontSize: 18,
    color: "#9ca3af",
    fontWeight: "700",
  },
});
