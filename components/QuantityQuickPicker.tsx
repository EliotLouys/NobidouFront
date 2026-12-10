import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";

export const QUICK_GRAM_PRESETS = [50, 100, 150, 200, 250, 500] as const;

interface Props {
  value: string;
  onSelect: (grams: string) => void;
}

/**
 * Displays quick-select gram preset buttons (50g..500g) for fast portion entry.
 */
export default function QuantityQuickPicker({ value, onSelect }: Props) {
  const numericValue = parseFloat(value);

  return (
    <View style={styles.grid}>
      {QUICK_GRAM_PRESETS.map((grams) => {
        const isActive = numericValue === grams;
        return (
          <TouchableOpacity
            key={grams}
            style={[styles.box, isActive && styles.boxActive]}
            onPress={() => onSelect(String(grams))}
          >
            <Text style={[styles.boxText, isActive && styles.boxTextActive]}>
              {grams}g
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
  },
  box: {
    flexGrow: 1,
    minWidth: "30%",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "#f3f4f6",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    alignItems: "center",
  },
  boxActive: {
    backgroundColor: "#fff7ed",
    borderColor: "#fc4c02",
  },
  boxText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#374151",
  },
  boxTextActive: {
    color: "#fc4c02",
  },
});
