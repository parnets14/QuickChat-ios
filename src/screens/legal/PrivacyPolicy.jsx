import React from 'react';
import {View, StyleSheet, ActivityIndicator, TouchableOpacity} from 'react-native';
import {WebView} from 'react-native-webview';
import {SafeAreaView} from 'react-native-safe-area-context';
import VectorIcon from '../../components/common/VectorIcon';

const PrivacyPolicy = ({navigation}) => {
  const PRIVACY_URL = 'https://quickchatindia.com/legal/privacy-policy';

  const injectedCSS = `
    header, .header, nav, .navbar {
      display: none !important;
    }
    body {
      padding-top: 0 !important;
      margin-top: 0 !important;
    }
  `;

  const injectedJavaScript = `
    (function() {
      const style = document.createElement('style');
      style.textContent = \`${injectedCSS}\`;
      document.head.appendChild(style);
    })();
    true;
  `;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <VectorIcon name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
      <WebView
        source={{uri: PRIVACY_URL}}
        style={styles.webview}
        injectedJavaScript={injectedJavaScript}
        startInLoadingState={true}
        renderLoading={() => (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#00A896" />
          </View>
        )}
        onError={syntheticEvent => {
          const {nativeEvent} = syntheticEvent;
          console.warn('WebView error: ', nativeEvent);
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#00A896',
  },
  header: {
    backgroundColor: '#00A896',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  webview: {
    flex: 1,
  },
  loadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
});

export default PrivacyPolicy;
