import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  Image,
  Animated,
  Dimensions,
  Platform,
} from 'react-native';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
} from '../../config/constants';
import permissionService from '../../services/permissionService';

const { width, height } = Dimensions.get('window');
const statusBarHeight = Platform.OS === 'android' ? StatusBar.currentHeight : 0;

// Responsive sizing based on screen dimensions
const isSmallDevice = width < 375;
const isMediumDevice = width >= 375 && width < 414;

// Logo size calculation (responsive)
const logoSize = isSmallDevice ? width * 0.5 : isMediumDevice ? width * 0.55 : width * 0.6;
const maxLogoSize = 280;
const minLogoSize = 180;
const responsiveLogoSize = Math.min(Math.max(logoSize, minLogoSize), maxLogoSize);

const SplashScreen = ({ onComplete }) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.5)).current;
  const textSlideAnim = useRef(new Animated.Value(50)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  
  const [loadingText, setLoadingText] = useState('Initializing...');

  useEffect(() => {
    console.log('🎬 Professional Splash Screen: Starting animations...');
    
    // Sequence of animations for professional look
    const animationSequence = Animated.sequence([
      // Phase 1: Logo entrance (0-1.5s)
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 60,
          friction: 10,
          useNativeDriver: true,
        }),
      ]),
      
      // Phase 2: Text slide in (1.5-2.5s)
      Animated.parallel([
        Animated.spring(textSlideAnim, {
          toValue: 0,
          tension: 80,
          friction: 8,
          useNativeDriver: true,
        }),
        Animated.timing(progressAnim, {
          toValue: 1,
          duration: 3500,
          useNativeDriver: false,
        }),
      ]),
    ]);

    // Start gentle pulsing animation for logo
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.05,
          duration: 1500,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true,
        }),
      ])
    );

    // Start animations
    animationSequence.start();
    pulseAnimation.start();

    // Loading text changes with permission requests
    const textTimer1 = setTimeout(() => setLoadingText('Loading resources...'), 1000);
    
    // Request permissions at 1.5s
    const permissionTimer = setTimeout(async () => {
      setLoadingText('Requesting permissions...');
      console.log('🔐 Requesting permissions during splash...');
      await permissionService.requestAllPermissions();
      setLoadingText('Setting up...');
    }, 1500);
    
    const textTimer2 = setTimeout(() => setLoadingText('Almost ready...'), 4000);

    // Complete splash screen after 5 seconds
    const completeTimer = setTimeout(() => {
      console.log('🚀 Professional Splash: Completing...');
      pulseAnimation.stop();
      if (onComplete) {
        onComplete();
      }
    }, 5000);

    return () => {
      console.log('🧹 Professional Splash: Cleaning up');
      clearTimeout(textTimer1);
      clearTimeout(permissionTimer);
      clearTimeout(textTimer2);
      clearTimeout(completeTimer);
      pulseAnimation.stop();
    };
  }, [onComplete, fadeAnim, scaleAnim, textSlideAnim, progressAnim, pulseAnim]);

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.container}>
      <StatusBar 
        barStyle="light-content" 
        backgroundColor="#1AB5AF"
        translucent={false}
      />
      
      {/* Background with Gradient Effect */}
      <View style={styles.gradient}>
        {/* Background Pattern */}
        <View style={styles.backgroundPattern}>
          <View style={[styles.circle, styles.circle1]} />
          <View style={[styles.circle, styles.circle2]} />
          <View style={[styles.circle, styles.circle3]} />
        </View>

        {/* Main Content */}
        <View style={styles.content}>
          {/* Logo Section */}
          <Animated.View
            style={[
              styles.logoSection,
              {
                opacity: fadeAnim,
                transform: [
                  { scale: Animated.multiply(scaleAnim, pulseAnim) },
                ],
              },
            ]}
          >
            <View style={styles.logoContainer}>
              <Image
                source={require('../../assets/logo.jpeg')}
                style={styles.logo}
                resizeMode="cover"
              />
            </View>
          </Animated.View>

          {/* App Info Section */}
          <Animated.View
            style={[
              styles.textSection,
              {
                opacity: fadeAnim,
                transform: [{ translateY: textSlideAnim }],
              },
            ]}
          >
            <Text style={styles.appName}>Quick Chat</Text>
            <Text style={styles.tagline}>Talk & Earn</Text>
            <View style={styles.divider} />
            <Text style={styles.subtitle}>Connect with Expert Advisers</Text>
            <Text style={styles.motivationText}>Get Solutions • Share Knowledge • Earn Together</Text>
          </Animated.View>

          {/* Loading Section */}
          <Animated.View
            style={[
              styles.loadingSection,
              {
                opacity: fadeAnim,
              },
            ]}
          >
            <Text style={styles.loadingText}>{loadingText}</Text>
            
            {/* Progress Bar */}
            <View style={styles.progressContainer}>
              <Animated.View
                style={[
                  styles.progressBar,
                  {
                    width: progressWidth,
                  },
                ]}
              />
            </View>

            {/* Loading Dots */}
            <View style={styles.dotsContainer}>
              <Animated.View style={[styles.dot, { opacity: fadeAnim }]} />
              <Animated.View style={[styles.dot, { opacity: fadeAnim }]} />
              <Animated.View style={[styles.dot, { opacity: fadeAnim }]} />
            </View>
          </Animated.View>

          {/* Version Info */}
          <Animated.View
            style={[
              styles.versionSection,
              {
                opacity: fadeAnim,
              },
            ]}
          >
            <Text style={styles.versionText}>Version 1.0.0</Text>
            <Text style={styles.copyrightText}>© 2026 Quick Chat</Text>
          </Animated.View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1AB5AF',
  },
  gradient: {
    flex: 1,
    backgroundColor: '#1AB5AF',
    position: 'relative',
    paddingTop: statusBarHeight,
  },
  backgroundPattern: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  circle: {
    position: 'absolute',
    borderRadius: 1000,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  circle1: {
    width: width * 0.8,
    height: width * 0.8,
    top: -width * 0.4,
    right: -width * 0.4,
  },
  circle2: {
    width: width * 0.5,
    height: width * 0.5,
    bottom: height * 0.05,
    left: -width * 0.25,
  },
  circle3: {
    width: width * 0.3,
    height: width * 0.3,
    top: height * 0.25,
    right: width * 0.08,
  },
  content: {
    flex: 1,
    justifyContent: 'space-evenly',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.xl * 2,
    position: 'relative',
    zIndex: 1,
  },
  logoSection: {
    alignItems: 'center',
    marginBottom: height * 0.02,
  },
  logoContainer: {
    width: responsiveLogoSize,
    height: responsiveLogoSize,
    borderRadius: responsiveLogoSize / 2,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 15 },
    shadowOpacity: 0.3,
    shadowRadius: 25,
    elevation: 20,
    padding: responsiveLogoSize * 0.03,
  },
  logo: {
    width: responsiveLogoSize * 0.95,
    height: responsiveLogoSize * 0.95,
    borderRadius: (responsiveLogoSize * 0.95) / 2,
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  textSection: {
    alignItems: 'center',
    marginBottom: height * 0.02,
    paddingHorizontal: SPACING.md,
  },
  appName: {
    fontSize: isSmallDevice ? 32 : isMediumDevice ? 38 : 42,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: SPACING.xs,
    letterSpacing: 2,
    textShadowColor: 'rgba(0, 0, 0, 0.4)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 6,
    textAlign: 'center',
  },
  tagline: {
    fontSize: isSmallDevice ? FONT_SIZES.lg : FONT_SIZES.xl,
    color: '#E0E7FF',
    fontWeight: '700',
    marginBottom: SPACING.lg,
    letterSpacing: 1,
    textShadowColor: 'rgba(0, 0, 0, 0.2)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
    textAlign: 'center',
  },
  divider: {
    width: isSmallDevice ? 60 : 80,
    height: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 2,
    marginBottom: SPACING.lg,
    opacity: 0.9,
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
  },
  subtitle: {
    fontSize: isSmallDevice ? FONT_SIZES.sm : FONT_SIZES.md,
    color: '#C7D2FE',
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: 0.5,
    lineHeight: isSmallDevice ? 18 : 22,
    marginBottom: SPACING.sm,
    paddingHorizontal: SPACING.sm,
  },
  motivationText: {
    fontSize: isSmallDevice ? FONT_SIZES.xs : FONT_SIZES.sm,
    color: '#E0E7FF',
    fontWeight: '500',
    textAlign: 'center',
    letterSpacing: 0.3,
    lineHeight: isSmallDevice ? 16 : 18,
    opacity: 0.9,
    paddingHorizontal: SPACING.sm,
  },
  loadingSection: {
    alignItems: 'center',
    marginBottom: height * 0.02,
    width: '100%',
    paddingHorizontal: SPACING.md,
  },
  loadingText: {
    fontSize: isSmallDevice ? FONT_SIZES.md : FONT_SIZES.lg,
    color: '#E0E7FF',
    fontWeight: '600',
    marginBottom: SPACING.lg,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  progressContainer: {
    width: width * 0.7,
    maxWidth: 300,
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 3,
    marginBottom: SPACING.lg,
    overflow: 'hidden',
    shadowColor: 'rgba(0, 0, 0, 0.2)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 3,
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 6,
  },
  dotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    marginHorizontal: 6,
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
  },
  versionSection: {
    alignItems: 'center',
    paddingBottom: SPACING.lg,
  },
  versionText: {
    fontSize: isSmallDevice ? FONT_SIZES.xs : FONT_SIZES.sm,
    color: '#C7D2FE',
    fontWeight: '600',
    marginBottom: SPACING.xs,
    letterSpacing: 0.3,
  },
  copyrightText: {
    fontSize: isSmallDevice ? FONT_SIZES.xs : FONT_SIZES.sm,
    color: '#A5B4FC',
    fontWeight: '500',
    letterSpacing: 0.2,
  },
});

export default SplashScreen;
