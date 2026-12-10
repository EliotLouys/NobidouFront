import React, { useState, useMemo, useEffect, useCallback, useRef } from "react";
import {
  StyleSheet,
  View,
  Text,
  ActivityIndicator,
  ScrollView,
  TouchableOpacity,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Calendar, LocaleConfig } from "react-native-calendars";
import { format, startOfWeek, addDays } from "date-fns";
import { fr } from "date-fns/locale";
import { useFocusEffect } from "@react-navigation/native";

import { useStrava } from "../../context/StravaContext";
import { useActivityStats } from "../../hooks/useActivityStats";
import DashboardOverview from "../../components/DashboardOverview";
import SportFilterTabs from "../../components/SportFilterTabs";
import MealLogger from "../../components/MealLogger";
import {
  fetchDashboardStats,
  fetchMealStreak,
  MealStreakResponse,
} from "../../services/nutrition";

const getDefaultMealTypeForHour = (hour: number): string => {
  if (hour < 11) return "BREAKFAST";
  if (hour < 15) return "LUNCH";
  if (hour < 18) return "SNACK";
  return "DINNER";
};

// Configuration de la locale en français pour le calendrier
LocaleConfig.locales["fr"] = {
  monthNames: [
    "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
    "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
  ],
  monthNamesShort: [
    "Janv.", "Févr.", "Mars", "Avril", "Mai", "Juin",
    "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc.",
  ],
  dayNames: [
    "Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi",
  ],
  dayNamesShort: ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"],
  today: "Aujourd'hui",
};
LocaleConfig.defaultLocale = "fr";

export default function DashboardScreen() {
  const {
    filteredActivities,
    loading: stravaLoading,
    error,
    sportFilter,
    setSportFilter,
    isAuthenticated,
    connect,
    refresh,
  } = useStrava();

  const {
    viewMode,
    setViewMode,
    selectedDate,
    setSelectedDate,
    stats: activityStats,
  } = useActivityStats(filteredActivities);
  
  const [showCalendar, setShowCalendar] = useState(false);
  const [nutritionData, setNutritionData] = useState<any>(null);
  const [nutritionLoading, setNutritionLoading] = useState(false);
  const [showOnlySport, setShowOnlySport] = useState(false);
  const [excludeFuture, setExcludeFuture] = useState(true);
  const [isQuickLoggerVisible, setIsQuickLoggerVisible] = useState(false);
  const [streak, setStreak] = useState<MealStreakResponse | null>(null);

  // Use a ref to prevent unnecessary re-fetches if the component re-renders for non-data reasons
  const lastFetchRef = useRef("");

  const loadNutrition = useCallback(async (silent = false) => {
    if (!isAuthenticated) return;

    const fetchKey = `${selectedDate.getTime()}-${viewMode}-${sportFilter}-${excludeFuture}`;
    if (silent && lastFetchRef.current === fetchKey) return;

    if (!silent) setNutritionLoading(true);
    try {
      let start, end;
      if (viewMode === "day") {
        start = new Date(selectedDate);
        start.setHours(0, 0, 0, 0);
        end = new Date(selectedDate);
        end.setHours(23, 59, 59, 999);
      } else {
        start = startOfWeek(selectedDate, { weekStartsOn: 1 });
        start.setHours(0, 0, 0, 0);
        end = addDays(start, 6);
        end.setHours(23, 59, 59, 999);
      }
      const data = await fetchDashboardStats(
        start,
        end,
        sportFilter,
        excludeFuture,
      );
      setNutritionData(data);
      lastFetchRef.current = fetchKey;
    } catch (err) {
      console.error("Failed to load nutrition data", err);
    } finally {
      setNutritionLoading(false);
    }
  }, [selectedDate, viewMode, isAuthenticated, sportFilter, excludeFuture]);

  const loadStreak = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const data = await fetchMealStreak();
      setStreak(data);
    } catch {
      // Streak badge is non-critical
    }
  }, [isAuthenticated]);

  // Handle data loading on parameter change
  useEffect(() => {
    loadNutrition();
    loadStreak();
  }, [loadNutrition, loadStreak]);

  // Refresh only when tab gains focus
  useFocusEffect(
    useCallback(() => {
      // Force refresh on focus, but don't add loadNutrition to avoid loops
      refresh();
      loadStreak();
    }, [refresh, loadStreak])
  );

  const dateLabel = useMemo(() => {
    return viewMode === "day"
      ? format(selectedDate, "EEEE d MMMM yyyy", { locale: fr })
      : `Semaine du ${format(startOfWeek(selectedDate, { weekStartsOn: 1 }), "d MMM", { locale: fr })}`;
  }, [selectedDate, viewMode]);

  const markedDates = useMemo(() => {
    const marks: any = {};
    const themeColor = "#fc4c02";

    if (viewMode === "day") {
      const dateString = format(selectedDate, "yyyy-MM-dd");
      marks[dateString] = { selected: true, selectedColor: themeColor };
    } else {
      const start = startOfWeek(selectedDate, { weekStartsOn: 1 });
      for (let i = 0; i < 7; i++) {
        const d = addDays(start, i);
        const dateString = format(d, "yyyy-MM-dd");
        marks[dateString] = {
          selected: true,
          color: themeColor,
          textColor: "white",
          startingDay: i === 0,
          endingDay: i === 6,
        };
      }
    }
    return marks;
  }, [selectedDate, viewMode]);

  const onDayPress = useCallback((day: any) => {
    const [year, month, dayNum] = day.dateString.split("-");
    const localDate = new Date(Number(year), Number(month) - 1, Number(dayNum));
    setSelectedDate(localDate);
  }, [setSelectedDate]);

  const handleCloseCalendar = useCallback(() => {
    setShowCalendar(false);
  }, []);

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.container}>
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
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>Vue d&apos;ensemble</Text>
          <View style={styles.headerRight}>
            {streak && (
              <View style={styles.streakPill}>
                <Text style={styles.streakPillText}>
                  🔥 {streak.currentStreak}j
                </Text>
              </View>
            )}
            {(stravaLoading || nutritionLoading) && (
              <ActivityIndicator size="small" color="#fc4c02" />
            )}
          </View>
        </View>

        <SportFilterTabs
          activeFilter={sportFilter}
          onFilterChange={setSportFilter}
        />

        <View style={styles.topControls}>
          <TouchableOpacity
            style={styles.dateSelectorBtn}
            onPress={() => setShowCalendar(true)}
          >
            <Text style={styles.dateSelectorText}>📅 {dateLabel}</Text>
          </TouchableOpacity>

          <View style={styles.togglesColumn}>
            <TouchableOpacity
              style={[
                styles.smallToggleBtn,
                showOnlySport && styles.toggleModeBtnActive,
              ]}
              onPress={() => setShowOnlySport(!showOnlySport)}
            >
              <Text
                style={[
                  styles.smallToggleText,
                  showOnlySport && styles.toggleModeTextActive,
                ]}
              >
                {showOnlySport ? "🔥 Sport" : "🌍 Total"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.smallToggleBtn,
                excludeFuture && styles.toggleModeBtnActive,
              ]}
              onPress={() => setExcludeFuture(!excludeFuture)}
            >
              <Text
                style={[
                  styles.smallToggleText,
                  excludeFuture && styles.toggleModeTextActive,
                ]}
              >
                {excludeFuture ? "⌛ Passé" : "📅 Semaine"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <DashboardOverview
          stats={{
            ...activityStats,
            calories: showOnlySport
              ? nutritionData?.activeBurned || activityStats.calories
              : nutritionData?.burned || activityStats.calories,
            stravaCalories: activityStats.calories,
            consumed: nutritionData?.consumed || 0,
            consumedProteins: nutritionData?.consumedProteins || 0,
            consumedCarbs: nutritionData?.consumedCarbs || 0,
            consumedFats: nutritionData?.consumedFats || 0,
            goals: nutritionData?.goals || { proteins: 0, carbs: 0, fats: 0 },
            dailyStats: nutritionData?.dailyStats || [],
          }}
          showOnlySport={showOnlySport}
          sportFilter={sportFilter}
        />
        <View style={{ height: 80 }} />
      </ScrollView>

      <TouchableOpacity
        style={styles.fab}
        onPress={() => setIsQuickLoggerVisible(true)}
      >
        <Text style={styles.fabText}>+ Repas</Text>
      </TouchableOpacity>

      <MealLogger
        visible={isQuickLoggerVisible}
        onClose={() => setIsQuickLoggerVisible(false)}
        onLogSuccess={(keepOpen) => {
          if (!keepOpen) setIsQuickLoggerVisible(false);
          lastFetchRef.current = "";
          loadNutrition(true);
          loadStreak();
        }}
        mealType={getDefaultMealTypeForHour(new Date().getHours())}
        date={new Date()}
      />

      <Modal visible={showCalendar} animationType="slide" transparent={true}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.toggleContainer}>
                <TouchableOpacity
                  style={[
                    styles.toggleBtn,
                    viewMode === "day" && styles.toggleBtnActive,
                  ]}
                  onPress={() => setViewMode("day")}
                >
                  <Text
                    style={[
                      styles.toggleText,
                      viewMode === "day" && styles.toggleTextActive,
                    ]}
                  >
                    Jour
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.toggleBtn,
                    viewMode === "week" && styles.toggleBtnActive,
                  ]}
                  onPress={() => setViewMode("week")}
                >
                  <Text
                    style={[
                      styles.toggleText,
                      viewMode === "week" && styles.toggleTextActive,
                    ]}
                  >
                    Semaine entière
                  </Text>
                </TouchableOpacity>
              </View>

              <Calendar
                current={format(selectedDate, "yyyy-MM-dd")}
                onDayPress={onDayPress}
                markedDates={markedDates}
                markingType={viewMode === "week" ? "period" : "custom"}
                firstDay={1}
                theme={{
                  todayTextColor: "#fc4c02",
                  arrowColor: "#fc4c02",
                }}
              />

              <TouchableOpacity
                style={styles.closeModalBtn}
                onPress={handleCloseCalendar}
              >
                <Text style={styles.closeModalText}>Valider</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#f3f4f6" },
  container: { flex: 1, padding: 16 },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    marginTop: 8,
  },
  headerTitle: { fontSize: 24, fontWeight: "bold", color: "#111827" },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  streakPill: {
    backgroundColor: "#fff7ed",
    borderWidth: 1,
    borderColor: "#fed7aa",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  streakPillText: { fontSize: 13, fontWeight: "800", color: "#ea580c" },
  fab: {
    position: "absolute",
    right: 18,
    bottom: 18,
    backgroundColor: "#fc4c02",
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 999,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
  },
  fabText: { color: "#fff", fontWeight: "800", fontSize: 15 },
  emptyContainer: { padding: 40, alignItems: "center", flex: 1, justifyContent: 'center' },
  emptyText: { color: "#6b7280", fontSize: 15, fontStyle: "italic", textAlign: 'center' },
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
  topControls: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
    alignItems: "center",
  },
  dateSelectorBtn: {
    flex: 2,
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#d1d5db",
    alignItems: "center",
  },
  dateSelectorText: {
    fontSize: 14,
    color: "#374151",
    fontWeight: "600",
    textTransform: "capitalize",
  },
  togglesColumn: {
    flex: 1,
    gap: 8,
  },
  smallToggleBtn: {
    backgroundColor: "#fff",
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#d1d5db",
    alignItems: "center",
    justifyContent: "center",
  },
  toggleModeBtnActive: {
    backgroundColor: "#111827",
    borderColor: "#111827",
  },
  smallToggleText: {
    color: "#4b5563",
    fontWeight: "700",
    fontSize: 11,
  },
  toggleModeTextActive: {
    color: "#fff",
  },
  toggleContainer: {
    flexDirection: "row",
    backgroundColor: "#e5e7eb",
    borderRadius: 8,
    padding: 4,
    marginBottom: 16,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: "center",
    borderRadius: 6,
  },
  toggleBtnActive: {
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  toggleText: { color: "#6b7280", fontWeight: "600" },
  toggleTextActive: { color: "#111827" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 40,
  },
  closeModalBtn: {
    marginTop: 16,
    backgroundColor: "#fc4c02",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  closeModalText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
});
