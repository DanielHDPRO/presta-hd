import React from "react";
import { View, Text, StyleSheet, ViewStyle, TextStyle } from "react-native";
import { useTheme } from "../contexts/ThemeContext";

interface PremiumLabelProps {
  icon?: React.ElementType;
  text: string;
  color?: string;
  variant?: "glass" | "solid" | "outline";
  style?: ViewStyle;
  textStyle?: TextStyle;
  iconSize?: number;
  numberOfLines?: number;
}

export const PremiumLabel: React.FC<PremiumLabelProps> = ({
  icon: Icon,
  text,
  color,
  variant = "glass",
  style,
  textStyle,
  iconSize = 10,
  numberOfLines,
}) => {
  const { colors } = useTheme();
  const baseColor = color || colors.primary;

  const getVariantStyle = () => {
    switch (variant) {
      case "outline":
        return {
          backgroundColor: "transparent",
          borderColor: baseColor,
          borderWidth: 1.5,
        };
      case "glass":
        return {
          backgroundColor: baseColor + "15",
          borderColor: baseColor + "30",
          borderWidth: 1,
        };
      case "solid":
      default:
        return {
          backgroundColor: baseColor,
          borderColor: baseColor,
        };
    }
  };

  const getTextColor = () => {
    if (variant === "solid" || variant === "glass" || variant === undefined) {
      // Logic for high contrast text: Solid uses white, glass uses solid color
      return variant === "glass" ? baseColor : "#ffffff"; 
    }
    return baseColor;
  };

  return (
    <View style={[styles.container, getVariantStyle(), style]}>
      {Icon && (
        <Icon 
          size={iconSize} 
          color={getTextColor()} 
          style={styles.icon} 
        />
      )}
      <Text 
        style={[
          styles.text, 
          { color: getTextColor() }, 
          textStyle
        ]} 
        numberOfLines={numberOfLines}
        ellipsizeMode="tail"
      >
        {text}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    alignSelf: "flex-start",
    flexShrink: 0,
  },
  icon: {
    marginRight: 4,
  },
  text: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
});
