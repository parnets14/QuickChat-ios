import React, { useRef, useEffect } from 'react';
import { View, FlatList, StyleSheet, Text, RefreshControl } from 'react-native';
import { useTranslation } from 'react-i18next';
import MessageBubble from './MessageBubble';
import { COLORS, SPACING, FONT_SIZES } from '../../config/constants';

const MessageList = ({
  messages = [],
  currentUserId,
  isLoading = false,
  onRefresh,
  onLoadMore,
  hasMoreMessages = false,
  showTypingIndicator = false,
  typingUserName = '',
  onMessagePress,
  onMessageLongPress,
}) => {
  const { t } = useTranslation();
  const flatListRef = useRef(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messages.length > 0 && flatListRef.current) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages.length]);

  const renderMessage = ({ item, index }) => {
    const isOwnMessage =
      item.sender === currentUserId || item.sender?._id === currentUserId;
    const previousMessage = index > 0 ? messages[index - 1] : null;
    const nextMessage =
      index < messages.length - 1 ? messages[index + 1] : null;

    const showAvatar =
      !isOwnMessage &&
      (!nextMessage ||
        nextMessage.sender !== item.sender ||
        nextMessage.sender?._id !== item.sender?._id);

    const showName =
      !isOwnMessage &&
      (!previousMessage ||
        previousMessage.sender !== item.sender ||
        previousMessage.sender?._id !== item.sender?._id);

    return (
      <MessageBubble
        message={item}
        isOwnMessage={isOwnMessage}
        showAvatar={showAvatar}
        showName={showName}
        onPress={() => onMessagePress?.(item)}
        onLongPress={() => onMessageLongPress?.(item)}
      />
    );
  };

  const renderTypingIndicator = () => {
    if (!showTypingIndicator) return null;

    return (
      <View style={styles.typingContainer}>
        <View style={styles.typingBubble}>
          <View style={styles.typingDots}>
            <View style={[styles.typingDot, styles.typingDot1]} />
            <View style={[styles.typingDot, styles.typingDot2]} />
            <View style={[styles.typingDot, styles.typingDot3]} />
          </View>
        </View>
        <Text style={styles.typingText}>
          {typingUserName ? t('chat.isTyping', { name: typingUserName }) : t('chat.someoneTyping')}
        </Text>
      </View>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyText}>{t('chat.noMessagesYet')}</Text>
      <Text style={styles.emptySubtext}>{t('chat.startConversation')}</Text>
    </View>
  );

  const renderFooter = () => (
    <View style={styles.footer}>
      {renderTypingIndicator()}
      <View style={styles.spacer} />
    </View>
  );

  const keyExtractor = (item, index) => {
    return item._id || item.id || `message-${index}`;
  };

  return (
    <View style={styles.container}>
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={keyExtractor}
        style={styles.messagesList}
        contentContainerStyle={[
          styles.messagesContent,
          messages.length === 0 && styles.emptyContent,
        ]}
        showsVerticalScrollIndicator={false}
        onEndReached={onLoadMore}
        onEndReachedThreshold={0.1}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={isLoading}
              onRefresh={onRefresh}
              tintColor={COLORS.primary}
              colors={[COLORS.primary]}
            />
          ) : undefined
        }
        ListEmptyComponent={renderEmptyState}
        ListFooterComponent={renderFooter}
        maintainVisibleContentPosition={{
          minIndexForVisible: 0,
          autoscrollToTopThreshold: 10,
        }}
        removeClippedSubviews={true}
        maxToRenderPerBatch={10}
        windowSize={10}
        initialNumToRender={20}
        getItemLayout={(data, index) => ({
          length: 80, // Approximate message height
          offset: 80 * index,
          index,
        })}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  messagesList: {
    flex: 1,
  },
  messagesContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
  },
  emptyContent: {
    flex: 1,
    justifyContent: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: SPACING.xl * 2,
  },
  emptyText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  emptySubtext: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    opacity: 0.7,
  },
  footer: {
    paddingBottom: SPACING.md,
  },
  spacer: {
    height: SPACING.sm,
  },
  typingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
  },
  typingBubble: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginRight: SPACING.sm,
    elevation: 2,
    shadowColor: COLORS.dark,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  typingDots: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  typingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.textSecondary,
    marginHorizontal: 1,
  },
  typingDot1: {
    animationDelay: '0ms',
  },
  typingDot2: {
    animationDelay: '150ms',
  },
  typingDot3: {
    animationDelay: '300ms',
  },
  typingText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
});

export default MessageList;
