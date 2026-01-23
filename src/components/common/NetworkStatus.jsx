import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { useTranslation } from 'react-i18next';
import networkService from '../../services/networkService';
import { COLORS, SPACING, FONT_SIZES } from '../../config/constants';

const NetworkStatus = ({ showWhenConnected = false }) => {
  const { t } = useTranslation();
  const [networkState, setNetworkState] = useState({
    isConnected: true,
    type: 'unknown',
    showStatus: false,
  });
  const [fadeAnim] = useState(new Animated.Value(0));

  useEffect(() => {
    // Get initial network state
    const initialState = networkService.getNetworkState();
    setNetworkState(prev => ({
      ...prev,
      isConnected: initialState.isConnected,
      type: initialState.type,
    }));

    // Listen for network changes
    const unsubscribe = networkService.addListener((event, data) => {
      console.log('🌐 NetworkStatus received event:', event, data);

      switch (event) {
        case 'disconnected':
          setNetworkState(prev => ({
            ...prev,
            isConnected: false,
            showStatus: true,
          }));
          showStatusBar();
          break;

        case 'connected':
        case 'reconnect':
          setNetworkState(prev => ({
            ...prev,
            isConnected: true,
            type: data.type,
            showStatus: showWhenConnected,
          }));

          if (showWhenConnected) {
            showStatusBar();
            // Auto hide after 3 seconds for connected state
            setTimeout(() => {
              hideStatusBar();
            }, 3000);
          } else {
            hideStatusBar();
          }
          break;

        case 'network_type_changed':
          setNetworkState(prev => ({
            ...prev,
            type: data.newType,
            showStatus: true,
          }));
          showStatusBar();

          // Auto hide after 2 seconds for network type change
          setTimeout(() => {
            hideStatusBar();
          }, 2000);
          break;
      }
    });

    return unsubscribe;
  }, [showWhenConnected]);

  const showStatusBar = () => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const hideStatusBar = () => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      setNetworkState(prev => ({
        ...prev,
        showStatus: false,
      }));
    });
  };

  const getStatusText = () => {
    if (!networkState.isConnected) {
      return t('common.noInternet');
    }

    const typeName = networkService.getNetworkTypeName(networkState.type);
    return t('common.connectedVia', { type: typeName });
  };

  const getStatusColor = () => {
    if (!networkState.isConnected) {
      return COLORS.error;
    }
    return COLORS.success;
  };

  if (
    !networkState.showStatus &&
    networkState.isConnected &&
    !showWhenConnected
  ) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.container,
        {
          backgroundColor: getStatusColor(),
          opacity: fadeAnim,
        },
      ]}
    >
      <Text style={styles.text}>{getStatusText()}</Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: SPACING.xs,
    paddingHorizontal: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default NetworkStatus;
