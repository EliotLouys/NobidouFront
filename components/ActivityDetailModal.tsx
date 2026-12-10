import React from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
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
  activity: StravaActivity | null;
  visible: boolean;
  onClose: () => void;
}

interface MetricCell {
  label: string;
  value: string;
  accent?: string;
}

export default function ActivityDetailModal({
  activity,
  visible,
  onClose,
}: Props) {
  if (!activity) return null;

  const sportType = activity.sport_type ?? activity.type;
  const sportMeta = getSportMeta(sportType);
  const speedLabel = getSpeedMetricLabel(sportType);

  const effectiveAvgSpeed =
    activity.average_speed && activity.average_speed > 0
      ? activity.average_speed
      : activity.moving_time > 0
        ? activity.distance / activity.moving_time
        : undefined;

  const avgSpeedDisplay = formatSpeedOrPace(effectiveAvgSpeed, sportType);
  const maxSpeedDisplay = formatSpeedOrPace(activity.max_speed, sportType);

  const elapsedSeconds = activity.elapsed_time ?? activity.moving_time;
  const stoppedSeconds = Math.max(0, elapsedSeconds - activity.moving_time);

  const formattedDate = new Date(activity.start_date).toLocaleDateString(
    "fr-FR",
    {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    },
  );
  const formattedTime = new Date(activity.start_date).toLocaleTimeString(
    "fr-FR",
    {
      hour: "2-digit",
      minute: "2-digit",
    },
  );

  const detailCells: MetricCell[] = [
    {
      label: `${speedLabel} moy.`,
      value: avgSpeedDisplay ?? "--",
      accent: "#fc4c02",
    },
    {
      label: `${speedLabel} max`,
      value: maxSpeedDisplay ?? "--",
    },
    {
      label: "Temps total",
      value: formatDuration(elapsedSeconds),
    },
    {
      label: "Temps d'arrêt",
      value: stoppedSeconds > 0 ? formatDuration(stoppedSeconds) : "0 min",
    },
    {
      label: "FC moyenne",
      value: activity.average_heartrate
        ? `${Math.round(activity.average_heartrate)} bpm`
        : "--",
      accent: activity.average_heartrate ? "#ef4444" : undefined,
    },
    {
      label: "FC max",
      value: activity.max_heartrate
        ? `${Math.round(activity.max_heartrate)} bpm`
        : "--",
    },
  ];

  if (activity.average_watts && activity.average_watts > 0) {
    detailCells.push({
      label: "Puissance moy.",
      value: `${Math.round(activity.average_watts)} W`,
      accent: "#7c3aed",
    });
  }

  if (activity.device_name) {
    detailCells.push({
      label: "Appareil",
      value: activity.device_name,
    });
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.topBar}>
            <View style={styles.badgesRow}>
              <View style={styles.sportBadge}>
                <Text style={styles.sportBadgeText}>
                  {sportMeta.icon} {sportMeta.label}
                </Text>
              </View>
              {activity.commute && (
                <View style={styles.commuteBadge}>
                  <Text style={styles.commuteBadgeText}>🚲 Vélotaf</Text>
                </View>
              )}
              {(activity.pr_count ?? 0) > 0 && (
                <View style={styles.prBadge}>
                  <Text style={styles.prBadgeText}>
                    🏅 {activity.pr_count} PR
                  </Text>
                </View>
              )}
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.title}>{activity.name}</Text>
            <Text style={styles.subtitle}>
              {formattedDate} · {formattedTime}
            </Text>

            <View style={styles.mapBlock}>
              <PolylineMap
                polyline={activity.summary_polyline}
                variant="detail"
                height={220}
              />
            </View>

            <View style={styles.heroStats}>
              <View style={styles.heroStatItem}>
                <Text style={styles.heroStatValue}>
                  {formatDistanceKm(activity.distance)}
                </Text>
                <Text style={styles.heroStatLabel}>Distance</Text>
              </View>
              <View style={styles.heroDivider} />
              <View style={styles.heroStatItem}>
                <Text style={styles.heroStatValue}>
                  {formatDuration(activity.moving_time)}
                </Text>
                <Text style={styles.heroStatLabel}>Temps actif</Text>
              </View>
              <View style={styles.heroDivider} />
              <View style={styles.heroStatItem}>
                <Text style={styles.heroStatValue}>
                  +{Math.round(activity.total_elevation_gain)} m
                </Text>
                <Text style={styles.heroStatLabel}>Dénivelé</Text>
              </View>
              <View style={styles.heroDivider} />
              <View style={styles.heroStatItem}>
                <Text style={[styles.heroStatValue, { color: "#ea580c" }]}>
                  {activity.calories ? Math.round(activity.calories) : "--"}
                </Text>
                <Text style={styles.heroStatLabel}>kcal</Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>Détails de la sortie</Text>
            <View style={styles.grid}>
              {detailCells.map((cell) => (
                <View key={cell.label} style={styles.gridCell}>
                  <Text style={styles.cellLabel}>{cell.label}</Text>
                  <Text
                    style={[
                      styles.cellValue,
                      cell.accent ? { color: cell.accent } : undefined,
                    ]}
                    numberOfLines={1}
                  >
                    {cell.value}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    maxHeight: "90%",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  badgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    flex: 1,
    paddingRight: 10,
  },
  sportBadge: {
    backgroundColor: "#fff7ed",
    borderWidth: 1,
    borderColor: "#fed7aa",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  sportBadgeText: {
    color: "#c2410c",
    fontSize: 12,
    fontWeight: "700",
  },
  commuteBadge: {
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  commuteBadgeText: {
    color: "#047857",
    fontSize: 12,
    fontWeight: "700",
  },
  prBadge: {
    backgroundColor: "#fefce8",
    borderWidth: 1,
    borderColor: "#fde68a",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  prBadgeText: {
    color: "#b45309",
    fontSize: 12,
    fontWeight: "700",
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#f3f4f6",
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#4b5563",
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
  },
  subtitle: {
    fontSize: 13,
    color: "#6b7280",
    marginTop: 4,
    marginBottom: 16,
    textTransform: "capitalize",
  },
  mapBlock: {
    marginBottom: 16,
  },
  heroStats: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#f8fafc",
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 20,
  },
  heroStatItem: {
    flex: 1,
    alignItems: "center",
  },
  heroStatValue: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111827",
  },
  heroStatLabel: {
    fontSize: 11,
    color: "#6b7280",
    fontWeight: "600",
    marginTop: 3,
  },
  heroDivider: {
    width: 1,
    height: 28,
    backgroundColor: "#e2e8f0",
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6b7280",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 8,
  },
  gridCell: {
    width: "48%",
    backgroundColor: "#f9fafb",
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: "#f1f5f9",
  },
  cellLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#6b7280",
    textTransform: "uppercase",
    marginBottom: 4,
  },
  cellValue: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
  },
});
