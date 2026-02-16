import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import VectorIcon from '../common/VectorIcon';
import { COLORS } from '../../config/constants';

const { width, height } = Dimensions.get('window');

const CustomTabBar = ({ state, descriptors, navigation }) => {
  const insets = useSafeAreaInsets();
  
  // Responsive dimensions
  const [screenDimensions, setScreenDimensions] = useState(Dimensions.get('window'));
  
  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window }) => {
      setScreenDimensions(window);
    });
    return () => subscription?.remove();
  }, []);

  const isSmallScreen = screenDimensions.width < 375 || screenDimensions.height < 667;
  const isMediumScreen = screenDimensions.width >= 375 && screenDimensions.width < 414;
  const isLargeScreen = screenDimensions.width >= 414;

  // Responsive values
  const tabBarHeight = isSmallScreen ? 56 : isMediumScreen ? 60 : 64;
  const centerButtonSize = isSmallScreen ? 56 : isMediumScreen ? 60 : 64;
  const centerButtonElevation = isSmallScreen ? 28 : isMediumScreen ? 30 : 32;
  const iconSize = isSmallScreen ? 22 : 24;
  const centerIconSize = isSmallScreen ? 26 : 28;
  const iconContainerSize = isSmallScreen ? 44 : 48;
  const borderRadius = isSmallScreen ? 20 : 24;
  const paddingTop = isSmallScreen ? 8 : 12;
  const paddingBottom = isSmallScreen ? 6 : 8;
  const paddingHorizontal = isSmallScreen ? 4 : 8;
  
  const tabWidth = screenDimensions.width / state.routes.length;
  
  // Animation values
  const translateX = useRef(new Animated.Value(0)).current;
  const scaleAnims = useRef(state.routes.map(() => new Animated.Value(1))).current;
  const centerButtonScale = useRef(new Animated.Value(1)).current;
  const centerButtonPulse = useRef(new Animated.Value(1)).current;

  // Animate tab indicator
  useEffect(() => {
    Animated.spring(translateX, {
      toValue: state.index * tabWidth,
      useNativeDriver: true,
      tension: 80,
      friction: 10,
    }).start();
  }, [state.index, tabWidth]);

  // Pulse animation for center button
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(centerButtonPulse, {
          toValue: 1.15,
          duration: 1500,
          useNativeDriver: true,
        }),
        Animated.timing(centerButtonPulse, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const handlePress = (route, index, isFocused) => {
    const event = navigation.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });

    if (!isFocused && !event.defaultPrevented) {
      // Animate icon scale
      Animated.sequence([
        Animated.timing(scaleAnims[index], {
          toValue: 0.85,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnims[index], {
          toValue: 1,
          tension: 100,
          friction: 5,
          useNativeDriver: true,
        }),
      ]).start();

      navigation.navigate(route.name);
    }
  };

  const handleCenterButtonPress = () => {
    const centerIndex = Math.floor(state.routes.length / 2);
    const route = state.routes[centerIndex];
    
    // Animate center button
    Animated.sequence([
      Animated.timing(centerButtonScale, {
        toValue: 0.9,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.spring(centerButtonScale, {
        toValue: 1,
        tension: 100,
        friction: 5,
        useNativeDriver: true,
      }),
    ]).start();

    navigation.navigate(route.name);
  };

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      {/* Background with shadow */}
      <View style={[
        styles.tabBarBackground,
        {
          borderTopLeftRadius: borderRadius,
          borderTopRightRadius: borderRadius,
          paddingTop,
          paddingBottom,
          paddingHorizontal,
        }
      ]}>
        {/* Floating indicator for active tab */}
        <Animated.View
          style={[
            styles.activeIndicator,
            {
              transform: [{ translateX }],
              width: tabWidth,
              height: isSmallScreen ? 2 : 3,
            },
          ]}
        />

        {/* Tab buttons */}
        <View style={[styles.tabsContainer, { height: tabBarHeight }]}>
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const isFocused = state.index === index;
            const isCenterTab = index === Math.floor(state.routes.length / 2);

            // Get icon name from options
            const iconName = options.tabBarIcon
              ? options.tabBarIcon({ focused: isFocused, color: COLORS.primary }).props.name
              : 'home';

            // Skip rendering center tab in normal flow
            if (isCenterTab) {
              return <View key={route.key} style={styles.centerTabPlaceholder} />;
            }

            return (
              <TouchableOpacity
                key={route.key}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel}
                testID={options.tabBarTestID}
                onPress={() => handlePress(route, index, isFocused)}
                style={styles.tabButton}
                activeOpacity={0.7}
              >
                <Animated.View
                  style={[
                    styles.iconContainer,
                    isFocused && styles.iconContainerActive,
                    { 
                      transform: [{ scale: scaleAnims[index] }],
                      width: iconContainerSize,
                      height: iconContainerSize,
                      borderRadius: iconContainerSize / 2,
                    },
                  ]}
                >
                  <VectorIcon
                    name={iconName}
                    size={iconSize}
                    color={isFocused ? COLORS.primary : '#8A8D91'}
                    filled={isFocused}
                  />
                </Animated.View>

                {/* Label */}
                {options.tabBarLabel && (
                  <Animated.Text
                    style={[
                      styles.label,
                      isFocused && styles.labelActive,
                      { 
                        fontSize: isSmallScreen ? 10 : 11,
                        marginTop: isSmallScreen ? 2 : 4,
                      },
                    ]}
                  >
                    {options.tabBarLabel}
                  </Animated.Text>
                )}

                {/* Badge */}
                {options.tabBarBadge && (
                  <View style={[
                    styles.badge,
                    { 
                      top: isSmallScreen ? 2 : 4,
                      right: isSmallScreen ? '22%' : '25%',
                    }
                  ]}>
                    <View style={[
                      styles.badgeInner,
                      {
                        minWidth: isSmallScreen ? 18 : 20,
                        height: isSmallScreen ? 18 : 20,
                        borderRadius: isSmallScreen ? 9 : 10,
                        paddingHorizontal: isSmallScreen ? 4 : 6,
                      }
                    ]}>
                      <Animated.Text style={[
                        styles.badgeText,
                        { fontSize: isSmallScreen ? 9 : 10 }
                      ]}>
                        {options.tabBarBadge > 99 ? '99+' : options.tabBarBadge}
                      </Animated.Text>
                    </View>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Center floating button */}
        <TouchableOpacity
          onPress={handleCenterButtonPress}
          activeOpacity={0.8}
          style={[
            styles.centerButtonContainer,
            {
              top: -centerButtonElevation,
              width: centerButtonSize + 20,
              height: centerButtonSize + 20,
              marginLeft: -(centerButtonSize + 20) / 2,
            }
          ]}
        >
          {/* Outer pulsing circle */}
          <Animated.View
            style={[
              styles.centerButtonPulse,
              {
                width: centerButtonSize + 20,
                height: centerButtonSize + 20,
                borderRadius: (centerButtonSize + 20) / 2,
                transform: [{ scale: centerButtonPulse }],
                opacity: centerButtonPulse.interpolate({
                  inputRange: [1, 1.15],
                  outputRange: [0.3, 0],
                }),
              },
            ]}
          />
          
          {/* Middle glow circle */}
          <View style={[
            styles.centerButtonGlow,
            {
              width: centerButtonSize + 10,
              height: centerButtonSize + 10,
              borderRadius: (centerButtonSize + 10) / 2,
            }
          ]} />
          
          {/* Main button */}
          <Animated.View
            style={[
              styles.centerButton,
              { 
                transform: [{ scale: centerButtonScale }],
                width: centerButtonSize,
                height: centerButtonSize,
                borderRadius: centerButtonSize / 2,
                borderWidth: isSmallScreen ? 3 : 4,
              },
            ]}
          >
            <VectorIcon name="search" size={centerIconSize} color="#FFFFFF" />
          </Animated.View>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  tabBarBackground: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 20,
  },
  activeIndicator: {
    position: 'absolute',
    top: 0,
    backgroundColor: COLORS.primary,
    borderRadius: 2,
  },
  tabsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  iconContainerActive: {
    backgroundColor: `${COLORS.primary}15`,
  },
  label: {
    fontWeight: '600',
    color: '#8A8D91',
    letterSpacing: 0.2,
  },
  labelActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  badge: {
    position: 'absolute',
  },
  badgeInner: {
    backgroundColor: '#F44336',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  centerTabPlaceholder: {
    flex: 1,
  },
  centerButtonContainer: {
    position: 'absolute',
    left: '50%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerButtonPulse: {
    position: 'absolute',
    backgroundColor: COLORS.primary,
  },
  centerButtonGlow: {
    position: 'absolute',
    backgroundColor: `${COLORS.primary}40`,
  },
  centerButton: {
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 12,
    borderColor: '#FFFFFF',
  },
});

export default CustomTabBar;
