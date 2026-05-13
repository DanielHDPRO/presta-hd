import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  StatusBar,
  Dimensions,
} from "react-native";
import { Menu } from "lucide-react-native";
import { useTheme } from "../contexts/ThemeContext";

const SCREEN_WIDTH = Dimensions.get("window").width;

interface ScreenHeaderProps {
  title: string;
  rightElement?: React.ReactNode;
  showMenu?: boolean;
  navigation?: any; // optional — passed directly when useNavigation isn't available
}

export const ScreenHeader: React.FC<ScreenHeaderProps> = ({
  title,
  rightElement,
  showMenu = true,
  navigation,
}) => {
  const { colors } = useTheme();

  const handleMenuPress = () => {
    try {
      if (navigation?.openDrawer) {
        navigation.openDrawer();
      }
    } catch (e) {
      console.log("Drawer open failed", e);
    }
  };

  return (
    <View
      style={[
        styles.header,
        {
          backgroundColor: colors.header,
          borderBottomColor: colors.border + "20",
          paddingTop:
            Platform.OS === "android"
              ? (StatusBar.currentHeight || 0) + 8
              : 10,
        },
      ]}
    >
      <View style={styles.content}>
        {showMenu ? (
          <TouchableOpacity
            onPress={handleMenuPress}
            style={styles.iconBtn}
            activeOpacity={0.7}
          >
            <Menu size={24} color={colors.text} strokeWidth={2} />
          </TouchableOpacity>
        ) : (
          <View style={styles.spacer} />
        )}

        <Text
          style={[styles.title, { color: colors.text }]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {title}
        </Text>

        <View style={styles.rightSide}>
          {rightElement || <View style={styles.spacer} />}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    width: "100%",
    paddingBottom: 14,
    borderBottomWidth: 1,
    zIndex: 100,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    minHeight: 48,
  },
  iconBtn: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "flex-start",
  },
  title: {
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: -0.3,
    flex: 1,
    textAlign: "center",
  },
  rightSide: {
    width: 40,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  spacer: {
    width: 40,
  },
});
