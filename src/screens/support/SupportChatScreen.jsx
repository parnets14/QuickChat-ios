import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator, StatusBar,
  Animated, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { selectUser, selectGuest, selectIsGuest } from '../../store/slices/authSlice';
import { apiService } from '../../services/api';
import VectorIcon from '../../components/common/VectorIcon';

const { width } = Dimensions.get('window');

// ─── Quick suggestion chips ───────────────────────────────────────────────────
const SUGGESTIONS = [
  { label: '💬 Start consultation', text: 'How to start a consultation?' },
  { label: '💰 Add wallet money', text: 'How to add money to wallet?' },
  { label: '💸 Withdrawal / payout', text: 'How to withdraw earnings?' },
  { label: '📞 Call not connecting', text: 'My call is not connecting' },
  { label: '🔄 Refund request', text: 'I need a refund' },
  { label: '🚫 Report a user', text: 'How to report a user?' },
  { label: '🌟 Become a provider', text: 'How to become a provider?' },
  { label: '🔑 OTP not received', text: 'I did not receive OTP' },
  { label: '❌ Payment failed', text: 'My payment failed' },
  { label: '🐛 App crashing', text: 'The app is crashing' },
  { label: '🔇 No audio', text: "I can't hear audio in calls" },
  { label: '📋 KYC verification', text: 'How to complete KYC?' },
  { label: '🎁 Free trial', text: 'Tell me about free trial' },
  { label: '📊 Billing info', text: 'How does billing work?' },
  { label: '🗑️ Delete account', text: 'How to delete my account?' },
];

// ─── Normalize message from API (handle timestamp vs createdAt) ──────────────
const normalizeMsg = (msg) => {
  if (!msg) return msg;
  // MongoDB returns createdAt as ISO string or Date object
  const raw = msg.timestamp || msg.createdAt || msg.updatedAt;
  let ts;
  if (raw) {
    const d = new Date(raw);
    ts = isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  } else {
    ts = new Date().toISOString();
  }
  return {
    ...msg,
    _id: msg._id?.toString() || `msg_${Date.now()}_${Math.random()}`,
    timestamp: ts,
  };
};

// ─── Keyword map for typing suggestions ──────────────────────────────────────
const SUGGESTION_KEYWORDS = {
  'consultation': 0, 'call': 0, 'start': 0, 'book': 0,
  'wallet': 1, 'money': 1, 'recharge': 1, 'balance': 1, 'add': 1,
  'withdraw': 2, 'payout': 2, 'earn': 2, 'bank': 2,
  'connect': 3, 'connecting': 3, 'failed': 3,
  'refund': 4, 'back': 4, 'deduct': 4,
  'report': 5, 'block': 5, 'harass': 5,
  'provider': 6, 'expert': 6, 'become': 6,
  'otp': 7, 'received': 7, 'sms': 7,
  'payment': 8, 'pay': 8, 'transaction': 8,
  'crash': 9, 'crashing': 9, 'close': 9,
  'audio': 10, 'hear': 10, 'sound': 10, 'mic': 10,
  'kyc': 11, 'verify': 11, 'document': 11, 'aadhaar': 11,
  'free': 12, 'trial': 12, 'first': 12,
  'billing': 13, 'charge': 13, 'per minute': 13,
  'delete': 14, 'deactivate': 14, 'account': 14,
};

const getFilteredSuggestions = (text) => {
  if (!text.trim()) return SUGGESTIONS;
  const lower = text.toLowerCase();
  const matched = new Set();
  Object.entries(SUGGESTION_KEYWORDS).forEach(([kw, idx]) => {
    if (lower.includes(kw)) matched.add(idx);
  });
  if (matched.size === 0) {
    // fuzzy: check if any suggestion label/text contains the input
    return SUGGESTIONS.filter(s =>
      s.text.toLowerCase().includes(lower) || s.label.toLowerCase().includes(lower)
    );
  }
  return [...matched].map(i => SUGGESTIONS[i]).filter(Boolean);
};
const WelcomeCard = ({ onChipPress }) => (
  <View style={styles.welcomeCard}>
    {/* Robot avatar */}
    <View style={styles.welcomeRobotWrap}>
      <View style={styles.welcomeRobot}>
        <View style={styles.wrAntenna} />
        <View style={styles.wrAntennaBase} />
        <View style={styles.wrHead}>
          <View style={styles.wrEyeRow}>
            <View style={styles.wrEye}><View style={styles.wrPupil} /></View>
            <View style={styles.wrEye}><View style={styles.wrPupil} /></View>
          </View>
          <View style={styles.wrMouth} />
        </View>
        <View style={styles.wrNeck} />
        <View style={styles.wrTorso}>
          <View style={styles.wrChestRow}>
            <View style={[styles.wrDot, { backgroundColor: '#4CAF50' }]} />
            <View style={[styles.wrDot, { backgroundColor: '#FFC107' }]} />
            <View style={[styles.wrDot, { backgroundColor: '#F44336' }]} />
          </View>
        </View>
      </View>
    </View>

    <Text style={styles.welcomeTitle}>Quick Chat Support</Text>
    <Text style={styles.welcomeSubtitle}>
      Hi there! 👋 I'm your support assistant.{'\n'}
      Ask me anything or pick a topic below.
    </Text>

    {/* Quick action cards */}
    <View style={styles.quickActions}>
      {[
        { icon: 'chatbubbles', label: 'Consultation Help', text: 'How to start a consultation?' },
        { icon: 'wallet', label: 'Wallet & Payments', text: 'How to add money to wallet?' },
        { icon: 'shield-checkmark', label: 'Account & KYC', text: 'How to complete KYC?' },
        { icon: 'call', label: 'Call Issues', text: 'My call is not connecting' },
      ].map((action) => (
        <TouchableOpacity
          key={action.label}
          style={styles.quickActionCard}
          onPress={() => onChipPress(action.text)}
          activeOpacity={0.75}
        >
          <View style={styles.quickActionIcon}>
            <VectorIcon name={action.icon} size={20} color="#075e54" />
          </View>
          <Text style={styles.quickActionLabel}>{action.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  </View>
);

export default function SupportChatScreen() {
  const navigation = useNavigation();
  const user = useSelector(selectUser);
  const guest = useSelector(selectGuest);
  const isGuest = useSelector(selectIsGuest);
  const currentUser = isGuest ? guest : user;

  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [chatId, setChatId] = useState(null);
  const chatIdRef = useRef(null); // ref so polling can access latest chatId
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [filteredSuggestions, setFilteredSuggestions] = useState(SUGGESTIONS);
  const flatListRef = useRef(null);
  const inputRef = useRef(null);
  const pollIntervalRef = useRef(null);

  // Typing indicator animation
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;
  const [showTyping, setShowTyping] = useState(false);

  useEffect(() => {
    initChat();
    return () => {
      // Stop polling when screen unmounts
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showTyping) return;
    const anim = Animated.loop(
      Animated.stagger(180, [
        Animated.sequence([
          Animated.timing(dot1, { toValue: -6, duration: 300, useNativeDriver: true }),
          Animated.timing(dot1, { toValue: 0, duration: 300, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(dot2, { toValue: -6, duration: 300, useNativeDriver: true }),
          Animated.timing(dot2, { toValue: 0, duration: 300, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(dot3, { toValue: -6, duration: 300, useNativeDriver: true }),
          Animated.timing(dot3, { toValue: 0, duration: 300, useNativeDriver: true }),
        ]),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [showTyping]);

  const pollMessages = async () => {
    const id = chatIdRef.current;
    if (!id) return;
    try {
      const histRes = await apiService.getSupportChatHistory(id);
      if (histRes.data?.success) {
        const msgs = (histRes.data.data.messages || []).map(normalizeMsg);
        setMessages(prev => {
          if (msgs.length !== prev.length) {
            setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
            return msgs;
          }
          return prev;
        });
      }
    } catch (_) { /* silent poll failure */ }
  };

  const initChat = async () => {
    try {
      setLoading(true);
      const userName = currentUser?.fullName || currentUser?.name || 'App User';
      const userEmail = currentUser?.email || '';
      const userId = currentUser?._id || currentUser?.id || null;

      // Build a stable storage key per user
      const storageKey = `support_chat_id_${userId || userEmail || 'guest'}`;

      // Try to resume stored chatId first
      let storedChatId = null;
      try { storedChatId = await AsyncStorage.getItem(storageKey); } catch (_) {}

      if (storedChatId) {
        // Verify the stored chat still exists and is open
        try {
          const histRes = await apiService.getSupportChatHistory(storedChatId);
          if (histRes.data?.success) {
            const chat = histRes.data.data;
            const isActive = ['open', 'in_progress'].includes(chat.status);
            if (isActive) {
              setChatId(storedChatId);
              chatIdRef.current = storedChatId;
              const msgs = (chat.messages || []).map(normalizeMsg);
              setMessages(msgs);
              if (msgs.length > 0) setShowSuggestions(false);
              // Start polling
              if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
              pollIntervalRef.current = setInterval(pollMessages, 5000);
              return; // ← resume done, skip creating new chat
            }
          }
        } catch (_) {}
        // Stored chat invalid — clear it
        try { await AsyncStorage.removeItem(storageKey); } catch (_) {}
      }

      // No stored chat — call startChat (backend deduplicates by userId/email)
      const res = await apiService.startSupportChat({
        guestName: userName,
        guestEmail: userEmail,
      });
      if (res.data?.success) {
        const chat = res.data.data;
        setChatId(chat._id);
        chatIdRef.current = chat._id;
        // Persist chatId
        try { await AsyncStorage.setItem(storageKey, chat._id); } catch (_) {}

        const msgs = (chat.messages || []).map(normalizeMsg);
        setMessages(msgs);
        if (msgs.length > 0) setShowSuggestions(false);

        // Start polling
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = setInterval(pollMessages, 5000);
      }
    } catch (err) {
      console.error('Support chat init error:', err?.message);
      setMessages([{
        _id: 'welcome_bot',
        sender: 'bot',
        message: "Hello! 👋 Welcome to Quick Chat support!\n\nHow can I help you today?",
        timestamp: new Date().toISOString(),
      }]);
    } finally {
      setLoading(false);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: false }), 300);
    }
  };

  const sendMessage = async (text) => {
    const trimmed = (text || inputText).trim();
    if (!trimmed || sending) return;

    setInputText('');
    setShowSuggestions(false);
    setFilteredSuggestions(SUGGESTIONS);
    setSending(true);
    setShowTyping(true);

    const tempId = `temp_${Date.now()}`;
    const userMsg = {
      _id: tempId,
      sender: 'user',
      message: trimmed,
      timestamp: new Date().toISOString(),
    };
    setMessages(prev => [...prev, userMsg]);
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);

    try {
      if (!chatId) {
        await initChat();
        setSending(false);
        setShowTyping(false);
        return;
      }
      const res = await apiService.sendSupportMessage(chatIdRef.current || chatId, { message: trimmed });
      setShowTyping(false);
      if (res.data?.success) {
        // Backend returns array: [userMessage, botMessage]
        const msgs = Array.isArray(res.data.data) ? res.data.data : [];
        const serverUserMsg = msgs.find(m => m.sender === 'user');
        const serverBotMsg = msgs.find(m => m.sender === 'bot' || m.sender === 'admin');

        setMessages(prev => {
          // Replace temp user message with server version
          let updated = prev.map(m =>
            m._id === tempId
              ? normalizeMsg(serverUserMsg || { ...m, _id: `u_${Date.now()}` })
              : m
          );
          // Append bot/admin reply
          if (serverBotMsg) {
            updated = [...updated, normalizeMsg(serverBotMsg)];
          }
          return updated;
        });
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 150);
      }
    } catch (err) {
      console.error('Send support message error:', err?.message);
      setShowTyping(false);
      setMessages(prev => [
        ...prev,
        {
          _id: `err_${Date.now()}`,
          sender: 'bot',
          message: "Sorry, I couldn't process that. Please try again or email us at Quickchat2026@gmail.com",
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const renderTypingIndicator = () => (
    <View style={[styles.msgRow, styles.msgRowBot]}>
      <View style={styles.botAvatarSmall}>
        <Text style={styles.botAvatarEmoji}>🤖</Text>
      </View>
      <View style={[styles.bubble, styles.bubbleBot, styles.typingBubble]}>
        {[dot1, dot2, dot3].map((dot, i) => (
          <Animated.View
            key={i}
            style={[styles.typingDot, { transform: [{ translateY: dot }] }]}
          />
        ))}
      </View>
    </View>
  );

  const renderMessage = ({ item }) => {
    const isUser = item.sender === 'user';
    const isAdmin = item.sender === 'admin';
    const time = new Date(item.timestamp).toLocaleTimeString([], {
      hour: '2-digit', minute: '2-digit',
    });

    return (
      <View style={[styles.msgRow, isUser ? styles.msgRowUser : styles.msgRowBot]}>
        {!isUser && (
          <View style={[styles.botAvatarSmall, isAdmin && styles.adminAvatarSmall]}>
            <Text style={styles.botAvatarEmoji}>{isAdmin ? '👤' : '🤖'}</Text>
          </View>
        )}
        <View style={[
          styles.bubble,
          isUser ? styles.bubbleUser : isAdmin ? styles.bubbleAdmin : styles.bubbleBot,
        ]}>
          {isAdmin && (
            <View style={styles.adminBadge}>
              <VectorIcon name="shield-checkmark" size={10} color="#6366F1" />
              <Text style={styles.adminBadgeText}>Support Agent</Text>
            </View>
          )}
          <Text style={[styles.bubbleText, isUser && styles.bubbleTextUser]}>
            {item.message}
          </Text>
          <View style={styles.bubbleFooter}>
            <Text style={[styles.bubbleTime, isUser && styles.bubbleTimeUser]}>{time}</Text>
            {isUser && (
              <VectorIcon name="checkmark" size={12} color="rgba(0,0,0,0.35)" />
            )}
          </View>
        </View>
      </View>
    );
  };

  const listData = messages;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor="#075e54" />

      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <VectorIcon name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <View style={styles.headerAvatarWrap}>
            <Text style={styles.headerAvatarEmoji}>🤖</Text>
            <View style={styles.onlineDot} />
          </View>
          <View>
            <Text style={styles.headerTitle}>Quick Chat Support</Text>
            <Text style={styles.headerStatus}>● Online — replies instantly</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.headerMenuBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <VectorIcon name="ellipsis-vertical" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color="#075e54" />
            <Text style={styles.loadingText}>Connecting to support...</Text>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={listData}
            keyExtractor={item => item._id?.toString() || Math.random().toString()}
            renderItem={renderMessage}
            contentContainerStyle={styles.messageList}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
            ListHeaderComponent={messages.length === 0 ? (
              <WelcomeCard onChipPress={sendMessage} />
            ) : null}
            ListFooterComponent={showTyping ? renderTypingIndicator() : null}
          />
        )}

        {/* Suggestion chips — show when empty OR while typing */}
        {showSuggestions && !loading && (
          <View style={styles.chipsBar}>
            <FlatList
              horizontal
              data={filteredSuggestions}
              keyExtractor={item => item.label}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsContent}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.chip}
                  onPress={() => {
                    setShowSuggestions(messages.length === 0);
                    sendMessage(item.text);
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={styles.chipText}>{item.label}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        )}

        {/* Input bar */}
        <View style={styles.inputBar}>
          <TextInput
            ref={inputRef}
            style={styles.input}
            placeholder="Type a message..."
            placeholderTextColor="#aaa"
            value={inputText}
            onChangeText={(text) => {
              setInputText(text);
              const filtered = getFilteredSuggestions(text);
              setFilteredSuggestions(filtered);
              // Show chips while typing (even after first message)
              setShowSuggestions(filtered.length > 0);
            }}
            multiline
            maxLength={500}
            returnKeyType="send"
            onSubmitEditing={() => sendMessage()}
            blurOnSubmit={false}
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!inputText.trim() || sending) && styles.sendBtnDisabled]}
            onPress={() => sendMessage()}
            disabled={!inputText.trim() || sending}
            activeOpacity={0.8}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <VectorIcon name="send" size={18} color="#fff" />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#E5DDD5' },
  flex: { flex: 1 },

  // ── Header ──────────────────────────────────────────────────────────────────
  header: {
    backgroundColor: '#075e54',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  backBtn: { padding: 4, marginRight: 6 },
  headerCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerAvatarWrap: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: '#128C7E',
    alignItems: 'center', justifyContent: 'center',
    position: 'relative',
  },
  headerAvatarEmoji: { fontSize: 22 },
  onlineDot: {
    position: 'absolute', bottom: 1, right: 1,
    width: 10, height: 10, borderRadius: 5,
    backgroundColor: '#4CAF50',
    borderWidth: 1.5, borderColor: '#075e54',
  },
  headerTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  headerStatus: { color: 'rgba(255,255,255,0.8)', fontSize: 11, marginTop: 1 },
  headerMenuBtn: { padding: 4 },

  // ── Loading ──────────────────────────────────────────────────────────────────
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  loadingText: { color: '#555', fontSize: 14 },

  // ── Welcome card ─────────────────────────────────────────────────────────────
  welcomeCard: {
    margin: 16,
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  welcomeRobotWrap: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: '#E8F5E9',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 14,
    borderWidth: 2, borderColor: '#A5D6A7',
  },
  welcomeRobot: { alignItems: 'center' },
  wrAntenna: { width: 2, height: 7, backgroundColor: '#075e54', borderRadius: 1 },
  wrAntennaBase: {
    width: 7, height: 7, borderRadius: 4,
    backgroundColor: '#fff', borderWidth: 2, borderColor: '#075e54', marginBottom: 1,
  },
  wrHead: {
    width: 30, height: 28, borderRadius: 8,
    backgroundColor: '#fff', borderWidth: 2, borderColor: '#075e54',
    alignItems: 'center', justifyContent: 'center', gap: 3,
  },
  wrEyeRow: { flexDirection: 'row', gap: 5 },
  wrEye: {
    width: 7, height: 7, borderRadius: 4,
    backgroundColor: '#075e54', alignItems: 'center', justifyContent: 'center',
  },
  wrPupil: { width: 3, height: 3, borderRadius: 2, backgroundColor: '#fff' },
  wrMouth: {
    width: 12, height: 5,
    borderBottomLeftRadius: 6, borderBottomRightRadius: 6,
    borderWidth: 1.5, borderColor: '#075e54', borderTopWidth: 0,
  },
  wrNeck: { width: 8, height: 4, backgroundColor: '#075e54', opacity: 0.5, borderRadius: 2 },
  wrTorso: {
    width: 28, height: 20, backgroundColor: '#fff',
    borderWidth: 2, borderColor: '#075e54', borderRadius: 6,
    alignItems: 'center', justifyContent: 'center',
  },
  wrChestRow: { flexDirection: 'row', gap: 3 },
  wrDot: { width: 5, height: 5, borderRadius: 3 },

  welcomeTitle: { fontSize: 18, fontWeight: '800', color: '#075e54', marginBottom: 6 },
  welcomeSubtitle: {
    fontSize: 13, color: '#555', textAlign: 'center', lineHeight: 19, marginBottom: 16,
  },

  // Quick action cards
  quickActions: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', width: '100%',
  },
  quickActionCard: {
    width: (width - 80) / 2,
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1, borderColor: '#A5D6A7',
    gap: 6,
  },
  quickActionIcon: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#E8F5E9',
    alignItems: 'center', justifyContent: 'center',
  },
  quickActionLabel: { fontSize: 12, fontWeight: '600', color: '#075e54', textAlign: 'center' },

  // ── Messages ─────────────────────────────────────────────────────────────────
  messageList: { paddingHorizontal: 10, paddingVertical: 8, paddingBottom: 6 },
  msgRow: { flexDirection: 'row', marginVertical: 3, alignItems: 'flex-end' },
  msgRowUser: { justifyContent: 'flex-end' },
  msgRowBot: { justifyContent: 'flex-start' },

  botAvatarSmall: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: '#128C7E',
    alignItems: 'center', justifyContent: 'center',
    marginRight: 6, marginBottom: 2,
  },
  adminAvatarSmall: { backgroundColor: '#6366F1' },
  botAvatarEmoji: { fontSize: 16 },

  bubble: {
    maxWidth: '76%',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 14,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
  },
  bubbleUser: {
    backgroundColor: '#DCF8C6',
    borderBottomRightRadius: 3,
  },
  bubbleBot: {
    backgroundColor: '#fff',
    borderBottomLeftRadius: 3,
  },
  bubbleAdmin: {
    backgroundColor: '#EDE9FE',
    borderBottomLeftRadius: 3,
  },
  adminBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4,
  },
  adminBadgeText: { fontSize: 10, fontWeight: '700', color: '#6366F1' },
  bubbleText: { fontSize: 14, color: '#111', lineHeight: 20 },
  bubbleTextUser: { color: '#111' },
  bubbleFooter: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end',
    gap: 3, marginTop: 4,
  },
  bubbleTime: { fontSize: 10, color: 'rgba(0,0,0,0.4)' },
  bubbleTimeUser: { color: 'rgba(0,0,0,0.4)' },

  // Typing indicator
  typingBubble: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingVertical: 12, paddingHorizontal: 16,
  },
  typingDot: {
    width: 8, height: 8, borderRadius: 4, backgroundColor: '#aaa',
  },

  // ── Suggestion chips ─────────────────────────────────────────────────────────
  chipsBar: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.07)',
    paddingVertical: 8,
  },
  chipsContent: { paddingHorizontal: 10, gap: 8 },
  chip: {
    backgroundColor: '#E8F5E9',
    borderWidth: 1, borderColor: '#A5D6A7',
    borderRadius: 18,
    paddingHorizontal: 13, paddingVertical: 7,
  },
  chipText: { fontSize: 12, color: '#2E7D32', fontWeight: '600' },

  // ── Input bar ────────────────────────────────────────────────────────────────
  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end',
    backgroundColor: '#F0F0F0',
    paddingHorizontal: 10, paddingVertical: 8, gap: 8,
    borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.08)',
  },
  input: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'ios' ? 10 : 8,
    fontSize: 14, color: '#000',
    maxHeight: 100,
    borderWidth: 1, borderColor: 'rgba(0,0,0,0.1)',
    elevation: 1,
  },
  sendBtn: {
    width: 46, height: 46, borderRadius: 23,
    backgroundColor: '#075e54',
    alignItems: 'center', justifyContent: 'center',
    elevation: 3,
    shadowColor: '#075e54',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  sendBtnDisabled: { backgroundColor: '#B0BEC5', elevation: 0, shadowOpacity: 0 },
});
