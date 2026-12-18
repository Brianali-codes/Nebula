import React from 'react';
import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';
import {
  FONTS,
  TYPOGRAPHY,
  type FontWeightKey,
  type TypographyVariant,
} from '../constants/mixerData';

export interface AppTextProps extends TextProps {
  variant?: TypographyVariant;
  weight?: FontWeightKey;
  color?: string;
}

export function AppText({
  variant = 'body',
  weight,
  color,
  style,
  ...rest
}: AppTextProps) {
  const baseStyle = TYPOGRAPHY[variant];
  const flattened = style ? StyleSheet.flatten(style) : undefined;

  const cleanStyle: TextStyle | undefined = flattened
    ? { ...flattened, fontWeight: undefined }
    : undefined;

  return (
    <Text
      {...rest}
      style={[
        baseStyle,
        weight ? { fontFamily: FONTS[weight] } : undefined,
        color ? { color } : undefined,
        cleanStyle,
      ]}
    />
  );
}