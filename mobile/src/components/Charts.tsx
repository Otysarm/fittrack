import React, { useState } from "react";
import { LayoutChangeEvent, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from "react-native-svg";

import { colors } from "../theme";
import type { Point } from "../types";
import { fmt } from "../utils";

/* ---------- Semicircle gauge (240 degree arc) ---------- */
function polar(cx: number, cy: number, r: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}
export function Ring({ pct, size = 210, stroke = 18, color = colors.teal, children }: {
  pct: number; size?: number; stroke?: number; color?: string; children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2, cx = size / 2, cy = size / 2;
  const start = 150, sweep = 240;                       // gauge opens at the bottom
  const p0 = polar(cx, cy, r, start), p1 = polar(cx, cy, r, start + sweep);
  const d = `M ${p0.x} ${p0.y} A ${r} ${r} 0 1 1 ${p1.x} ${p1.y}`;
  const len = (Math.PI * r * sweep) / 180;
  const filled = (Math.min(100, Math.max(0, pct)) / 100) * len;
  return (
    <View style={{ width: size, height: size * 0.82, alignItems: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <Path d={d} stroke="#C9E4DE" strokeWidth={stroke} strokeLinecap="round" fill="none" />
        <Path d={d} stroke={color} strokeWidth={stroke} strokeLinecap="round" fill="none"
          strokeDasharray={`${filled} ${len}`} />
      </Svg>
      <View style={{ position: "absolute", top: size * 0.34, alignItems: "center" }}>{children}</View>
    </View>
  );
}

/* ---------- Two-series line chart (calories vs steps) ---------- */
export function LineChart({ points, height = 190 }: { points: Point[]; height?: number }) {
  const [w, setW] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);
  const padL = 40, padR = 10, padT = 12, padB = 26;
  const iw = Math.max(0, w - padL - padR), ih = height - padT - padB;
  const maxSteps = Math.max(1000, ...points.map((p) => p.steps));
  const maxCal = Math.max(100, ...points.map((p) => p.calories));
  const niceMax = Math.ceil(maxSteps / 1500) * 1500 || 1500;
  const x = (i: number) => padL + (points.length <= 1 ? iw / 2 : (i * iw) / (points.length - 1));
  const line = (vals: number[], max: number) =>
    vals.map((v, i) => `${i ? "L" : "M"} ${x(i)} ${padT + ih - (v / max) * ih}`).join(" ");
  const area = (vals: number[], max: number) =>
    `${line(vals, max)} L ${x(vals.length - 1)} ${padT + ih} L ${x(0)} ${padT + ih} Z`;
  const steps = points.map((p) => p.steps), cals = points.map((p) => p.calories);
  return (
    <View onLayout={onLayout}>
      <View style={s.legend}>
        <View style={s.legendItem}><View style={[s.dot, { backgroundColor: colors.orange }]} /><Text style={s.legendText}>Calories</Text></View>
        <View style={s.legendItem}><View style={[s.dot, { backgroundColor: colors.teal }]} /><Text style={s.legendText}>Steps</Text></View>
      </View>
      {w > 0 && (
        <Svg width={w} height={height}>
          <Defs>
            <LinearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.teal} stopOpacity="0.28" /><Stop offset="1" stopColor={colors.teal} stopOpacity="0" />
            </LinearGradient>
          </Defs>
          {[0, 0.5, 1].map((t) => (
            <G key={t}>
              <Line x1={padL} x2={w - padR} y1={padT + ih - t * ih} y2={padT + ih - t * ih} stroke="#E5EAF2" strokeWidth={1} />
              <SvgText x={padL - 6} y={padT + ih - t * ih + 4} fontSize={10} fill={colors.muted} textAnchor="end">{fmt(t * niceMax)}</SvgText>
            </G>
          ))}
          <Path d={area(steps, niceMax)} fill="url(#g1)" />
          <Path d={line(steps, niceMax)} stroke={colors.teal} strokeWidth={3} fill="none" strokeLinejoin="round" />
          <Path d={line(cals, maxCal * 1.25)} stroke={colors.orange} strokeWidth={3} fill="none" strokeLinejoin="round" />
          {points.map((p, i) => (
            <G key={p.date}>
              <Circle cx={x(i)} cy={padT + ih - (p.steps / niceMax) * ih} r={3.5} fill="#fff" stroke={colors.teal} strokeWidth={2} />
              <SvgText x={x(i)} y={height - 8} fontSize={10} fill={colors.muted} textAnchor="middle">{p.label}</SvgText>
            </G>
          ))}
        </Svg>
      )}
    </View>
  );
}

/* ---------- Mini bar chart (dashboard previews) ---------- */
export function MiniBars({ values, color, highlightLast = true }: { values: number[]; color: string; highlightLast?: boolean }) {
  const max = Math.max(1, ...values);
  const h = 56, bw = 12, gap = 6;
  return (
    <Svg width={values.length * (bw + gap)} height={h}>
      {values.map((v, i) => {
        const bh = Math.max(4, (v / max) * h);
        const last = highlightLast && i === values.length - 1;
        return <Rect key={i} x={i * (bw + gap)} y={h - bh} width={bw} height={bh} rx={4} fill={color} opacity={last ? 1 : 0.4} />;
      })}
    </Svg>
  );
}

const s = StyleSheet.create({
  legend: { flexDirection: "row", gap: 14, marginBottom: 6 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 12, color: colors.muted },
});
