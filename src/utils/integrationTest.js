/**
 * Integration Test Utilities
 * Test the clean UI components and app integration
 */

import { Alert } from 'react-native';

class IntegrationTest {
  constructor() {
    this.testResults = [];
  }

  // Test WebRTC integration
  async testWebRTCIntegration() {
    try {
      console.log('🧪 Testing WebRTC integration...');

      // Test WebRTC service availability
      const webrtcService = require('../services/webrtcService').default;

      if (!webrtcService) {
        throw new Error('WebRTC service not available');
      }

      // Test initialization
      await webrtcService.initialize('test-consultation-id', true);

      this.testResults.push({
        test: 'WebRTC Integration',
        status: 'PASS',
        message: 'WebRTC service initialized successfully',
      });

      return true;
    } catch (error) {
      this.testResults.push({
        test: 'WebRTC Integration',
        status: 'FAIL',
        message: error.message,
      });
      return false;
    }
  }

  // Test Socket integration
  async testSocketIntegration() {
    try {
      console.log('🧪 Testing Socket integration...');

      const chatSocketService = require('../services/chatSocket').default;

      if (!chatSocketService) {
        throw new Error('Socket service not available');
      }

      // Test connection
      await chatSocketService.connect();
      const socket = chatSocketService.getSocket();

      if (!socket) {
        throw new Error('Socket connection failed');
      }

      this.testResults.push({
        test: 'Socket Integration',
        status: 'PASS',
        message: 'Socket service connected successfully',
      });

      return true;
    } catch (error) {
      this.testResults.push({
        test: 'Socket Integration',
        status: 'FAIL',
        message: error.message,
      });
      return false;
    }
  }

  // Test Redux integration
  testReduxIntegration() {
    try {
      console.log('🧪 Testing Redux integration...');

      const { store } = require('../store/store');

      if (!store) {
        throw new Error('Redux store not available');
      }

      const state = store.getState();

      if (!state.auth || !state.consultation || !state.chat) {
        throw new Error('Required Redux slices not found');
      }

      this.testResults.push({
        test: 'Redux Integration',
        status: 'PASS',
        message: 'Redux store and slices available',
      });

      return true;
    } catch (error) {
      this.testResults.push({
        test: 'Redux Integration',
        status: 'FAIL',
        message: error.message,
      });
      return false;
    }
  }

  // Test component imports
  testComponentImports() {
    try {
      console.log('🧪 Testing component imports...');

      // Test clean components
      const VideoCallOverlay =
        require('../components/call/VideoCallOverlay').default;
      const CallControls = require('../components/call/CallControls').default;
      const BillingInfo = require('../components/billing/BillingInfo').default;
      const MessageList = require('../components/chat/MessageList').default;
      const MessageInput = require('../components/chat/MessageInput').default;

      if (
        !VideoCallOverlay ||
        !CallControls ||
        !BillingInfo ||
        !MessageList ||
        !MessageInput
      ) {
        throw new Error('One or more clean components not available');
      }

      this.testResults.push({
        test: 'Component Imports',
        status: 'PASS',
        message: 'All clean components imported successfully',
      });

      return true;
    } catch (error) {
      this.testResults.push({
        test: 'Component Imports',
        status: 'FAIL',
        message: error.message,
      });
      return false;
    }
  }

  // Test constants and configuration
  testConstants() {
    try {
      console.log('🧪 Testing constants and configuration...');

      const {
        COLORS,
        SPACING,
        FONT_SIZES,
        BORDER_RADIUS,
        API_CONFIG,
      } = require('../config/constants');

      if (!COLORS || !SPACING || !FONT_SIZES || !BORDER_RADIUS || !API_CONFIG) {
        throw new Error('Required constants not available');
      }

      // Test essential colors
      if (!COLORS.primary || !COLORS.background || !COLORS.textPrimary) {
        throw new Error('Essential colors not defined');
      }

      // Test API configuration
      if (!API_CONFIG.BASE_URL || !API_CONFIG.SOCKET_URL) {
        throw new Error('API configuration incomplete');
      }

      this.testResults.push({
        test: 'Constants & Configuration',
        status: 'PASS',
        message: 'All constants and configuration available',
      });

      return true;
    } catch (error) {
      this.testResults.push({
        test: 'Constants & Configuration',
        status: 'FAIL',
        message: error.message,
      });
      return false;
    }
  }

  // Run all integration tests
  async runAllTests() {
    console.log('🧪 Starting integration tests...');

    this.testResults = [];

    // Run tests
    this.testConstants();
    this.testComponentImports();
    this.testReduxIntegration();
    await this.testSocketIntegration();
    await this.testWebRTCIntegration();

    // Generate report
    const report = this.generateReport();
    console.log('🧪 Integration test report:', report);

    return report;
  }

  // Generate test report
  generateReport() {
    const totalTests = this.testResults.length;
    const passedTests = this.testResults.filter(
      result => result.status === 'PASS',
    ).length;
    const failedTests = totalTests - passedTests;

    const report = {
      summary: {
        total: totalTests,
        passed: passedTests,
        failed: failedTests,
        success: failedTests === 0,
      },
      details: this.testResults,
      message:
        failedTests === 0
          ? '✅ All integration tests passed!'
          : `❌ ${failedTests} test(s) failed`,
    };

    return report;
  }

  // Show test results in alert
  showTestResults() {
    const report = this.generateReport();

    Alert.alert(
      'Integration Test Results',
      `${report.message}\n\nPassed: ${report.summary.passed}/${report.summary.total}`,
      [
        {
          text: 'Details',
          onPress: () => {
            const details = report.details
              .map(result => `${result.test}: ${result.status}`)
              .join('\n');
            Alert.alert('Test Details', details);
          },
        },
        { text: 'OK' },
      ],
    );
  }
}

// Export singleton instance
export default new IntegrationTest();
