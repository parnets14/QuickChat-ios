import React from 'react';
import {View, StyleSheet, ActivityIndicator} from 'react-native';
import {WebView} from 'react-native-webview';

const PrivacyPolicy = () => {
  const PRIVACY_URL = 'https://quickchatindia.com/legal/privacy-policy';

  // CSS to hide the header (logo and language selector)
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
    <View style={styles.container}>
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
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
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
