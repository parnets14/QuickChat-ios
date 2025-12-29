import React from 'react';
import { Text, StyleSheet } from 'react-native';

// Simple icon component using emoji/text until vector icons are properly set up
const Icon = ({ name, size = 24, color = '#000000', style }) => {
  const getIconText = (iconName) => {
    const iconMap = {
      // Common icons
      'arrow-back': '←',
      'arrow-forward': '→',
      'close': '×',
      'check': '✓',
      'check-circle': '✓',
      'star': '★',
      'star-outline': '☆',
      'heart': '♥',
      'heart-outline': '♡',
      'home': '🏠',
      'search': '🔍',
      'menu': '☰',
      'more-vert': '⋮',
      'more-horiz': '⋯',
      'add': '+',
      'remove': '−',
      'edit': '✎',
      'delete': '🗑',
      'share': '↗',
      'download': '↓',
      'upload': '↑',
      'refresh': '↻',
      'settings': '⚙',
      'help': '?',
      'info': 'ℹ',
      'warning': '⚠',
      'error': '⚠',
      'success': '✓',
      
      // Communication icons
      'call': '📞',
      'call-end': '📞',
      'message': '💬',
      'mail': '✉',
      'send': '→',
      'chat': '💬',
      'notifications': '🔔',
      'notification-off': '🔕',
      
      // Media icons
      'play': '▶',
      'pause': '⏸',
      'stop': '⏹',
      'mic': '🎤',
      'mic-off': '🎤',
      'videocam': '📹',
      'videocam-off': '📹',
      'volume-up': '🔊',
      'volume-off': '🔇',
      'camera': '📷',
      'photo': '🖼',
      'image': '🖼',
      'music': '🎵',
      
      // Navigation icons
      'navigate-next': '→',
      'navigate-before': '←',
      'expand-more': '▼',
      'expand-less': '▲',
      'keyboard-arrow-down': '▼',
      'keyboard-arrow-up': '▲',
      'keyboard-arrow-left': '◀',
      'keyboard-arrow-right': '▶',
      
      // Action icons
      'favorite': '♥',
      'bookmark': '🔖',
      'shopping-cart': '🛒',
      'account-circle': '👤',
      'person': '👤',
      'group': '👥',
      'location-on': '📍',
      'date-range': '📅',
      'schedule': '🕐',
      'access-time': '🕐',
      'timer': '⏱',
      'history': '🕐',
      
      // Status icons
      'check-box': '☑',
      'check-box-outline-blank': '☐',
      'radio-button-checked': '◉',
      'radio-button-unchecked': '○',
      'visibility': '👁',
      'visibility-off': '👁',
      'lock': '🔒',
      'lock-open': '🔓',
      'verified': '✓',
      'security': '🔒',
      
      // File icons
      'folder': '📁',
      'file': '📄',
      'attachment': '📎',
      'cloud': '☁',
      'cloud-download': '☁',
      'cloud-upload': '☁',
      
      // Device icons
      'phone': '📱',
      'tablet': '📱',
      'computer': '💻',
      'wifi': '📶',
      'bluetooth': '📶',
      'battery': '🔋',
      
      // Social icons
      'thumb-up': '👍',
      'thumb-down': '👎',
      'comment': '💬',
      'reply': '↩',
      'forward': '↪',
      
      // Business icons
      'work': '💼',
      'business': '🏢',
      'money': '💰',
      'payment': '💳',
      'receipt': '🧾',
      'wallet': '👛',
      
      // Camera/Video specific
      'flip-camera-ios': '🔄',
      'switch-camera': '🔄',
      'camera-alt': '📷',
      'video-call': '📹',
      
      // Rating
      'grade': '★',
      'star-rate': '★',
      'star-border': '☆',
      
      // Default fallback
      'default': '•'
    };
    
    return iconMap[iconName] || iconMap['default'];
  };

  return (
    <Text 
      style={[
        styles.icon, 
        { fontSize: size, color }, 
        style
      ]}
    >
      {getIconText(name)}
    </Text>
  );
};

const styles = StyleSheet.create({
  icon: {
    textAlign: 'center',
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
});

export default Icon;