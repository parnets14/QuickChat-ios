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

const { width, height } = Dimensions.get('window');
const statusBarHeight = Platform.OS === 'android' ? StatusBar.currentHeight : 0;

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
      // Phase 1: Logo entrance (0-1.5s) - No rotation, just elegant scale and fade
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

    // Loading text changes
    const textTimer1 = setTimeout(() => setLoadingText('Loading resources...'), 1500);
    const textTimer2 = setTimeout(() => setLoadingText('Preparing experience...'), 3000);
    const textTimer3 = setTimeout(() => setLoadingText('Almost ready...'), 4000);

    // Complete splash screen after 5 seconds
    const timer = setTimeout(() => {
      console.log('🚀 Professional Splash: Completing...');
      pulseAnimation.stop();
      if (onComplete) {
        onComplete();
      }
    }, 5000);

    return () => {
      console.log('🧹 Professional Splash: Cleaning up');
      clearTimeout(timer);
      clearTimeout(textTimer1);
      clearTimeout(textTimer2);
      clearTimeout(textTimer3);
      pulseAnimation.stop();
    };
  }, [onComplete]);

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.container}>
      <StatusBar 
        barStyle="light-content" 
        backgroundColor={COLORS.primary} 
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
    width: 300,
    height: 300,
    top: -150,
    right: -150,
  },
  circle2: {
    width: 200,
    height: 200,
    bottom: 50,
    left: -100,
  },
  circle3: {
    width: 120,
    height: 120,
    top: height * 0.25,
    right: 30,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
    position: 'relative',
    zIndex: 1,
  },
  logoSection: {
    alignItems: 'center',
    marginBottom: SPACING.xl * 2,
  },
  logoContainer: {
    width: 300,
    height: 300,
    borderRadius: 90,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 15 },
    shadowOpacity: 0.3,
    shadowRadius: 25,
    elevation: 20,
    padding: 10,
  },
  logo: {
    width: 300,
    height: 280,
    borderRadius: 80,
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  logoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 80,
    borderWidth: 4,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  textSection: {
    alignItems: 'center',
    marginBottom: SPACING.xl * 2,
  },
  appName: {
    fontSize: 42,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: SPACING.xs,
    letterSpacing: 2,
    textShadowColor: 'rgba(0, 0, 0, 0.4)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 6,
  },
  tagline: {
    fontSize: FONT_SIZES.xl,
    color: '#E0E7FF',
    fontWeight: '700',
    marginBottom: SPACING.lg,
    letterSpacing: 1,
    textShadowColor: 'rgba(0, 0, 0, 0.2)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  divider: {
    width: 80,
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
    fontSize: FONT_SIZES.md,
    color: '#C7D2FE',
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: 0.5,
    lineHeight: 22,
    marginBottom: SPACING.sm,
  },
  motivationText: {
    fontSize: FONT_SIZES.sm,
    color: '#E0E7FF',
    fontWeight: '500',
    textAlign: 'center',
    letterSpacing: 0.3,
    lineHeight: 18,
    opacity: 0.9,
  },
  loadingSection: {
    alignItems: 'center',
    marginBottom: SPACING.xl * 3,
    width: '100%',
  },
  loadingText: {
    fontSize: FONT_SIZES.lg,
    color: '#E0E7FF',
    fontWeight: '600',
    marginBottom: SPACING.xl,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  progressContainer: {
    width: width * 0.7,
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 3,
    marginBottom: SPACING.xl,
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
    position: 'absolute',
    bottom: SPACING.xl * 2,
    alignItems: 'center',
  },
  versionText: {
    fontSize: FONT_SIZES.sm,
    color: '#C7D2FE',
    fontWeight: '600',
    marginBottom: SPACING.xs,
    letterSpacing: 0.3,
  },
  copyrightText: {
    fontSize: FONT_SIZES.sm,
    color: '#A5B4FC',
    fontWeight: '500',
    letterSpacing: 0.2,
  },
});

export default SplashScreen;