import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  FlatList,
  TextInput,
  TouchableOpacity,
  Alert,
  Modal,
  ActivityIndicator,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import Icon from '../../components/common/Icon';
import io from '../../services/socketMock';
import { 
  COLORS, 
  SPACING, 
  FONT_SIZES, 
  SOCKET_EVENTS, 
  CONSULTATION_STATUS,
  API_CONFIG 
} from '../../config/constants';
import {
  setCurrentConsultation,
  addMessage,
  setBillingInfo,
  updateBillingInfo,
  setCallState,
  clearCurrentConsultation,
} from '../../store/slices/consultationSlice';
import {
  getConsultation,
  startConsultation,
  endConsultation,
} from '../../store/actions/consultationActions';
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const ConsultationRoomScreen = ({ route, navigation }) => {
  const { consultationId } = route.params;
  const dispatch = useDispatch();
  
  // Redux state
  const { user, tokens } = useSelector(state => state.auth);
  const { 
    currentConsultation, 
    messages, 
    billingInfo, 
    callState, 
    loading 
  } = useSelector(state => state.consultation);
  
  // Local state
  const [messageText, setMessageText] = useState('');
  const [socket, setSocket] = useState(null);
  const [isTyping, setIsTyping] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [currentCost, setCurrentCost] = useState(0);
  const [showEndModal, setShowEndModal] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  
  // Refs
  const flatListRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const billingIntervalRef = useRef(null);
  
  // Initialize consultation and socket connection
  useEffect(() => {
    initializeConsultation();
    setupSocketConnection();
    
    return () => {
      if (socket) {
        socket.disconnect();
      }
      if (billingIntervalRef.current) {
        clearInterval(billingIntervalRef.current);
      }
    };
  }, [consultationId]);
  
  // Setup billing timer
  useEffect(() => {
    if (billingInfo?.billingStarted && currentConsultation?.status === 'ongoing') {
      billingIntervalRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - new Date(billingInfo.startTime).getTime()) / 1000);
        setTimeElapsed(elapsed);
        
        const minutes = Math.ceil(elapsed / 60);
        const cost = minutes * billingInfo.ratePerMinute;
        setCurrentCost(cost);
        
        // Check if balance is running low
        if (billingInfo.remainingBalance - cost < billingInfo.ratePerMinute) {
          Alert.alert(
            'Low Balance',
            'Your wallet balance is running low. The consultation will end soon.',
            [{ text: 'OK' }]
          );
        }
      }, 1000);
    }
    
    return () => {
      if (billingIntervalRef.current) {
        clearInterval(billingIntervalRef.current);
      }
    };
  }, [billingInfo, currentConsultation?.status]);
  
  const initializeConsultation = async () => {
    try {
      await dispatch(getConsultation(consultationId)).unwrap();
    } catch (error) {
      Alert.alert('Error', 'Failed to load consultation details');
      navigation.goBack();
    }
  };
  
  const setupSocketConnection = () => {
    const socketInstance = io(API_CONFIG.SOCKET_URL, {
      auth: { token: tokens?.accessToken }
    });
    
    socketInstance.on('connect', () => {
      console.log('Connected to socket');
      socketInstance.emit(SOCKET_EVENTS.CONSULTATION_JOIN, { consultationId });
    });
    
    // Message events
    socketInstance.on(SOCKET_EVENTS.CONSULTATION_MESSAGE, (message) => {
      dispatch(addMessage(message));
      scrollToBottom();
    });
    
    // Consultation events
    socketInstance.on(SOCKET_EVENTS.CONSULTATION_STARTED, (data) => {
      dispatch(setCurrentConsultation(data.consultation));
      dispatch(setBillingInfo(data.billingInfo));
      dispatch(setCallState('connected'));
    });
    
    socketInstance.on(SOCKET_EVENTS.CONSULTATION_ENDED, (data) => {
      dispatch(setCurrentConsultation(data.consultation));
      dispatch(setCallState('ended'));
      setShowEndModal(true);
    });
    
    // Billing events
    socketInstance.on(SOCKET_EVENTS.BILLING_UPDATE, (data) => {
      dispatch(updateBillingInfo(data));
    });
    
    socketInstance.on(SOCKET_EVENTS.BILLING_TERMINATED, (data) => {
      Alert.alert(
        'Consultation Ended',
        data.reason || 'Insufficient balance',
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    });
    
    // Typing events
    socketInstance.on(SOCKET_EVENTS.TYPING_START, () => {
      setPartnerTyping(true);
    });
    
    socketInstance.on(SOCKET_EVENTS.TYPING_STOP, () => {
      setPartnerTyping(false);
    });
    
    setSocket(socketInstance);
  };
  
  const sendMessage = () => {
    if (!messageText.trim() || !socket) return;
    
    const message = {
      consultationId,
      text: messageText.trim(),
      sender: user._id,
      timestamp: new Date().toISOString(),
    };
    
    socket.emit(SOCKET_EVENTS.CONSULTATION_MESSAGE, message);
    setMessageText('');
    stopTyping();
  };
  
  const startTyping = () => {
    if (!isTyping && socket) {
      setIsTyping(true);
      socket.emit(SOCKET_EVENTS.TYPING_START, { consultationId });
    }
    
    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    
    // Set new timeout
    typingTimeoutRef.current = setTimeout(stopTyping, 3000);
  };
  
  const stopTyping = () => {
    if (isTyping && socket) {
      setIsTyping(false);
      socket.emit(SOCKET_EVENTS.TYPING_STOP, { consultationId });
    }
    
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
  };
  
  const handleStartConsultation = async () => {
    try {
      await dispatch(startConsultation(consultationId)).unwrap();
    } catch (error) {
      Alert.alert('Error', error || 'Failed to start consultation');
    }
  };
  
  const handleEndConsultation = async () => {
    try {
      await dispatch(endConsultation(consultationId)).unwrap();
      setShowEndModal(true);
    } catch (error) {
      Alert.alert('Error', error || 'Failed to end consultation');
    }
  };
  
  const handleUpgradeToVideo = () => {
    if (socket) {
      socket.emit('consultation:upgrade-to-video', { consultationId });
      dispatch(setCallState('video'));
    }
  };
  
  const toggleMute = () => {
    setIsMuted(!isMuted);
    // WebRTC mute logic would go here
  };
  
  const toggleVideo = () => {
    setIsVideoOff(!isVideoOff);
    // WebRTC video toggle logic would go here
  };
  
  const scrollToBottom = () => {
    if (flatListRef.current && messages.length > 0) {
      flatListRef.current.scrollToEnd({ animated: true });
    }
  };
  
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };
  
  const renderMessage = ({ item }) => {
    const isMyMessage = item.sender === user._id;
    
    return (
      <View style={[
        styles.messageContainer,
        isMyMessage ? styles.myMessage : styles.theirMessage
      ]}>
        <View style={[
          styles.messageBubble,
          isMyMessage ? styles.myMessageBubble : styles.theirMessageBubble
        ]}>
          <Text style={[
            styles.messageText,
            isMyMessage ? styles.myMessageText : styles.theirMessageText
          ]}>
            {item.text}
          </Text>
          <Text style={[
            styles.messageTime,
            isMyMessage ? styles.myMessageTime : styles.theirMessageTime
          ]}>
            {new Date(item.timestamp).toLocaleTimeString([], { 
              hour: '2-digit', 
              minute: '2-digit' 
            })}
          </Text>
        </View>
      </View>
    );
  };
  
  const renderHeader = () => {
    if (!currentConsultation) return null;
    
    const partner = currentConsultation.client._id === user._id 
      ? currentConsultation.provider 
      : currentConsultation.client;
    
    return (
      <View style={styles.header}>
        <View style={styles.partnerInfo}>
          <View style={styles.partnerAvatar}>
            <Text style={styles.partnerInitial}>
              {partner.fullName?.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={styles.partnerDetails}>
            <Text style={styles.partnerName}>{partner.fullName}</Text>
            <Text style={styles.consultationStatus}>
              {currentConsultation.status === 'ongoing' ? 'Active' : 'Waiting...'}
            </Text>
          </View>
        </View>
        
        {billingInfo?.billingStarted && (
          <View style={styles.billingInfo}>
            <View style={styles.timerContainer}>
              <Icon name="access-time" size={16} color={COLORS.success} />
              <Text style={styles.timer}>{formatTime(timeElapsed)}</Text>
            </View>
            <Text style={styles.cost}>₹{currentCost}</Text>
          </View>
        )}
      </View>
    );
  };
  
  const renderCallControls = () => {
    if (callState === 'idle' || currentConsultation?.status !== 'ongoing') return null;
    
    return (
      <View style={styles.callControls}>
        <TouchableOpacity 
          style={[styles.controlButton, isMuted && styles.activeControlButton]}
          onPress={toggleMute}
        >
          <Icon 
            name={isMuted ? "mic-off" : "mic"} 
            size={24} 
            color={isMuted ? COLORS.error : COLORS.surface} 
          />
        </TouchableOpacity>
        
        {callState === 'video' && (
          <TouchableOpacity 
            style={[styles.controlButton, isVideoOff && styles.activeControlButton]}
            onPress={toggleVideo}
          >
            <Icon 
              name={isVideoOff ? "videocam-off" : "videocam"} 
              size={24} 
              color={isVideoOff ? COLORS.error : COLORS.surface} 
            />
          </TouchableOpacity>
        )}
        
        {callState === 'connected' && (
          <TouchableOpacity 
            style={styles.controlButton}
            onPress={handleUpgradeToVideo}
          >
            <Icon name="videocam" size={24} color={COLORS.surface} />
          </TouchableOpacity>
        )}
        
        <TouchableOpacity 
          style={[styles.controlButton, styles.endCallButton]}
          onPress={() => setShowEndModal(true)}
        >
          <Icon name="call-end" size={24} color={COLORS.surface} />
        </TouchableOpacity>
      </View>
    );
  };
  
  const renderMessageInput = () => {
    const canSendMessage = currentConsultation?.status === 'ongoing' || 
                          currentConsultation?.status === 'pending';
    
    return (
      <View style={styles.messageInputContainer}>
        {partnerTyping && (
          <View style={styles.typingIndicator}>
            <Text style={styles.typingText}>Typing...</Text>
          </View>
        )}
        
        <View style={styles.inputRow}>
          <TextInput
            style={[styles.messageInput, !canSendMessage && styles.disabledInput]}
            placeholder={canSendMessage ? "Type a message..." : "Consultation ended"}
            value={messageText}
            onChangeText={(text) => {
              setMessageText(text);
              if (text.length > 0) {
                startTyping();
              } else {
                stopTyping();
              }
            }}
            multiline
            maxLength={500}
            editable={canSendMessage}
          />
          
          <TouchableOpacity
            style={[
              styles.sendButton,
              (!messageText.trim() || !canSendMessage) && styles.disabledSendButton
            ]}
            onPress={sendMessage}
            disabled={!messageText.trim() || !canSendMessage}
          >
            <Icon name="send" size={24} color={COLORS.surface} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };
  
  const renderEndModal = () => (
    <Modal
      visible={showEndModal}
      transparent
      animationType="fade"
      onRequestClose={() => setShowEndModal(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <Icon name="check-circle" size={64} color={COLORS.success} />
          <Text style={styles.modalTitle}>Consultation Ended</Text>
          <Text style={styles.modalMessage}>
            Thank you for using QuickChat. Your consultation has been completed.
          </Text>
          
          {billingInfo && (
            <View style={styles.summaryContainer}>
              <Text style={styles.summaryTitle}>Session Summary</Text>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Duration:</Text>
                <Text style={styles.summaryValue}>{formatTime(timeElapsed)}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Total Cost:</Text>
                <Text style={styles.summaryValue}>₹{currentCost}</Text>
              </View>
            </View>
          )}
          
          <View style={styles.modalButtons}>
            <Button
              title="Rate Experience"
              onPress={() => {
                setShowEndModal(false);
                navigation.navigate('RatingScreen', { 
                  consultationId: currentConsultation._id 
                });
              }}
              style={styles.rateButton}
            />
            
            <Button
              title="Close"
              onPress={() => {
                setShowEndModal(false);
                dispatch(clearCurrentConsultation());
                navigation.goBack();
              }}
              variant="outline"
              style={styles.closeButton}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
  
  if (loading || !currentConsultation) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={COLORS.surface} />
        <LoadingSpinner />
      </SafeAreaView>
    );
  }
  
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.surface} />
      
      {renderHeader()}
      
      <KeyboardAvoidingView 
        style={styles.content}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Messages List */}
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(item, index) => item._id || index.toString()}
          style={styles.messagesList}
          contentContainerStyle={styles.messagesContent}
          onContentSizeChange={scrollToBottom}
          showsVerticalScrollIndicator={false}
        />
        
        {/* Call Controls */}
        {renderCallControls()}
        
        {/* Message Input */}
        {renderMessageInput()}
      </KeyboardAvoidingView>
      
      {/* Start Consultation Button */}
      {currentConsultation.status === 'pending' && (
        <View style={styles.startButtonContainer}>
          <Button
            title="Start Consultation"
            onPress={handleStartConsultation}
            style={styles.startButton}
          />
        </View>
      )}
      
      {/* End Consultation Modal */}
      {renderEndModal()}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  partnerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  partnerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.sm,
  },
  partnerInitial: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
  },
  partnerDetails: {
    flex: 1,
  },
  partnerName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  consultationStatus: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  billingInfo: {
    alignItems: 'flex-end',
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  timer: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.success,
    marginLeft: 4,
    fontWeight: '600',
  },
  cost: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
  },
  messagesList: {
    flex: 1,
    paddingHorizontal: SPACING.md,
  },
  messagesContent: {
    paddingVertical: SPACING.sm,
  },
  messageContainer: {
    marginVertical: 4,
  },
  myMessage: {
    alignItems: 'flex-end',
  },
  theirMessage: {
    alignItems: 'flex-start',
  },
  messageBubble: {
    maxWidth: screenWidth * 0.75,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: 18,
  },
  myMessageBubble: {
    backgroundColor: COLORS.primary,
    borderBottomRightRadius: 4,
  },
  theirMessageBubble: {
    backgroundColor: '#F3F4F6',
    borderBottomLeftRadius: 4,
  },
  messageText: {
    fontSize: FONT_SIZES.md,
    lineHeight: 20,
  },
  myMessageText: {
    color: COLORS.surface,
  },
  theirMessageText: {
    color: COLORS.textPrimary,
  },
  messageTime: {
    fontSize: FONT_SIZES.xs,
    marginTop: 4,
  },
  myMessageTime: {
    color: 'rgba(255, 255, 255, 0.7)',
  },
  theirMessageTime: {
    color: COLORS.textSecondary,
  },
  callControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    marginHorizontal: SPACING.md,
    borderRadius: 25,
    marginBottom: SPACING.sm,
  },
  controlButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: SPACING.sm,
  },
  activeControlButton: {
    backgroundColor: COLORS.error,
  },
  endCallButton: {
    backgroundColor: COLORS.error,
  },
  messageInputContainer: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  typingIndicator: {
    paddingVertical: SPACING.xs,
  },
  typingText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  messageInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 20,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    fontSize: FONT_SIZES.md,
    maxHeight: 100,
    marginRight: SPACING.sm,
  },
  disabledInput: {
    backgroundColor: '#F9FAFB',
    color: COLORS.textSecondary,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledSendButton: {
    backgroundColor: COLORS.textSecondary,
  },
  startButtonContainer: {
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  startButton: {
    backgroundColor: COLORS.success,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: SPACING.xl,
    alignItems: 'center',
    marginHorizontal: SPACING.lg,
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },
  modalMessage: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },
  summaryContainer: {
    width: '100%',
    backgroundColor: COLORS.background,
    borderRadius: 8,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
  },
  summaryTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.xs,
  },
  summaryLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  summaryValue: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  modalButtons: {
    flexDirection: 'row',
    width: '100%',
  },
  rateButton: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  closeButton: {
    flex: 1,
    marginLeft: SPACING.sm,
  },
});

export default ConsultationRoomScreen;