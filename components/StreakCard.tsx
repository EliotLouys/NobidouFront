import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { MealStreakResponse } from "../services/nutrition";

interface Props {
  streak: MealStreakResponse | null;
}

/**
 * Displays the user's meal logging streak, 30-day consistency, and 7-day dots.
 */
export default function StreakCard({ streak }: Props) {
  if (!streak) return null;

  const {
    currentStreak,
    bestStreak,
    loggedToday,
    daysLoggedLast30,
    last7Days,
  } = streak;

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.streakBadge}>
          <Text style={styles.streakText}>
            🔥 {currentStreak} {currentStreak > 1 ? "jours" : "jour"} de suite
          </Text>
        </View>
        <Text style={styles.metaText}>
          {daysLoggedLast30}/30j • Record {bestStreak}j
        </Text>
      </View>

      {!loggedToday && (
        <Text style={styles.nudgeText}>
          Ajoute un repas aujourd&apos;hui pour maintenir ta série.
        </Text>
      )}

      <View style={styles.daysRow}>
        {last7Days.map((day) => (
          <View key={day.date} style={styles.dayCol}>
            <View
              style={[
                styles.dot,
                day.logged && styles.dotLogged,
                !day.logged && day.isToday && styles.dotTodayPending,
              ]}
            >
              <Text
                style={[
                  styles.dotCheck,
                  day.logged && styles.dotCheckLogged,
                  !day.logged && day.isToday && styles.dotCheckToday,
                ]}
              >
                {day.logged ? "✓" : day.isToday ? "•" : ""}
              </Text>
            </View>
            <Text style={[styles.dayLabel, day.isToday && styles.dayLabelToday]}>
              {day.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 14,
    marginBottom: 14,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  streakBadge: {
    backgroundColor: "#fff7ed",
    borderWidth: 1,
    borderColor: "#fed7aa",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  streakText: {
    color: "#ea580c",
    fontWeight: "800",
    fontSize: 13,
  },
  metaText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6b7280",
  },
  nudgeText: {
    fontSize: 12,
    color: "#9a3412",
    marginBottom: 10,
    fontWeight: "600",
  },
  daysRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dayCol: {
    alignItems: "center",
    gap: 4,
  },
  dot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#f3f4f6",
    alignItems: "center",
    justifyContent: "center",
  },
  dotLogged: {
    backgroundColor: "#fc4c02",
  },
  dotTodayPending: {
    backgroundColor: "#fff7ed",
    borderWidth: 2,
    borderColor: "#fc4c02",
  },
  dotCheck: {
    fontSize: 13,
    fontWeight: "800",
    color: "#9ca3af",
  },
  dotCheckLogged: {
    color: "#fff",
  },
  dotCheckToday: {
    color: "#fc4c02",
  },
  dayLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#9ca3af",
  },
  dayLabelToday: {
    color: "#fc4c02",
    fontWeight: "800",
  },
});
