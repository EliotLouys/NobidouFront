// components/StravaActivityCard.tsx
import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { StravaActivity } from "../types/strava";
import PolylineMap from "./PolylineMap";
import {
  formatDistanceKm,
  formatDuration,
  formatSpeedOrPace,
  getSpeedMetricLabel,
  getSportMeta,
} from "../utils/strava";

interface Props {
  activity: StravaActivity;
  onPress?: (activity: StravaActivity) => void;
}

export default function StravaActivityCard({ activity, onPress }: Props) {
  const sportType = activity.sport_type ?? activity.type;
  const sportMeta = getSportMeta(sportType);

  const effectiveAvgSpeed =
    activity.average_speed && activity.average_speed > 0
      ? activity.average_speed
      : activity.moving_time > 0
        ? activity.distance / activity.moving_time
        : undefined;

  const avgSpeedText = formatSpeedOrPace(effectiveAvgSpeed, sportType);
  const maxSpeedText = formatSpeedOrPace(activity.max_speed, sportType);
  const speedLabel = getSpeedMetricLabel(sportType);

  const dateText = new Date(activity.start_date).toLocaleDateString("fr-FR", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const timeText = new Date(activity.start_date).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const hasPolyline = Boolean(
    activity.summary_polyline && activity.summary_polyline.length > 0,
  );

  const CardWrapper = onPress ? TouchableOpacity : View;

  return (
    <CardWrapper
      style={styles.card}
      onPress={onPress ? () => onPress(activity) : undefined}
      activeOpacity={0.85}
    >
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={styles.sportTag}>
            <Text style={styles.sportTagText}>
              {sportMeta.icon} {sportMeta.label}
            </Text>
          </View>
          <View style={styles.rightBadges}>
            {activity.commute && (
              <View style={styles.commuteBadge}>
                <Text style={styles.commuteText}>🚲 Vélotaf</Text>
              </View>
            )}
            {(activity.pr_count ?? 0) > 0 && (
              <View style={styles.prBadge}>
                <Text style={styles.prText}>🏅 {activity.pr_count} PR</Text>
              </View>
            )}
          </View>
        </View>

        <Text style={styles.title} numberOfLines={2}>
          {activity.name}
        </Text>
        <Text style={styles.date}>
          {dateText} · {timeText}
        </Text>
      </View>

      <View style={styles.bodyRow}>
        <View style={styles.statsColumn}>
          <View style={styles.primaryStats}>
            <View style={styles.statBlock}>
              <Text style={styles.statValue}>
                {formatDistanceKm(activity.distance)}
              </Text>
              <Text style={styles.statLabel}>Distance</Text>
            </View>
            <View style={styles.statBlock}>
              <Text style={styles.statValue}>
                {formatDuration(activity.moving_time)}
              </Text>
              <Text style={styles.statLabel}>Durée</Text>
            </View>
            <View style={styles.statBlock}>
              <Text style={styles.statValue}>
                +{Math.round(activity.total_elevation_gain)} m
              </Text>
              <Text style={styles.statLabel}>Dénivelé</Text>
            </View>
          </View>
        </View>

        {hasPolyline && (
          <View style={styles.mapContainer}>
            <PolylineMap
              polyline={activity.summary_polyline}
              variant="thumbnail"
              width={96}
              height={72}
            />
          </View>
        )}
      </View>

      <View style={styles.metricsStrip}>
        {avgSpeedText && (
          <View style={styles.metricPill}>
            <Text style={styles.metricPillText}>
              ⚡ {avgSpeedText}
              {maxSpeedText ? ` (max ${maxSpeedText})` : ""}
            </Text>
          </View>
        )}
        {!avgSpeedText && maxSpeedText && (
          <View style={styles.metricPill}>
            <Text style={styles.metricPillText}>
              🚀 {speedLabel} max {maxSpeedText}
            </Text>
          </View>
        )}
        {activity.average_watts !== undefined && activity.average_watts > 0 && (
          <View style={styles.metricPill}>
            <Text style={styles.metricPillText}>
              🔋 {Math.round(activity.average_watts)} W
            </Text>
          </View>
        )}
        <View style={styles.metricPill}>
          <Text style={styles.metricPillText}>
            ❤️{" "}
            {activity.average_heartrate
              ? `${Math.round(activity.average_heartrate)} bpm`
              : "-- bpm"}
          </Text>
        </View>
        <View style={styles.metricPill}>
          <Text style={styles.metricPillText}>
            🔥{" "}
            {activity.calories
              ? `${Math.round(activity.calories)} kcal`
              : "-- kcal"}
          </Text>
        </View>
      </View>
    </CardWrapper>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  header: { marginBottom: 14 },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
    gap: 8,
  },
  sportTag: {
    backgroundColor: "#f3f4f6",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  sportTagText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#374151",
  },
  rightBadges: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  commuteBadge: {
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  commuteText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#047857",
  },
  prBadge: {
    backgroundColor: "#fefce8",
    borderWidth: 1,
    borderColor: "#fde68a",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  prText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#b45309",
  },
  title: { fontSize: 17, fontWeight: "800", color: "#111827" },
  date: {
    fontSize: 13,
    color: "#6b7280",
    marginTop: 3,
    textTransform: "capitalize",
  },
  bodyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
    marginBottom: 12,
  },
  statsColumn: {
    flex: 1,
  },
  primaryStats: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  statBlock: { alignItems: "flex-start" },
  statValue: { fontSize: 17, fontWeight: "800", color: "#fc4c02" },
  statLabel: {
    fontSize: 11,
    color: "#6b7280",
    marginTop: 2,
    textTransform: "uppercase",
    fontWeight: "600",
  },
  mapContainer: {
    flexShrink: 0,
  },
  metricsStrip: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  metricPill: {
    backgroundColor: "#f9fafb",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  metricPillText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#374151",
  },
});
