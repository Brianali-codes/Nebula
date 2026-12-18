import React, { useId } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

interface NebulaLogoProps {
  size?: number;
  showWordmark?: boolean;
  primary?: string;
  secondary?: string;
}

export function NebulaLogo({
  size = 28,
  showWordmark = false,
  primary = '#a78bfa',
  secondary = '#38bdf8',
}: NebulaLogoProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const gradId = `nebulaGrad_${uid}`;

  return (
    <View style={styles.row}>
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Defs>
          <LinearGradient id={gradId} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={primary} />
            <Stop offset="1" stopColor={secondary} />
          </LinearGradient>
        </Defs>

        {/* Outer acoustic halo */}
        <Circle
          cx="32"
          cy="32"
          r="26"
          stroke={`url(#${gradId})`}
          strokeWidth="2.5"
          strokeOpacity="0.32"
        />

        {/* Tilted orbital soundwave */}
        <Path
          d="M11 38C15 24 31 15 47 19C53 20.5 55 25 53 30C49 41 33 49 17 45"
          stroke={`url(#${gradId})`}
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* Secondary inner wave */}
        <Path
          d="M21 26C26 20 38 19 44 25"
          stroke={secondary}
          strokeWidth="2.2"
          strokeOpacity="0.65"
          strokeLinecap="round"
        />

        {/* 4-point Nebula core star */}
        <Path
          d="M32 21L34.6 29.4L43 32L34.6 34.6L32 43L29.4 34.6L21 32L29.4 29.4L32 21Z"
          fill={`url(#${gradId})`}
        />
      </Svg>

      {showWordmark && (
        <Text style={[styles.wordmark, { fontSize: Math.max(13, Math.round(size * 0.56)) }]}>
          NEBULA
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  wordmark: {
    color: '#ffffff',
    fontWeight: '800',
    letterSpacing: 2.6,
  },
});