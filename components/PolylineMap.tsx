import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, {
  Path,
  Circle,
  Line,
  Rect,
  Text as SvgText,
} from "react-native-svg";
import { decodePolyline, projectPolylineToSvg } from "../utils/strava";

interface Props {
  polyline?: string | null;
  variant?: "thumbnail" | "detail";
  width?: number;
  height?: number;
  strokeColor?: string;
}

const THUMB_WIDTH = 96;
const THUMB_HEIGHT = 72;
const DETAIL_VIEWBOX_WIDTH = 340;
const DETAIL_VIEWBOX_HEIGHT = 220;

export default function PolylineMap({
  polyline,
  variant = "thumbnail",
  width,
  height,
  strokeColor = "#fc4c02",
}: Props) {
  const isDetail = variant === "detail";
  const vbWidth = isDetail ? DETAIL_VIEWBOX_WIDTH : (width ?? THUMB_WIDTH);
  const vbHeight = isDetail ? DETAIL_VIEWBOX_HEIGHT : (height ?? THUMB_HEIGHT);
  const padding = isDetail ? 26 : 9;

  const projected = useMemo(() => {
    const coords = decodePolyline(polyline);
    return projectPolylineToSvg(coords, vbWidth, vbHeight, padding);
  }, [polyline, vbWidth, vbHeight, padding]);

  if (!projected) {
    if (!isDetail) return null;
    return (
      <View style={[styles.detailEmpty, { height: height ?? 160 }]}>
        <Text style={styles.detailEmptyIcon}>🏠</Text>
        <Text style={styles.detailEmptyText}>
          Activité sans tracé GPS (indoor ou capteur sans GPS)
        </Text>
      </View>
    );
  }

  if (!isDetail) {
    const w = width ?? THUMB_WIDTH;
    const h = height ?? THUMB_HEIGHT;
    return (
      <View style={[styles.thumbContainer, { width: w, height: h }]}>
        <Svg width={w} height={h} viewBox={`0 0 ${vbWidth} ${vbHeight}`}>
          <Line
            x1={0}
            y1={vbHeight / 2}
            x2={vbWidth}
            y2={vbHeight / 2}
            stroke="#e2e8f0"
            strokeWidth={0.75}
            strokeDasharray="3 3"
          />
          <Line
            x1={vbWidth / 2}
            y1={0}
            x2={vbWidth / 2}
            y2={vbHeight}
            stroke="#e2e8f0"
            strokeWidth={0.75}
            strokeDasharray="3 3"
          />
          <Path
            d={projected.pathData}
            fill="none"
            stroke={strokeColor}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Circle
            cx={projected.start.x}
            cy={projected.start.y}
            r={3.2}
            fill="#10b981"
            stroke="#ffffff"
            strokeWidth={1.2}
          />
          <Circle
            cx={projected.end.x}
            cy={projected.end.y}
            r={3.2}
            fill="#111827"
            stroke="#ffffff"
            strokeWidth={1.2}
          />
        </Svg>
      </View>
    );
  }

  const gridCols = [0.2, 0.4, 0.6, 0.8];
  const gridRows = [0.25, 0.5, 0.75];
  const scaleX = 16;
  const scaleY = vbHeight - 16;

  return (
    <View style={styles.detailWrapper}>
      <Svg
        width="100%"
        height={height ?? DETAIL_VIEWBOX_HEIGHT}
        viewBox={`0 0 ${vbWidth} ${vbHeight}`}
      >
        <Rect
          x={0}
          y={0}
          width={vbWidth}
          height={vbHeight}
          rx={16}
          fill="#0f172a"
        />

        {gridCols.map((ratio) => (
          <Line
            key={`col-${ratio}`}
            x1={vbWidth * ratio}
            y1={0}
            x2={vbWidth * ratio}
            y2={vbHeight}
            stroke="#1e293b"
            strokeWidth={1}
          />
        ))}
        {gridRows.map((ratio) => (
          <Line
            key={`row-${ratio}`}
            x1={0}
            y1={vbHeight * ratio}
            x2={vbWidth}
            y2={vbHeight * ratio}
            stroke="#1e293b"
            strokeWidth={1}
          />
        ))}

        {/* Soft glow behind the route */}
        <Path
          d={projected.pathData}
          fill="none"
          stroke={strokeColor}
          strokeOpacity={0.25}
          strokeWidth={8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Crisp route line */}
        <Path
          d={projected.pathData}
          fill="none"
          stroke={strokeColor}
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Start & finish markers */}
        <Circle
          cx={projected.start.x}
          cy={projected.start.y}
          r={5.5}
          fill="#10b981"
          stroke="#ffffff"
          strokeWidth={2}
        />
        <Circle
          cx={projected.end.x}
          cy={projected.end.y}
          r={5.5}
          fill="#ef4444"
          stroke="#ffffff"
          strokeWidth={2}
        />

        {/* Compass North indicator */}
        <SvgText
          x={vbWidth - 18}
          y={22}
          fill="#94a3b8"
          fontSize={11}
          fontWeight="bold"
          textAnchor="middle"
        >
          N
        </SvgText>
        <Line
          x1={vbWidth - 18}
          y1={26}
          x2={vbWidth - 18}
          y2={36}
          stroke="#64748b"
          strokeWidth={1.5}
        />

        {/* Scale bar */}
        {projected.scaleBar && (
          <>
            <Line
              x1={scaleX}
              y1={scaleY}
              x2={scaleX + projected.scaleBar.widthPx}
              y2={scaleY}
              stroke="#cbd5e1"
              strokeWidth={2}
            />
            <Line
              x1={scaleX}
              y1={scaleY - 4}
              x2={scaleX}
              y2={scaleY + 2}
              stroke="#cbd5e1"
              strokeWidth={1.5}
            />
            <Line
              x1={scaleX + projected.scaleBar.widthPx}
              y1={scaleY - 4}
              x2={scaleX + projected.scaleBar.widthPx}
              y2={scaleY + 2}
              stroke="#cbd5e1"
              strokeWidth={1.5}
            />
            <SvgText
              x={scaleX}
              y={scaleY - 7}
              fill="#cbd5e1"
              fontSize={10}
              fontWeight="600"
            >
              {projected.scaleBar.label}
            </SvgText>
          </>
        )}
      </Svg>

      <View style={styles.detailLegend}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: "#10b981" }]} />
          <Text style={styles.legendText}>Départ</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: "#ef4444" }]} />
          <Text style={styles.legendText}>Arrivée</Text>
        </View>
        <Text style={styles.offlineBadge}>Tracé vectoriel hors-ligne</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  thumbContainer: {
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  detailWrapper: {
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#0f172a",
  },
  detailLegend: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "#1e293b",
    gap: 14,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "#ffffff",
  },
  legendText: {
    color: "#e2e8f0",
    fontSize: 12,
    fontWeight: "600",
  },
  offlineBadge: {
    marginLeft: "auto",
    color: "#94a3b8",
    fontSize: 11,
    fontWeight: "600",
  },
  detailEmpty: {
    backgroundColor: "#f8fafc",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    gap: 6,
  },
  detailEmptyIcon: {
    fontSize: 28,
  },
  detailEmptyText: {
    color: "#64748b",
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
  },
});
