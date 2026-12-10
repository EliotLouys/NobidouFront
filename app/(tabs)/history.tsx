import React, { useMemo, useState } from "react";
import {
  StyleSheet,
  View,
  FlatList,
  RefreshControl,
  Text,
  TouchableOpacity,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useStrava } from "../../context/StravaContext";
import StravaActivityCard from "../../components/StravaActivityCard";
import SportFilterTabs from "../../components/SportFilterTabs";
import ActivityDetailModal from "../../components/ActivityDetailModal";
import { StravaActivity } from "../../types/strava";
import { formatDistanceKm } from "../../utils/strava";

export default function HistoryScreen() {
  const {
    filteredActivities,
    loading,
    refresh,
    sportFilter,
    setSportFilter,
    isAuthenticated,
    connect,
    error,
  } = useStrava();

  const [onlyCommutes, setOnlyCommutes] = useState(false);
  const [selectedActivity, setSelectedActivity] =
    useState<StravaActivity | null>(null);

  const displayedActivities = useMemo(() => {
    if (!onlyCommutes) return filteredActivities;
    return filteredActivities.filter((act) => Boolean(act.commute));
  }, [filteredActivities, onlyCommutes]);

  const totalDistanceMeters = useMemo(
    () =>
      displayedActivities.reduce(
        (sum, act) => sum + (act.distance || 0),
        0,
      ),
    [displayedActivities],
  );

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>
            Connecte Strava pour voir tes trajets.
          </Text>
          <TouchableOpacity style={styles.cta} onPress={connect}>
            <Text style={styles.ctaText}>Se connecter</Text>
          </TouchableOpacity>
          {error ? <Text style={styles.errorHint}>{error}</Text> : null}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <View style={styles.container}>
        <FlatList
          data={displayedActivities}
          keyExtractor={(item) => item.id_str ?? String(item.id)}
          ListHeaderComponent={
            <View style={styles.headerContainer}>
              <Text style={styles.headerTitle}>Historique Strava</Text>
              <SportFilterTabs
                activeFilter={sportFilter}
                onFilterChange={setSportFilter}
              />
              <View style={styles.subFilterRow}>
                <TouchableOpacity
                  style={[
                    styles.commuteFilterChip,
                    onlyCommutes && styles.commuteFilterChipActive,
                  ]}
                  onPress={() => setOnlyCommutes((prev) => !prev)}
                >
                  <Text
                    style={[
                      styles.commuteFilterText,
                      onlyCommutes && styles.commuteFilterTextActive,
                    ]}
                  >
                    🚲 Vélotaf uniquement
                  </Text>
                </TouchableOpacity>

                <Text style={styles.summaryText}>
                  {displayedActivities.length} sortie
                  {displayedActivities.length > 1 ? "s" : ""} ·{" "}
                  {formatDistanceKm(totalDistanceMeters, 1)}
                </Text>
              </View>
            </View>
          }
          renderItem={({ item }) => (
            <StravaActivityCard
              activity={item}
              onPress={setSelectedActivity}
            />
          )}
          contentContainerStyle={styles.listContainer}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={refresh}
              tintColor="#fc4c02"
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>
                {onlyCommutes
                  ? "Aucun trajet Vélotaf trouvé pour ce filtre."
                  : "Aucune activité trouvée pour ce sport."}
              </Text>
            </View>
          }
        />

        <ActivityDetailModal
          activity={selectedActivity}
          visible={Boolean(selectedActivity)}
          onClose={() => setSelectedActivity(null)}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#f3f4f6" },
  container: { flex: 1 },
  headerContainer: { paddingHorizontal: 16, paddingTop: 16, marginBottom: 4 },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 16,
  },
  subFilterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
    gap: 10,
  },
  commuteFilterChip: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  commuteFilterChipActive: {
    backgroundColor: "#047857",
    borderColor: "#047857",
  },
  commuteFilterText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#374151",
  },
  commuteFilterTextActive: {
    color: "#ffffff",
  },
  summaryText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6b7280",
  },
  listContainer: { paddingBottom: 20 },
  emptyContainer: {
    padding: 40,
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
  },
  emptyText: {
    color: "#6b7280",
    fontSize: 15,
    fontStyle: "italic",
    textAlign: "center",
  },
  cta: {
    marginTop: 20,
    backgroundColor: "#fc4c02",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 24,
  },
  ctaText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  errorHint: {
    color: "#ef4444",
    marginTop: 10,
    textAlign: "center",
    paddingHorizontal: 16,
  },
});
