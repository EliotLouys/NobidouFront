import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { format, addDays, subDays, startOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import {
  fetchMeals,
  MealLog,
  deleteMeal,
  updateMealQuantity,
  copyMealsFromDate,
  fetchDashboardStats,
  fetchMealStreak,
  MealStreakResponse,
} from "../../services/nutrition";
import MealLogger from "../../components/MealLogger";
import QuantityQuickPicker from "../../components/QuantityQuickPicker";
import StreakCard from "../../components/StreakCard";

const MEAL_TYPES = [
  { label: "Petit-déjeuner", value: "BREAKFAST", icon: "☕" },
  { label: "Déjeuner", value: "LUNCH", icon: "🥗" },
  { label: "Dîner", value: "DINNER", icon: "🍛" },
  { label: "Encas", value: "SNACK", icon: "🍎" },
];

export default function MealsScreen() {
  const [selectedDate, setSelectedDate] = useState(startOfDay(new Date()));
  const [meals, setMeals] = useState<MealLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [isLoggerVisible, setIsLoggerVisible] = useState(false);
  const [activeType, setActiveType] = useState<string>("BREAKFAST");
  const [copyingKey, setCopyingKey] = useState<string | null>(null);
  const [editingMeal, setEditingMeal] = useState<MealLog | null>(null);
  const [editQuantity, setEditQuantity] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [dayStats, setDayStats] = useState<any>(null);
  const [streak, setStreak] = useState<MealStreakResponse | null>(null);

  const loadMeals = async () => {
    setLoading(true);
    try {
      const dayStart = new Date(selectedDate);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(selectedDate);
      dayEnd.setHours(23, 59, 59, 999);

      const [mealsData, statsData, streakData] = await Promise.all([
        fetchMeals(selectedDate),
        fetchDashboardStats(dayStart, dayEnd, "all", false).catch(() => null),
        fetchMealStreak().catch(() => null),
      ]);
      setMeals(mealsData);
      if (statsData) setDayStats(statsData);
      if (streakData) setStreak(streakData);
    } catch (err) {
      console.error("Erreur chargement repas:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMeals();
  }, [selectedDate]);

  const handleDelete = async (id: string) => {
    try {
      await deleteMeal(id);
      loadMeals();
    } catch (err) {
      console.error(err);
    }
  };

  const handleCopyFromYesterday = async (mealType?: string) => {
    const key = mealType || "ALL";
    if (copyingKey) return;
    setCopyingKey(key);
    try {
      const yesterday = subDays(selectedDate, 1);
      const target = new Date(selectedDate);
      target.setHours(12, 0, 0, 0);

      const res = await copyMealsFromDate(yesterday, target, mealType);
      if (res.copiedCount === 0) {
        Alert.alert(
          "Copie",
          mealType
            ? "Aucun aliment trouvé hier pour ce repas."
            : "Aucun repas trouvé hier.",
        );
      } else {
        await loadMeals();
      }
    } catch (err) {
      console.error("Erreur copie repas:", err);
      Alert.alert("Erreur", "Impossible de copier les repas d'hier.");
    } finally {
      setCopyingKey(null);
    }
  };

  const openEditQuantity = (meal: MealLog) => {
    setEditingMeal(meal);
    setEditQuantity(String(Math.round(meal.quantityGrams)));
  };

  const handleSaveEdit = async () => {
    if (!editingMeal || savingEdit) return;
    const parsedQty = parseFloat(editQuantity);
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      Alert.alert("Quantité invalide", "Entrez une quantité supérieure à 0g.");
      return;
    }

    setSavingEdit(true);
    try {
      await updateMealQuantity(editingMeal.id, parsedQty);
      setEditingMeal(null);
      await loadMeals();
    } catch (err) {
      console.error("Erreur modification quantité:", err);
      Alert.alert("Erreur", "Impossible de modifier la quantité.");
    } finally {
      setSavingEdit(false);
    }
  };

  const getMealsByType = (type: string) => meals.filter((m) => m.mealType === type);

  const changeDate = (days: number) => {
    setSelectedDate(prev => addDays(prev, days));
  };

  const editPreviewKcal =
    editingMeal && editingMeal.quantityGrams > 0
      ? Math.round(
          (editingMeal.totalCalories / editingMeal.quantityGrams) *
            (parseFloat(editQuantity) || 0),
        )
      : 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Journal</Text>
          
          <View style={styles.dateBar}>
            <TouchableOpacity onPress={() => changeDate(-1)} style={styles.arrowBtn}>
              <Text style={styles.arrowText}>◀</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.dateSelector}
              onPress={() => setSelectedDate(startOfDay(new Date()))}
            >
              <Text style={styles.dateText}>
                {format(selectedDate, "EEEE d MMMM", { locale: fr })}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => changeDate(1)} style={styles.arrowBtn}>
              <Text style={styles.arrowText}>▶</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.copyDayBtn}
            onPress={() => handleCopyFromYesterday()}
            disabled={copyingKey !== null}
          >
            <Text style={styles.copyDayBtnText}>
              {copyingKey === "ALL" ? "Copie..." : "📋 Copier la journée d'hier"}
            </Text>
          </TouchableOpacity>
        </View>

        {loading && meals.length === 0 ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#fc4c02" />
          </View>
        ) : (
          <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
            <StreakCard streak={streak} />

            {dayStats && (() => {
              const consumed = Math.round(dayStats.consumed || 0);
              const budget = Math.round(dayStats.burned || 0);
              const activeBurned = Math.round(dayStats.activeBurned || 0);
              const remaining = budget - consumed;
              const progressPct = budget > 0 ? Math.min((consumed / budget) * 100, 100) : 0;
              const p = Math.round(dayStats.consumedProteins || 0);
              const c = Math.round(dayStats.consumedCarbs || 0);
              const f = Math.round(dayStats.consumedFats || 0);
              const pGoal = Math.round(dayStats.goals?.proteins || 0);
              const cGoal = Math.round(dayStats.goals?.carbs || 0);
              const fGoal = Math.round(dayStats.goals?.fats || 0);

              return (
                <View style={styles.budgetCard}>
                  <View style={styles.budgetTopRow}>
                    <View>
                      <Text style={styles.budgetLabel}>Budget du jour</Text>
                      <Text style={styles.budgetNumbers}>
                        <Text style={styles.budgetConsumed}>{consumed}</Text>
                        <Text style={styles.budgetDivider}> / {budget} kcal</Text>
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.remainingPill,
                        { backgroundColor: remaining >= 0 ? "#dcfce7" : "#fee2e2" },
                      ]}
                    >
                      <Text
                        style={[
                          styles.remainingText,
                          { color: remaining >= 0 ? "#166534" : "#b91c1c" },
                        ]}
                      >
                        {remaining >= 0 ? `Reste ${remaining}` : `+${Math.abs(remaining)}`} kcal
                      </Text>
                    </View>
                  </View>

                  <View style={styles.budgetBarBg}>
                    <View
                      style={[
                        styles.budgetBarFill,
                        {
                          width: `${progressPct}%`,
                          backgroundColor: remaining >= 0 ? "#fc4c02" : "#ef4444",
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.macroSummaryRow}>
                    <Text style={styles.macroSummaryText}>
                      P: {p}{pGoal > 0 ? `/${pGoal}` : ""}g
                    </Text>
                    <Text style={styles.macroSummaryText}>
                      G: {c}{cGoal > 0 ? `/${cGoal}` : ""}g
                    </Text>
                    <Text style={styles.macroSummaryText}>
                      L: {f}{fGoal > 0 ? `/${fGoal}` : ""}g
                    </Text>
                  </View>

                  {activeBurned > 0 && (
                    <View style={styles.stravaFuelBanner}>
                      <Text style={styles.stravaFuelText}>
                        🚲 Sport du jour : +{activeBurned} kcal brûlées
                        {remaining > 0
                          ? ` • Il te reste ${remaining} kcal pour récupérer`
                          : ""}
                      </Text>
                    </View>
                  )}
                </View>
              );
            })()}

            {MEAL_TYPES.map((type) => {
              const typeMeals = getMealsByType(type.value);
              const totalKcal = typeMeals.reduce((sum, m) => sum + m.totalCalories, 0);

              return (
                <View key={type.value} style={styles.section}>
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>
                      {type.icon} {type.label}
                    </Text>
                    <View style={styles.sectionRight}>
                      <TouchableOpacity
                        style={styles.copySectionBtn}
                        onPress={() => handleCopyFromYesterday(type.value)}
                        disabled={copyingKey !== null}
                      >
                        <Text style={styles.copySectionBtnText}>
                          {copyingKey === type.value ? "..." : "📋 Hier"}
                        </Text>
                      </TouchableOpacity>
                      <Text style={styles.sectionKcal}>{Math.round(totalKcal)} kcal</Text>
                    </View>
                  </View>
                  {typeMeals.length > 0 ? (
                    typeMeals.map((meal) => (
                      <View key={meal.id} style={styles.mealItem}>
                        <TouchableOpacity
                          style={styles.mealInfo}
                          onPress={() => {
                            if (meal.externalId !== "QUICK_CALORIES") {
                              openEditQuantity(meal);
                            }
                          }}
                        >
                          <Text style={styles.mealName}>{meal.name}</Text>
                          <Text style={styles.mealDetails}>
                            {meal.externalId === "QUICK_CALORIES"
                              ? `⚡ ${Math.round(meal.totalCalories)} kcal • Ajout rapide`
                              : `${Math.round(meal.quantityGrams)}g • ${Math.round(meal.totalCalories)} kcal • Modifier ✏️`}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => handleDelete(meal.id)}>
                          <Text style={styles.deleteBtn}>🗑️</Text>
                        </TouchableOpacity>
                      </View>
                    ))
                  ) : (
                    <Text style={styles.emptyText}>Rien pour le moment</Text>
                  )}
                  <TouchableOpacity
                    style={styles.addBtn}
                    onPress={() => {
                      setActiveType(type.value);
                      setIsLoggerVisible(true);
                    }}
                  >
                    <Text style={styles.addBtnText}>+ AJOUTER</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
            <View style={{ height: 40 }} />
          </ScrollView>
        )}

        <MealLogger
          visible={isLoggerVisible}
          onClose={() => setIsLoggerVisible(false)}
          onLogSuccess={(keepOpen) => {
            if (!keepOpen) setIsLoggerVisible(false);
            loadMeals();
          }}
          mealType={activeType}
          date={selectedDate}
        />

        <Modal
          visible={editingMeal !== null}
          animationType="fade"
          transparent={true}
          onRequestClose={() => setEditingMeal(null)}
        >
          <View style={styles.editModalOverlay}>
            <View style={styles.editModalCard}>
              <Text style={styles.editModalTitle}>{editingMeal?.name}</Text>
              <Text style={styles.editModalSub}>Modifier la quantité (en grammes)</Text>

              <TextInput
                style={styles.editQtyInput}
                keyboardType="numeric"
                value={editQuantity}
                onChangeText={setEditQuantity}
                autoFocus
              />

              <QuantityQuickPicker value={editQuantity} onSelect={setEditQuantity} />

              <Text style={styles.editPreviewKcal}>Total : {editPreviewKcal} kcal</Text>

              <View style={styles.editBtnRow}>
                <TouchableOpacity
                  style={styles.editCancelBtn}
                  onPress={() => setEditingMeal(null)}
                >
                  <Text style={styles.editCancelText}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.editSaveBtn}
                  onPress={handleSaveEdit}
                  disabled={savingEdit}
                >
                  <Text style={styles.editSaveText}>
                    {savingEdit ? "..." : "Enregistrer"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#fff" },
  container: { flex: 1, backgroundColor: "#f3f4f6" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: { padding: 20, paddingTop: 10, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: "#e5e7eb" },
  title: { fontSize: 28, fontWeight: "900", color: "#111827", textAlign: 'center' },
  dateBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 15 },
  dateSelector: { paddingHorizontal: 20 },
  dateText: { fontSize: 16, color: "#fc4c02", fontWeight: "700", textTransform: "capitalize" },
  arrowBtn: { padding: 10, backgroundColor: '#f9fafb', borderRadius: 10 },
  arrowText: { fontSize: 18, color: '#9ca3af' },
  copyDayBtn: {
    marginTop: 12,
    alignSelf: "center",
    backgroundColor: "#fff7ed",
    borderWidth: 1,
    borderColor: "#fed7aa",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  copyDayBtnText: { fontSize: 13, fontWeight: "700", color: "#fc4c02" },
  scroll: { flex: 1, padding: 16 },
  budgetCard: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  budgetTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  budgetLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6b7280",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  budgetNumbers: { marginTop: 2 },
  budgetConsumed: { fontSize: 22, fontWeight: "900", color: "#111827" },
  budgetDivider: { fontSize: 14, fontWeight: "600", color: "#6b7280" },
  remainingPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  remainingText: { fontSize: 13, fontWeight: "800" },
  budgetBarBg: {
    height: 8,
    backgroundColor: "#f3f4f6",
    borderRadius: 4,
    overflow: "hidden",
    marginBottom: 10,
  },
  budgetBarFill: {
    height: "100%",
    borderRadius: 4,
  },
  macroSummaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  macroSummaryText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#4b5563",
  },
  stravaFuelBanner: {
    marginTop: 10,
    backgroundColor: "#fff7ed",
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: "#fed7aa",
  },
  stravaFuelText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#c2410c",
  },
  section: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 17, fontWeight: "800", color: "#1f2937" },
  sectionRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  copySectionBtn: {
    backgroundColor: "#f3f4f6",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  copySectionBtnText: { fontSize: 12, fontWeight: "700", color: "#4b5563" },
  sectionKcal: { fontSize: 15, fontWeight: "600", color: "#6b7280" },
  mealItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#f9fafb",
  },
  mealInfo: { flex: 1 },
  mealName: { fontSize: 15, color: "#374151", fontWeight: "600" },
  mealDetails: { fontSize: 13, color: "#9ca3af", marginTop: 2 },
  deleteBtn: { fontSize: 18, marginLeft: 12, opacity: 0.6 },
  emptyText: {
    fontSize: 13,
    color: "#d1d5db",
    fontStyle: "italic",
    marginVertical: 8,
  },
  addBtn: {
    marginTop: 8,
    paddingVertical: 10,
    alignItems: "center",
    backgroundColor: '#fff5f2',
    borderRadius: 12,
  },
  addBtnText: { color: "#fc4c02", fontWeight: "800", fontSize: 13, letterSpacing: 0.5 },
  editModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    padding: 20,
  },
  editModalCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 20,
  },
  editModalTitle: { fontSize: 18, fontWeight: "800", color: "#111827" },
  editModalSub: { fontSize: 13, color: "#6b7280", marginTop: 4, marginBottom: 14 },
  editQtyInput: {
    backgroundColor: "#f3f4f6",
    padding: 16,
    borderRadius: 12,
    fontSize: 24,
    fontWeight: "800",
    textAlign: "center",
  },
  editPreviewKcal: {
    fontSize: 18,
    fontWeight: "800",
    color: "#fc4c02",
    textAlign: "center",
    marginVertical: 16,
  },
  editBtnRow: { flexDirection: "row", gap: 10 },
  editCancelBtn: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#d1d5db",
    alignItems: "center",
  },
  editCancelText: { fontWeight: "700", color: "#4b5563" },
  editSaveBtn: {
    flex: 1.5,
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#fc4c02",
    alignItems: "center",
  },
  editSaveText: { fontWeight: "700", color: "#fff" },
});
