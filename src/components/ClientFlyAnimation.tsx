import React, { useEffect } from 'react';
import { StyleSheet, Dimensions, View, Platform } from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  withSequence, 
  withSpring,
  Easing,
  interpolate,
  withDelay
} from 'react-native-reanimated';
import { User, Sparkles } from 'lucide-react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ClientFlyAnimationProps {
  onFinish: () => void;
  color?: string;
}

export const ClientFlyAnimation: React.FC<ClientFlyAnimationProps> = ({ onFinish, color = '#8b5cf6' }) => {
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0);
  const flashOpacity = useSharedValue(0);
  const targetPulse = useSharedValue(1);
  const targetWobble = useSharedValue(0);

  // Center of screen for the capture effect
  const centerX = SCREEN_WIDTH / 2;
  const centerY = SCREEN_HEIGHT / 2;

  useEffect(() => {
    // 1. Appear with a "pop" in the center
    opacity.value = withTiming(1, { duration: 200 });
    scale.value = withSpring(1.5, { damping: 12 });

    // 2. Immediate Pokeball Catch Effect
    const triggerCapture = () => {
      // flash
      flashOpacity.value = withSequence(
        withTiming(1, { duration: 100 }),
        withTiming(0, { duration: 400 })
      );
      
      // pulse & wobble
      targetPulse.value = withSequence(
        withSpring(1.4),
        withSpring(1)
      );

      targetWobble.value = withSequence(
        withTiming(15, { duration: 50 }),
        withTiming(-15, { duration: 100 }),
        withTiming(10, { duration: 100 }),
        withTiming(-10, { duration: 100 }),
        withTiming(0, { duration: 50 })
      );

      // Hide the user icon as it's "captured"
      scale.value = withDelay(100, withTiming(0, { duration: 200 }));
    };

    const timer = setTimeout(triggerCapture, 300);

    // SAFETY TIMEOUT: Ensure onFinish is ALWAYS called
    const safetyTimer = setTimeout(() => {
      onFinish();
    }, 1800);

    return () => {
      clearTimeout(timer);
      clearTimeout(safetyTimer);
    };
  }, []);

  const iconStyle = useAnimatedStyle(() => ({
    position: 'absolute',
    left: centerX - 30,
    top: centerY - 30,
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
    zIndex: 9999,
  }));

  const fakeFabStyle = useAnimatedStyle(() => ({
    position: 'absolute',
    left: centerX - 30,
    top: centerY - 30,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: color,
    justifyContent: 'center',
    alignItems: 'center',
    opacity: opacity.value,
    transform: [
      { scale: targetPulse.value },
      { rotate: `${targetWobble.value}deg` }
    ],
    zIndex: 9997,
    shadowColor: color,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 8,
  }));

  const flashStyle = useAnimatedStyle(() => ({
    position: 'absolute',
    left: centerX - 60,
    top: centerY - 60,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'white',
    opacity: flashOpacity.value,
    transform: [{ scale: interpolate(flashOpacity.value, [0, 1], [0.5, 2.5]) }],
    zIndex: 10000,
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Pokeball in center */}
      <Animated.View style={fakeFabStyle}>
        <View style={{ width: 32, height: 2, backgroundColor: 'rgba(255,255,255,0.5)', position: 'absolute', top: 29 }} />
      </Animated.View>

      {/* The Client Icon being captured */}
      <Animated.View style={[styles.iconContainer, iconStyle]}>
        <View style={[styles.iconBox, { backgroundColor: 'white', borderColor: color }]}>
          <User size={30} color={color} />
          <Sparkles size={12} color={color} style={styles.sparkle} />
        </View>
      </Animated.View>

      {/* Impact Flash */}
      <Animated.View style={flashStyle} />
    </View>
  );
};

const styles = StyleSheet.create({
  iconContainer: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 15 },
    shadowOpacity: 0.4,
    shadowRadius: 15,
    elevation: 20,
  },
  iconBox: {
    width: 60,
    height: 60,
    borderRadius: 22,
    borderWidth: 2.5,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'white',
  },
  sparkle: {
    position: 'absolute',
    top: 5,
    right: 5,
  }
});
