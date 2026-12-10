import React, { useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Platform,
  ScrollView,
  Animated,
  StatusBar,
} from "react-native";
import { CameraView, useCameraPermissions } from 'expo-camera';
import {
  searchFood,
  fetchOFFProduct,
  logMeal,
  createCustomFood,
  listCustomFoods,
  listRecipes,
  fetchRecentMeals,
  RecentFoodItem,
} from "../services/nutrition";
import RecipeCreator from "./RecipeCreator";
import FoodCreator from "./FoodCreator";
import QuantityQuickPicker from "./QuantityQuickPicker";

interface Props {
  visible: boolean;
  onClose: () => void;
  onLogSuccess: (keepOpen?: boolean) => void;
  mealType: string;
  date: Date;
}

export default function MealLogger({ visible, onClose, onLogSuccess, mealType, date }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [quantity, setQuantity] = useState("100");
  
  // Tabs: 0 = Aliments (Search), 1 = Mes Aliments (Custom), 2 = Recettes
  const [activeTab, setActiveTab] = useState(0);
  const [searchPage, setSearchPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  const [isCustomMode, setIsCustomMode] = useState(false);
  const [isQuickCalorieMode, setIsQuickCalorieMode] = useState(false);
  const [quickName, setQuickName] = useState("");
  const [quickKcal, setQuickKcal] = useState("");
  const [quickProteins, setQuickProteins] = useState("");
  const [quickCarbs, setQuickCarbs] = useState("");
  const [quickFats, setQuickFats] = useState("");
  const [customName, setCustomName] = useState("");
  const [customKcal, setCustomKcal] = useState("");
  const [customProteins, setCustomProteins] = useState("");
  const [customCarbs, setCustomCarbs] = useState("");
  const [customFats, setCustomFats] = useState("");
  const [saveForFuture, setSaveForFuture] = useState(true);
  const [scanning, setScanning] = useState(false);
  
  const [isRecipeCreatorVisible, setIsRecipeCreatorVisible] = useState(false);
  const [isFoodCreatorVisible, setIsFoodCreatorVisible] = useState(false);
  const [selectedFoodForEdit, setSelectedFoodForEdit] = useState<any>(null);
  const [selectedRecipeForEdit, setSelectedRecipeForEdit] = useState<any>(null);
  const [recentFoods, setRecentFoods] = useState<RecentFoodItem[]>([]);
  const [frequentFoods, setFrequentFoods] = useState<RecentFoodItem[]>([]);
  const [recentLoading, setRecentLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [permission, requestPermission] = useCameraPermissions();

  const scanAnim = useRef(new Animated.Value(0)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);

  const handleEmptyStatePress = () => {
    if (activeTab === 2) {
      setIsRecipeCreatorVisible(true);
    } else {
      setCustomName(query);
      setIsCustomMode(true);
    }
  };

  const loadRecentMeals = async () => {
    setRecentLoading(true);
    try {
      const data = await fetchRecentMeals();
      setRecentFoods(data.recent || []);
      setFrequentFoods(data.frequent || []);
    } catch (err) {
      console.error("Erreur chargement récents:", err);
    } finally {
      setRecentLoading(false);
    }
  };

  useEffect(() => {
    if (visible) {
      if (activeTab === 0 && query.trim().length === 0) loadRecentMeals();
      if (activeTab === 1) loadCustomFoods();
      if (activeTab === 2 && query.length < 3) loadRecipes();
    }
  }, [visible, activeTab, query]);

  const loadCustomFoods = async () => {
    setLoading(true);
    setResults([]);
    try {
      const foods = await listCustomFoods();
      setResults(foods.map(f => ({ ...f, externalId: f.id, source: "USER_FOOD" })));
      setHasMore(false);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadRecipes = async () => {
    setLoading(true);
    setResults([]);
    try {
      const recipes = await listRecipes();
      setResults(recipes.map(r => ({ ...r, externalId: r.id, source: "RECIPE" })));
      setHasMore(false);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const performSearch = async (page = 1) => {
    const isFirstPage = page === 1;
    if (isFirstPage) {
      if (query.trim().length < 3 || loading) return;
      setLoading(true);
      setSearchPage(1);
    } else {
      setLoadingMore(true);
    }

    try {
      if (activeTab === 0 && isFirstPage && /^\d{8,13}$/.test(query)) {
        const product = await fetchOFFProduct(query);
        const item = product ? [{ ...product, source: "USER_FOOD", externalId: query }] : [];
        setResults(item);
        setHasMore(false);
      } else {
        const isRecipe = activeTab === 2;
        const items = await searchFood(query, isRecipe, page);
        const formatted = items.map(i => ({ ...i, externalId: (i as any).id || (i as any).externalId }));
        
        if (isFirstPage) {
          setResults(formatted);
        } else {
          setResults(prev => [...prev, ...formatted]);
        }
        
        setHasMore(formatted.length >= 10); 
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const handleLoadMore = () => {
    const nextPage = searchPage + 1;
    setSearchPage(nextPage);
    performSearch(nextPage);
  };

  const onBarcodeScanned = async ({ data }: { data: string }) => {
    if (!scanning) return;
    setScanning(false);
    setQuery(data);
    setLoading(true);
    try {
      const product = await fetchOFFProduct(data);
      if (product) {
        const item = { ...product, source: "USER_FOOD", externalId: data };
        setResults([item]);
        setSelectedItem(item);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const selectItemWithDefaultQty = (item: any) => {
    setSelectedItem(item);
    const defaultQty =
      typeof item.lastQuantityGrams === "number" && item.lastQuantityGrams > 0
        ? Math.round(item.lastQuantityGrams)
        : 100;
    setQuantity(String(defaultQty));
  };

  const quickLogRecent = async (item: RecentFoodItem) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await logMeal({
        name: item.name,
        kcalPer100g: item.kcalPer100g,
        proteins: item.proteins ?? undefined,
        carbs: item.carbs ?? undefined,
        fats: item.fats ?? undefined,
        quantityGrams: item.lastQuantityGrams > 0 ? item.lastQuantityGrams : 100,
        source: item.source,
        externalId: item.externalId || undefined,
        mealType,
        consumedAt: date,
      });
      await loadRecentMeals();
      onLogSuccess(true);
    } catch (err) {
      console.error("Erreur ajout rapide:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLog = async (keepOpen = false) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      if (isQuickCalorieMode) {
        const k = parseFloat(quickKcal);
        if (!Number.isFinite(k) || k <= 0) return;
        const p = parseFloat(quickProteins);
        const c = parseFloat(quickCarbs);
        const f = parseFloat(quickFats);
        await logMeal({
          name: quickName.trim() || "Ajout rapide",
          kcalPer100g: k,
          proteins: Number.isFinite(p) && p > 0 ? p : undefined,
          carbs: Number.isFinite(c) && c > 0 ? c : undefined,
          fats: Number.isFinite(f) && f > 0 ? f : undefined,
          quantityGrams: 100,
          source: "CUSTOM",
          externalId: "QUICK_CALORIES",
          mealType,
          consumedAt: date,
        });
      } else if (isCustomMode) {
        let source = "CUSTOM";
        let externalId = undefined;
        const p = parseFloat(customProteins) || 0;
        const c = parseFloat(customCarbs) || 0;
        const f = parseFloat(customFats) || 0;
        const k = parseFloat(customKcal) || 0;

        if (saveForFuture) {
          const newFood = await createCustomFood({
            name: customName,
            kcalPer100g: k,
            proteins: p,
            carbs: c,
            fats: f,
          });
          source = "USER_FOOD";
          externalId = newFood.id;
        }
        await logMeal({
          name: customName, 
          kcalPer100g: k,
          proteins: p,
          carbs: c,
          fats: f,
          quantityGrams: parseFloat(quantity) || 0, 
          source, 
          externalId, 
          mealType, 
          consumedAt: date,
        });
      } else {
        if (!selectedItem) return;
        await logMeal({
          name: selectedItem.name, 
          kcalPer100g: selectedItem.kcalPer100g,
          proteins: selectedItem.proteins,
          carbs: selectedItem.carbs,
          fats: selectedItem.fats,
          quantityGrams: parseFloat(quantity) || 0, 
          source: selectedItem.source,
          externalId: String(selectedItem.externalId || ""), 
          mealType, 
          consumedAt: date,
        });
      }
      resetForm();
      if (keepOpen) {
        loadRecentMeals();
      }
      onLogSuccess(keepOpen);
    } catch (err) {
      console.error("Erreur log meal:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setQuery(""); setResults([]); setSelectedItem(null); setQuantity("100");
    setActiveTab(0);
    setIsCustomMode(false); setIsQuickCalorieMode(false);
    setQuickName(""); setQuickKcal("");
    setQuickProteins(""); setQuickCarbs(""); setQuickFats("");
    setCustomName(""); setCustomKcal("");
    setCustomProteins(""); setCustomCarbs(""); setCustomFats("");
    setSaveForFuture(true); setScanning(false);
    setSelectedFoodForEdit(null); setSelectedRecipeForEdit(null);
    setIsFoodCreatorVisible(false); setIsRecipeCreatorVisible(false);
  };

  const translateY = scanAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 200],
  });

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      <View style={styles.fullContainer}>
        <View style={styles.header}>
          <Text style={styles.title}>Ajouter un aliment</Text>
          <TouchableOpacity onPress={() => { resetForm(); onClose(); }}>
            <Text style={styles.closeBtn}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView 
          style={styles.mainScroll} 
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {!selectedItem && !isCustomMode && !isQuickCalorieMode ? (
            <>
              <View style={styles.tabRow}>
                <TouchableOpacity 
                  style={[styles.tab, activeTab === 0 && styles.tabActive]} 
                  onPress={() => { setActiveTab(0); setResults([]); setQuery(""); setHasMore(true); }}
                >
                  <Text style={[styles.tabText, activeTab === 0 && styles.tabTextActive]}>Rechercher</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.tab, activeTab === 1 && styles.tabActive]} 
                  onPress={() => { setActiveTab(1); setQuery(""); }}
                >
                  <Text style={[styles.tabText, activeTab === 1 && styles.tabTextActive]}>Mes Aliments</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.tab, activeTab === 2 && styles.tabActive]} 
                  onPress={() => { setActiveTab(2); setResults([]); setQuery(""); setHasMore(true); }}
                >
                  <Text style={[styles.tabText, activeTab === 2 && styles.tabTextActive]}>Recettes</Text>
                </TouchableOpacity>
              </View>

              {activeTab !== 1 && (
                <View style={styles.searchRow}>
                  <TextInput
                    style={styles.searchInput}
                    placeholder={activeTab === 2 ? "Rechercher une recette..." : "Rechercher (ex: Pomme, Riz...)"}
                    value={query}
                    onChangeText={setQuery}
                    onSubmitEditing={() => performSearch(1)}
                    returnKeyType="search"
                  />
                  <TouchableOpacity style={styles.searchBtn} onPress={() => performSearch(1)}>
                    <Text style={styles.searchBtnIcon}>🔍</Text>
                  </TouchableOpacity>
                  {activeTab === 0 && (
                    <TouchableOpacity style={styles.scanBtn} onPress={async () => {
                      if (!permission?.granted) await requestPermission();
                      setScanning(true);
                    }}>
                      <Text style={styles.scanBtnIcon}>📷</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {activeTab === 0 && !scanning && (
                <View style={styles.quickActionRow}>
                  <TouchableOpacity
                    style={styles.quickCalBtn}
                    onPress={() => setIsQuickCalorieMode(true)}
                  >
                    <Text style={styles.quickCalBtnText}>⚡ Ajout rapide (kcal)</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.customToggleBtn}
                    onPress={() => setIsCustomMode(true)}
                  >
                    <Text style={styles.customToggleText}>+ Aliment perso</Text>
                  </TouchableOpacity>
                </View>
              )}

              {scanning && (
                <View style={styles.cameraWrapper}>
                  <CameraView
                    style={styles.camera}
                    onBarcodeScanned={onBarcodeScanned}
                    barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e"] }}
                  >
                    <View style={styles.finderContainer}>
                      <View style={styles.finder}>
                        <View style={[styles.corner, styles.topLeft]} />
                        <View style={[styles.corner, styles.topRight]} />
                        <View style={[styles.corner, styles.bottomLeft]} />
                        <View style={[styles.corner, styles.bottomRight]} />
                        <Animated.View style={[styles.laser, { transform: [{ translateY }] }]} />
                      </View>
                    </View>
                  </CameraView>
                  <TouchableOpacity style={styles.cancelScanBtn} onPress={() => setScanning(false)}>
                    <Text style={styles.cancelScanText}>ANNULER</Text>
                  </TouchableOpacity>
                </View>
              )}

              {loading ? (
                <ActivityIndicator style={{ marginTop: 20 }} color="#fc4c02" />
              ) : !scanning && (
                <>
                  {activeTab === 0 && query.trim().length === 0 && results.length === 0 && (
                    <View style={styles.quickSections}>
                      {recentLoading && recentFoods.length === 0 && frequentFoods.length === 0 ? (
                        <ActivityIndicator style={{ marginTop: 12 }} color="#fc4c02" />
                      ) : (
                        <>
                          {frequentFoods.length > 0 && (
                            <View style={styles.quickBlock}>
                              <Text style={styles.quickSectionTitle}>⭐ Fréquents</Text>
                              <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.frequentRow}
                              >
                                {frequentFoods.map((item, idx) => (
                                  <TouchableOpacity
                                    key={`freq-${idx}`}
                                    style={styles.frequentCard}
                                    onPress={() => selectItemWithDefaultQty(item)}
                                  >
                                    <Text style={styles.frequentName} numberOfLines={2}>
                                      {item.name}
                                    </Text>
                                    <Text style={styles.frequentMeta}>
                                      {Math.round(item.kcalPer100g)} kcal/100g • {item.count}×
                                    </Text>
                                    <TouchableOpacity
                                      style={styles.quickLogChip}
                                      onPress={(e) => {
                                        e.stopPropagation();
                                        quickLogRecent(item);
                                      }}
                                      disabled={submitting}
                                    >
                                      <Text style={styles.quickLogChipText}>
                                        ⚡ +{Math.round(item.lastQuantityGrams)}g
                                      </Text>
                                    </TouchableOpacity>
                                  </TouchableOpacity>
                                ))}
                              </ScrollView>
                            </View>
                          )}

                          {recentFoods.length > 0 && (
                            <View style={styles.quickBlock}>
                              <Text style={styles.quickSectionTitle}>🕘 Récents</Text>
                              {recentFoods.map((item, idx) => (
                                <TouchableOpacity
                                  key={`rec-${idx}`}
                                  style={styles.recentRow}
                                  onPress={() => selectItemWithDefaultQty(item)}
                                >
                                  <View style={styles.recentInfo}>
                                    <Text style={styles.resultName} numberOfLines={1}>
                                      {item.name}
                                    </Text>
                                    <Text style={styles.resultKcal}>
                                      {Math.round(item.kcalPer100g)} kcal/100g • Dernier: {Math.round(item.lastQuantityGrams)}g
                                    </Text>
                                  </View>
                                  <TouchableOpacity
                                    style={styles.quickLogBtn}
                                    onPress={(e) => {
                                      e.stopPropagation();
                                      quickLogRecent(item);
                                    }}
                                    disabled={submitting}
                                  >
                                    <Text style={styles.quickLogBtnText}>
                                      +{Math.round(item.lastQuantityGrams)}g
                                    </Text>
                                  </TouchableOpacity>
                                </TouchableOpacity>
                              ))}
                            </View>
                          )}
                        </>
                      )}
                    </View>
                  )}

                  {results.map((item, index) => (
                    <TouchableOpacity key={index} style={styles.resultItem} onPress={() => selectItemWithDefaultQty(item)}>
                      <View style={styles.resultHeader}>
                        <Text style={styles.resultName}>{item.name}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          {(item.source === 'USER_FOOD' || item.source === 'RECIPE') && (
                            <TouchableOpacity 
                              style={styles.editBtnSmall} 
                              onPress={(e) => {
                                e.stopPropagation();
                                if (item.source === 'USER_FOOD') {
                                  setSelectedFoodForEdit(item);
                                  setIsFoodCreatorVisible(true);
                                } else {
                                  setSelectedRecipeForEdit(item);
                                  setIsRecipeCreatorVisible(true);
                                }
                              }}
                            >
                              <Text style={styles.editIconSmall}>✏️</Text>
                            </TouchableOpacity>
                          )}
                          {item.source && (
                            <View style={[
                              styles.sourceBadge, 
                              { backgroundColor: item.source === 'USER_FOOD' ? '#dcfce7' : item.source === 'RECIPE' ? '#e0f2fe' : '#f3f4f6' }
                            ]}>
                              <Text style={[
                                styles.sourceBadgeText, 
                                { color: item.source === 'USER_FOOD' ? '#166534' : item.source === 'RECIPE' ? '#0369a1' : '#6b7280' }
                              ]}>
                                {item.source === 'USER_FOOD' ? 'MES ALIMENTS' : item.source === 'RECIPE' ? 'RECETTE' : item.source === 'CIQUAL' ? 'CIQUAL' : 'OFF'}
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>
                      <Text style={styles.resultKcal}>{Math.round(item.kcalPer100g)} kcal / 100g</Text>
                    </TouchableOpacity>
                  ))}
                  
                  {hasMore && results.length > 0 && (
                    <TouchableOpacity 
                      style={styles.loadMoreBtn} 
                      onPress={handleLoadMore}
                      disabled={loadingMore}
                    >
                      {loadingMore ? (
                        <ActivityIndicator color="#fc4c02" />
                      ) : (
                        <Text style={styles.loadMoreText}>Voir plus de résultats</Text>
                      )}
                    </TouchableOpacity>
                  )}
                </>
              )}
              
              {query.length >= 3 && results.length === 0 && !loading && !scanning && (
                <View style={styles.emptyContainer}>
                  <Text style={styles.emptyText}>Aucun résultat pour "{query}"</Text>
                  <TouchableOpacity style={styles.emptyCustomBtn} onPress={handleEmptyStatePress}>
                    <Text style={styles.emptyCustomBtnText}>
                      {activeTab === 2 ? `Créer la recette "${query}"` : `Ajouter "${query}" manuellement`}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          ) : (
            <View style={styles.formContainer}>
              {isQuickCalorieMode ? (
                <>
                  <View style={styles.selectedHeader}>
                    <Text style={styles.selectedName}>⚡ Ajout rapide</Text>
                    <Text style={styles.selectedKcal}>
                      Entrez directement vos calories sans peser
                    </Text>
                  </View>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Nom (optionnel)</Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="Ex: Resto, Sandwich, Café..."
                      value={quickName}
                      onChangeText={setQuickName}
                    />
                  </View>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Calories totales (kcal)</Text>
                    <TextInput
                      style={styles.qtyInput}
                      keyboardType="numeric"
                      placeholder="ex: 450"
                      value={quickKcal}
                      onChangeText={setQuickKcal}
                      autoFocus
                    />
                    <View style={styles.quickKcalPresets}>
                      {[150, 300, 500, 750, 1000].map((kcal) => (
                        <TouchableOpacity
                          key={kcal}
                          style={[
                            styles.quickKcalChip,
                            parseFloat(quickKcal) === kcal && styles.quickKcalChipActive,
                          ]}
                          onPress={() => setQuickKcal(String(kcal))}
                        >
                          <Text
                            style={[
                              styles.quickKcalChipText,
                              parseFloat(quickKcal) === kcal && styles.quickKcalChipTextActive,
                            ]}
                          >
                            {kcal}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                  <View style={styles.macroGrid}>
                    <View style={styles.macroBox}>
                      <Text style={styles.macroLabel}>Prot. (g)</Text>
                      <TextInput
                        style={styles.macroInput}
                        keyboardType="numeric"
                        placeholder="opt."
                        value={quickProteins}
                        onChangeText={setQuickProteins}
                      />
                    </View>
                    <View style={styles.macroBox}>
                      <Text style={styles.macroLabel}>Gluc. (g)</Text>
                      <TextInput
                        style={styles.macroInput}
                        keyboardType="numeric"
                        placeholder="opt."
                        value={quickCarbs}
                        onChangeText={setQuickCarbs}
                      />
                    </View>
                    <View style={styles.macroBox}>
                      <Text style={styles.macroLabel}>Lip. (g)</Text>
                      <TextInput
                        style={styles.macroInput}
                        keyboardType="numeric"
                        placeholder="opt."
                        value={quickFats}
                        onChangeText={setQuickFats}
                      />
                    </View>
                  </View>

                  <View style={styles.btnRow}>
                    <TouchableOpacity
                      style={styles.backBtn}
                      onPress={() => setIsQuickCalorieMode(false)}
                    >
                      <Text style={styles.backBtnText}>RETOUR</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.addAnotherBtn}
                      onPress={() => handleLog(true)}
                      disabled={submitting || !(parseFloat(quickKcal) > 0)}
                    >
                      <Text style={styles.addAnotherBtnText}>+ AUTRE</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.validBtn}
                      onPress={() => handleLog(false)}
                      disabled={submitting || !(parseFloat(quickKcal) > 0)}
                    >
                      <Text style={styles.validBtnText}>VALIDER</Text>
                    </TouchableOpacity>
                  </View>
                </>
              ) : (
                <>
                  {isCustomMode ? (
                    <>
                      <View style={styles.inputGroup}>
                        <Text style={styles.label}>Nom de l&apos;aliment</Text>
                        <TextInput style={styles.textInput} value={customName} onChangeText={setCustomName} />
                      </View>
                      <View style={styles.inputGroup}>
                        <Text style={styles.label}>Calories pour 100g</Text>
                        <TextInput style={styles.textInput} keyboardType="numeric" value={customKcal} onChangeText={setCustomKcal} />
                      </View>
                      <View style={styles.macroGrid}>
                        <View style={styles.macroBox}><Text style={styles.macroLabel}>Prot. (g)</Text><TextInput style={styles.macroInput} keyboardType="numeric" value={customProteins} onChangeText={setCustomProteins} /></View>
                        <View style={styles.macroBox}><Text style={styles.macroLabel}>Gluc. (g)</Text><TextInput style={styles.macroInput} keyboardType="numeric" value={customCarbs} onChangeText={setCustomCarbs} /></View>
                        <View style={styles.macroBox}><Text style={styles.macroLabel}>Lip. (g)</Text><TextInput style={styles.macroInput} keyboardType="numeric" value={customFats} onChangeText={setCustomFats} /></View>
                      </View>
                      <TouchableOpacity style={styles.checkboxRow} onPress={() => setSaveForFuture(!saveForFuture)}>
                        <View style={[styles.checkbox, saveForFuture && styles.checkboxActive]}>{saveForFuture && <Text style={styles.checkIcon}>✓</Text>}</View>
                        <Text style={styles.checkboxLabel}>Enregistrer dans &quot;Mes Aliments&quot;</Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <View style={styles.selectedHeader}>
                      <Text style={styles.selectedName}>{selectedItem.name}</Text>
                      <Text style={styles.selectedKcal}>{Math.round(selectedItem.kcalPer100g)} kcal / 100g</Text>
                    </View>
                  )}

                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Quantité (en grammes)</Text>
                    <TextInput style={styles.qtyInput} keyboardType="numeric" value={quantity} onChangeText={setQuantity} />
                    <QuantityQuickPicker value={quantity} onSelect={setQuantity} />
                  </View>

                  <Text style={styles.totalKcal}>
                    Total: {Math.round(((isCustomMode ? parseFloat(customKcal) : selectedItem.kcalPer100g) * (parseFloat(quantity) || 0)) / 100)} kcal
                  </Text>

                  <View style={styles.btnRow}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => isCustomMode ? setIsCustomMode(false) : setSelectedItem(null)}>
                      <Text style={styles.backBtnText}>RETOUR</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.addAnotherBtn}
                      onPress={() => handleLog(true)}
                      disabled={submitting || (isCustomMode && (!customName || !customKcal))}
                    >
                      <Text style={styles.addAnotherBtnText}>+ AUTRE</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.validBtn}
                      onPress={() => handleLog(false)}
                      disabled={submitting || (isCustomMode && (!customName || !customKcal))}
                    >
                      <Text style={styles.validBtnText}>VALIDER</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          )}
        </ScrollView>

        <RecipeCreator 
          visible={isRecipeCreatorVisible}
          initialRecipe={selectedRecipeForEdit}
          onClose={() => { setIsRecipeCreatorVisible(false); setSelectedRecipeForEdit(null); }}
          onSuccess={() => {
            setIsRecipeCreatorVisible(false);
            setSelectedRecipeForEdit(null);
            if (activeTab === 2) loadRecipes();
            else performSearch(searchPage);
          }}
        />

        <FoodCreator
          visible={isFoodCreatorVisible}
          initialFood={selectedFoodForEdit}
          onClose={() => { setIsFoodCreatorVisible(false); setSelectedFoodForEdit(null); }}
          onSuccess={() => {
            setIsFoodCreatorVisible(false);
            setSelectedFoodForEdit(null);
            if (activeTab === 1) loadCustomFoods();
            else performSearch(searchPage);
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fullContainer: { flex: 1, backgroundColor: "#fff", paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 20, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  title: { fontSize: 20, fontWeight: "800", color: "#111827" },
  closeBtn: { fontSize: 24, color: "#9ca3af", padding: 5 },
  mainScroll: { flex: 1 },
  scrollContent: { padding: 20 },
  searchRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  searchInput: { flex: 1, backgroundColor: "#f3f4f6", padding: 16, borderRadius: 12, fontSize: 16 },
  scanBtn: { backgroundColor: "#fc4c02", width: 56, borderRadius: 12, justifyContent: "center", alignItems: "center" },
  scanBtnIcon: { fontSize: 24 },
  searchBtn: { backgroundColor: "#111827", width: 56, borderRadius: 12, justifyContent: "center", alignItems: "center" },
  searchBtnIcon: { fontSize: 20 },
  quickActionRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  quickCalBtn: { flex: 1.2, paddingVertical: 11, borderRadius: 10, backgroundColor: "#fff7ed", borderWidth: 1, borderColor: "#fed7aa", alignItems: "center" },
  quickCalBtnText: { color: "#fc4c02", fontWeight: "800", fontSize: 13 },
  customToggleBtn: { flex: 1, paddingVertical: 11, borderRadius: 10, backgroundColor: "#f3f4f6", alignItems: "center" },
  customToggleText: { color: "#374151", fontWeight: "700", fontSize: 13 },
  quickKcalPresets: { flexDirection: "row", gap: 8, marginTop: 10 },
  quickKcalChip: { flex: 1, paddingVertical: 9, borderRadius: 10, backgroundColor: "#f3f4f6", borderWidth: 1, borderColor: "#e5e7eb", alignItems: "center" },
  quickKcalChipActive: { backgroundColor: "#fff7ed", borderColor: "#fc4c02" },
  quickKcalChipText: { fontSize: 13, fontWeight: "700", color: "#374151" },
  quickKcalChipTextActive: { color: "#fc4c02" },
  cameraWrapper: { height: 350, borderRadius: 24, overflow: "hidden", backgroundColor: "#000", marginBottom: 20 },
  camera: { flex: 1 },
  finderContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.3)' },
  finder: { width: 260, height: 180, position: 'relative' },
  corner: { position: 'absolute', width: 25, height: 25, borderColor: '#fc4c02', borderWidth: 4 },
  topLeft: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 12 },
  topRight: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 12 },
  bottomLeft: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 12 },
  bottomRight: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 12 },
  laser: { position: 'absolute', top: 0, left: 10, right: 10, height: 2, backgroundColor: '#fc4c02' },
  cancelScanBtn: { position: "absolute", bottom: 20, alignSelf: "center", backgroundColor: "rgba(0,0,0,0.8)", paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 },
  cancelScanText: { color: "#fff", fontWeight: "800" },
  resultItem: { paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: "#f3f4f6" },
  resultHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  resultName: { fontSize: 16, fontWeight: "600", color: "#374151", flex: 1 },
  sourceBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  sourceBadgeText: { fontSize: 10, fontWeight: "800" },
  resultKcal: { fontSize: 14, color: "#9ca3af", marginTop: 4 },
  emptyContainer: { alignItems: "center", marginTop: 30 },
  emptyText: { color: "#9ca3af", marginBottom: 15 },
  emptyCustomBtn: { backgroundColor: "#f3f4f6", padding: 12, borderRadius: 10 },
  emptyCustomBtnText: { color: "#4b5563", fontWeight: "700" },
  formContainer: { paddingBottom: 40 },
  label: { fontSize: 14, fontWeight: "600", color: "#4b5563", marginBottom: 8 },
  textInput: { backgroundColor: "#f3f4f6", padding: 15, borderRadius: 12, fontSize: 16, marginBottom: 15 },
  macroGrid: { flexDirection: "row", gap: 10, marginBottom: 20 },
  macroBox: { flex: 1 },
  macroLabel: { fontSize: 12, color: "#6b7280", marginBottom: 5, textAlign: 'center' },
  macroInput: { backgroundColor: "#f3f4f6", padding: 12, borderRadius: 10, textAlign: 'center' },
  checkboxRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 25 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: "#fc4c02", justifyContent: 'center', alignItems: 'center' },
  checkboxActive: { backgroundColor: "#fc4c02" },
  checkIcon: { color: "#fff", fontWeight: "bold" },
  checkboxLabel: { fontWeight: "600", color: "#374151" },
  selectedHeader: { marginBottom: 20 },
  selectedName: { fontSize: 22, fontWeight: "800", color: "#111827" },
  selectedKcal: { color: "#6b7280", marginTop: 5 },
  qtyInput: { backgroundColor: "#f3f4f6", padding: 20, borderRadius: 15, fontSize: 28, fontWeight: "800", textAlign: "center" },
  totalKcal: { fontSize: 24, fontWeight: "900", color: "#fc4c02", textAlign: "center", marginVertical: 25 },
  btnRow: { flexDirection: "row", gap: 12 },
  backBtn: { flex: 1, padding: 18, borderRadius: 15, borderWidth: 1, borderColor: "#d1d5db", alignItems: "center" },
  backBtnText: { fontWeight: "700", color: "#4b5563" },
  addAnotherBtn: { flex: 1.2, padding: 18, borderRadius: 15, backgroundColor: "#fff7ed", borderWidth: 1, borderColor: "#fc4c02", alignItems: "center" },
  addAnotherBtnText: { color: "#fc4c02", fontWeight: "700" },
  validBtn: { flex: 1.5, padding: 18, borderRadius: 15, backgroundColor: "#fc4c02", alignItems: "center" },
  validBtnText: { color: "#fff", fontWeight: "700" },
  quickSections: { marginTop: 4, marginBottom: 12 },
  quickBlock: { marginBottom: 18 },
  quickSectionTitle: { fontSize: 13, fontWeight: "800", color: "#6b7280", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 10 },
  frequentRow: { gap: 10, paddingRight: 8 },
  frequentCard: { width: 155, backgroundColor: "#f9fafb", borderRadius: 14, padding: 12, borderWidth: 1, borderColor: "#e5e7eb", justifyContent: "space-between" },
  frequentName: { fontSize: 14, fontWeight: "700", color: "#111827", marginBottom: 4 },
  frequentMeta: { fontSize: 12, color: "#6b7280", marginBottom: 10 },
  quickLogChip: { backgroundColor: "#fff7ed", borderRadius: 8, paddingVertical: 6, paddingHorizontal: 10, alignItems: "center", borderWidth: 1, borderColor: "#fed7aa" },
  quickLogChipText: { color: "#fc4c02", fontWeight: "800", fontSize: 12 },
  recentRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#f3f4f6", gap: 10 },
  recentInfo: { flex: 1 },
  quickLogBtn: { backgroundColor: "#fff7ed", borderWidth: 1, borderColor: "#fed7aa", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  quickLogBtnText: { color: "#fc4c02", fontWeight: "800", fontSize: 13 },
  inputGroup: { marginBottom: 20 },
  tabRow: { flexDirection: "row", backgroundColor: "#f3f4f6", borderRadius: 12, padding: 4, marginBottom: 15 },
  tab: { flex: 1, paddingVertical: 10, alignItems: "center", borderRadius: 10 },
  tabActive: { backgroundColor: "#fff", shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2, elevation: 2 },
  tabText: { fontSize: 14, fontWeight: "600", color: "#6b7280" },
  tabTextActive: { color: "#fc4c02" },
  loadMoreBtn: { padding: 16, alignItems: 'center', backgroundColor: '#f9fafb', borderRadius: 12, marginTop: 10, borderStyle: 'dashed', borderWidth: 1, borderColor: '#d1d5db' },
  loadMoreText: { color: '#fc4c02', fontWeight: '800', fontSize: 13 },
  editBtnSmall: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#f3f4f6', justifyContent: 'center', alignItems: 'center' },
  editIconSmall: { fontSize: 14 },
});
