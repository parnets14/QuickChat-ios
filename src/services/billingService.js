import api from './api';

class BillingService {
  constructor() {
    this.billingActive = false;
    this.billingTimer = null;
    this.walletBalanceTimer = null;
    this.onBillingUpdate = null;
    this.onInsufficientFunds = null;
    this.onBillingTerminated = null;
  }

  // Check if user can afford consultation
  async checkAffordability(
    providerId,
    consultationType,
    estimatedDuration = 30,
  ) {
    try {
      console.log('💰 Checking affordability...', {
        providerId,
        consultationType,
        estimatedDuration,
      });

      const response = await api.post('/earnings/check-affordability', {
        providerId,
        consultationType,
        estimatedDuration,
      });

      console.log('💰 Affordability check result:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Error checking affordability:', error);
      throw error;
    }
  }

  // Start real-time billing consultation
  async startBillingConsultation(providerId, consultationType) {
    try {
      console.log('🚀 Starting billing consultation...', {
        providerId,
        consultationType,
      });

      // Check affordability first
      const affordabilityCheck = await this.checkAffordability(
        providerId,
        consultationType,
      );

      if (!affordabilityCheck.success || !affordabilityCheck.data.canAfford) {
        const error = new Error('Insufficient wallet balance');
        error.affordabilityData = affordabilityCheck.data;
        throw error;
      }

      // Start the billing consultation
      const response = await api.post('/real-time-billing/start', {
        providerId,
        consultationType,
      });

      console.log('✅ Billing consultation started:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Error starting billing consultation:', error);
      throw error;
    }
  }

  // Accept billing call (for providers)
  async acceptBillingCall(consultationId) {
    try {
      console.log('📞 Accepting billing call:', consultationId);

      const response = await api.post(
        `/real-time-billing/${consultationId}/accept`,
      );

      console.log('✅ Billing call accepted:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Error accepting billing call:', error);
      throw error;
    }
  }

  // End billing consultation
  async endBillingConsultation(consultationId) {
    try {
      console.log('🛑 Ending billing consultation:', consultationId);

      const response = await api.post(
        `/real-time-billing/${consultationId}/end`,
      );

      console.log('✅ Billing consultation ended:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Error ending billing consultation:', error);
      throw error;
    }
  }

  // Get consultation status
  async getConsultationStatus(consultationId) {
    try {
      const response = await api.get(
        `/real-time-billing/${consultationId}/status`,
      );
      return response.data;
    } catch (error) {
      console.error('❌ Error getting consultation status:', error);
      throw error;
    }
  }

  // Get wallet balance
  async getWalletBalance() {
    try {
      const response = await api.get('/payment/wallet');
      return response.data;
    } catch (error) {
      console.error('❌ Error getting wallet balance:', error);
      throw error;
    }
  }

  // Start billing timer (for clients)
  startBillingTimer(ratePerMinute, onUpdate) {
    if (this.billingTimer) {
      clearInterval(this.billingTimer);
    }

    this.billingActive = true;
    let minutesBilled = 0;
    let totalBilled = 0;

    console.log('⏰ Starting billing timer:', ratePerMinute, '/min');

    this.billingTimer = setInterval(() => {
      minutesBilled++;
      totalBilled = minutesBilled * ratePerMinute;

      console.log('💰 Billing update:', {
        minutesBilled,
        totalBilled,
        ratePerMinute,
      });

      if (onUpdate) {
        onUpdate({
          minutesBilled,
          totalBilled,
          ratePerMinute,
        });
      }

      this.onBillingUpdate?.({
        minutesBilled,
        totalBilled,
        ratePerMinute,
      });
    }, 60000); // Every minute
  }

  // Stop billing timer
  stopBillingTimer() {
    if (this.billingTimer) {
      clearInterval(this.billingTimer);
      this.billingTimer = null;
    }
    this.billingActive = false;
    console.log('⏰ Billing timer stopped');
  }

  // Start wallet balance monitoring
  startWalletBalanceMonitoring(onUpdate) {
    if (this.walletBalanceTimer) {
      clearInterval(this.walletBalanceTimer);
    }

    console.log('👁️ Starting wallet balance monitoring...');

    this.walletBalanceTimer = setInterval(async () => {
      try {
        const balanceResponse = await this.getWalletBalance();
        if (balanceResponse.success) {
          const balance = balanceResponse.data.balance;

          if (onUpdate) {
            onUpdate(balance);
          }

          // Check if balance is getting low
          if (balance < 50) {
            // Less than ₹50
            this.onInsufficientFunds?.(balance);
          }
        }
      } catch (error) {
        console.error('❌ Error monitoring wallet balance:', error);
      }
    }, 30000); // Every 30 seconds
  }

  // Stop wallet balance monitoring
  stopWalletBalanceMonitoring() {
    if (this.walletBalanceTimer) {
      clearInterval(this.walletBalanceTimer);
      this.walletBalanceTimer = null;
    }
    console.log('👁️ Wallet balance monitoring stopped');
  }

  // Handle billing socket events
  setupSocketListeners(socket) {
    if (!socket) return;

    socket.on('billing:started', data => {
      console.log('💰 Billing started event received:', data);
      this.billingActive = true;
      this.onBillingUpdate?.(data);
    });

    socket.on('billing:update', data => {
      console.log('💰 Billing update received:', data);
      this.onBillingUpdate?.(data);
    });

    socket.on('billing:terminated', data => {
      console.log('🛑 Billing terminated event received:', data);
      this.stopBillingTimer();
      this.stopWalletBalanceMonitoring();
      this.onBillingTerminated?.(data);
    });

    socket.on('consultation:auto-terminated', data => {
      console.log('🛑 Consultation auto-terminated:', data);
      this.stopBillingTimer();
      this.stopWalletBalanceMonitoring();
      this.onBillingTerminated?.(data);
    });
  }

  // Cleanup
  cleanup() {
    this.stopBillingTimer();
    this.stopWalletBalanceMonitoring();
    this.billingActive = false;
    console.log('🧹 Billing service cleanup completed');
  }

  // Get billing status
  getBillingStatus() {
    return {
      billingActive: this.billingActive,
      hasBillingTimer: !!this.billingTimer,
      hasWalletMonitoring: !!this.walletBalanceTimer,
    };
  }
}

// Create singleton instance
const billingService = new BillingService();

export default billingService;
