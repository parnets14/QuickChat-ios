import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import { COLORS, SPACING, FONT_SIZES, FONT_WEIGHTS } from '../../config/constants';
import VectorIcon from '../../components/common/VectorIcon';
import MessageBubble from '../../components/chat/MessageBubble';
import ChatInput from '../../components/chat/ChatInput';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { getChatHistory, sendMessage } from '../../store/actions/chatActions';
import { 
  selectCurrentChat, 
  selectChatMessages, 
  selectChatLoading,
  setCurrentChat,
  addMessage,
  updateMessage,
  setOtherUserTyping
} from '../../store/slices/chatSlice';
import { selectUser } from '../../store/slices/authSlice';
import chatSocketService from '../../services/chatSocket';

const ChatRoomScreen = () => {
  const route = useRoute();
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const flatListRef = useRef(null);
  
  const { conversationId, providerId, name, isOnline, consultationId } = route.params;
  
  // Redux selectors
  const currentChat = useSelector(selectCurrentChat);
  const messages = useSelector(selectChatMessages);
  const loading = useSelector(selectChatLoading);
  const user = useSelector(selectUser);

  useEffect(() => {
    // Set current chat and load history
    const chatId = consultationId || conversationId;
    dispatch(setCurrentChat({ providerId, chatId }));
    dispatch(getChatHistory({ providerId, consultationId: chatId }));

    // Initialize socket connection
    initializeSocket();

    return () => {
      // Cleanup socket when leaving chat
      if (currentChat.chatId) {
        chatSocketService.leaveChat(currentChat.chatId);
      }
    };
  }, [providerId, conversationId, consultationId, dispatch]);

  const initializeSocket = async () => {
    try {
      console.log('🔌 Attempting to connect to chat socket...');
      await chatSocketService.connect();
      
      // Join consultation room instead of chat room
      const chatId = consultationId || conversationId || currentChat.chatId;
      if (chatId) {
        console.log('🏠 Joining consultation room:', chatId);
        chatSocketService.joinConsultation(chatId, providerId, user?.id || user?._id);

        // Listen for consultation messages
        chatSocketService.on('consultation:message', handleIncomingMessage);
        chatSocketService.on('consultation:messageStatus', handleMessageStatus);
      }

      console.log('✅ Chat socket initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize socket:', error);
      console.log('📝 Chat will work in offline mode (messages will be stored locally)');
      // Chat will still work without socket, just no real-time features
    }
  };

  const handleIncomingMessage = (messageData) => {
    console.log('📨 Received message:', messageData);
    
    const senderId = messageData.sender?._id || messageData.sender;
    const currentUserId = user?.id || user?._id;
    
    // Only add message if it's not from the current user
    if (senderId !== currentUserId) {
      const message = {
        _id: messageData._id,
        message: messageData.message,
        sender: {
          _id: senderId,
          name: messageData.senderName || name
        },
        timestamp: messageData.timestamp,
        status: 'delivered'
      };
      
      dispatch(addMessage(message));
    }
  };

  const handleMessageStatus = ({ messageId, status }) => {
    dispatch(updateMessage({ messageId, updates: { status } }));
  };

  const handleSendMessage = (messageText) => {
    const chatId = consultationId || conversationId || currentChat.chatId;
    
    if (!chatId) {
      Alert.alert(
        'No Active Consultation',
        'To send messages, you need to start a consultation with this provider first.',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Start Consultation', 
            onPress: () => {
              // Navigate back and start consultation
              navigation.goBack();
              // You could navigate to provider profile or consultation booking here
            }
          }
        ]
      );
      return;
    }

    const tempMessage = {
      _id: `temp_${Date.now()}_${Math.random()}`,
      message: messageText,
      sender: {
        _id: user?.id || user?._id,
        name: user?.fullName || user?.name || 'You'
      },
      timestamp: new Date().toISOString(),
      status: 'sending'
    };
    
    // Add message to local state immediately
    dispatch(addMessage(tempMessage));
    
    // Send via socket for real-time updates (consultation message)
    chatSocketService.sendConsultationMessage({
      consultationId: chatId,
      message: messageText,
      type: 'text'
    });
    
    // Send to backend for persistence
    dispatch(sendMessage({
      providerId,
      message: messageText,
      consultationId: chatId
    }));
    
    // Auto-scroll to bottom
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const handleAttachFile = () => {
    Alert.alert(
      'Attach File',
      'Choose an option',
      [
        { text: 'Camera', onPress: () => console.log('Camera selected') },
        { text: 'Gallery', onPress: () => console.log('Gallery selected') },
        { text: 'Document', onPress: () => console.log('Document selected') },
        { text: 'Cancel', style: 'cancel' }
      ]
    );
  };

  const renderMessage = ({ item, index }) => {
    const senderId = item.sender?._id || item.sender?.id || item.sender;
    const currentUserId = user?.id || user?._id;
    const isUser = senderId?.toString() === currentUserId?.toString();
    
    const showTime = index === 0 || 
      (messages[index - 1] && 
       new Date(item.timestamp).getTime() - new Date(messages[index - 1].timestamp).getTime() > 300000); // 5 minutes

    return (
      <MessageBubble
        message={{
          ...item,
          text: item.message || item.text // Handle both message formats
        }}
        isUser={isUser}
        showTime={showTime}
      />
    );
  };

  const handleCallPress = (type) => {
    Alert.alert(
      `Start ${type} Call`,
      `Would you like to start a ${type} call with ${name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Start Call', 
          onPress: () => {
            // Navigate to consultation room or handle call logic
            console.log(`Starting ${type} call with ${name}`);
          }
        }
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <VectorIcon name="arrow-left" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        
        <View style={styles.headerInfo}>
          <View style={[styles.headerAvatar, { backgroundColor: getAvatarColor(name) }]}>
            <Text style={styles.headerAvatarText}>{name.charAt(0)}</Text>
          </View>
          
          <View style={styles.headerText}>
            <Text style={styles.headerName}>{name}</Text>
            <Text style={styles.headerStatus}>
              {isOnline ? 'Online' : 'Last seen recently'}
            </Text>
          </View>
        </View>
        
        <View style={styles.headerActions}>
          <TouchableOpacity 
            style={styles.headerButton}
            onPress={() => handleCallPress('audio')}
          >
            <VectorIcon name="phone" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.headerButton}
            onPress={() => handleCallPress('video')}
          >
            <VectorIcon name="video" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerButton}>
            <VectorIcon name="more-vertical" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Messages */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <LoadingSpinner text="Loading messages..." />
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(item) => item._id || item.id}
          style={styles.messagesList}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        />
      )}

      {/* Input Area */}
      <ChatInput 
        onSendMessage={handleSendMessage}
        onAttachFile={handleAttachFile}
      />
    </SafeAreaView>
  );
};

const getAvatarColor = (name) => {
  const colors = [COLORS.primary, COLORS.secondary, COLORS.accent, '#8B5CF6', '#EC4899'];
  const index = name.charCodeAt(0) % colors.length;
  return colors[index];
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E5DDD5', // WhatsApp-like background
  },
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    padding: SPACING.xs,
    marginRight: SPACING.sm,
  },
  headerInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.sm,
  },
  headerAvatarText: {
    fontSize: FONT_SIZES.md,
    fontWeight: FONT_WEIGHTS.bold,
    color: '#FFFFFF',
  },
  headerText: {
    flex: 1,
  },
  headerName: {
    fontSize: FONT_SIZES.md,
    fontWeight: FONT_WEIGHTS.semibold,
    color: '#FFFFFF',
  },
  headerStatus: {
    fontSize: FONT_SIZES.xs,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerButton: {
    padding: SPACING.sm,
    marginLeft: SPACING.xs,
  },
  messagesList: {
    flex: 1,
  },
  messagesContent: {
    paddingVertical: SPACING.md,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default ChatRoomScreen;