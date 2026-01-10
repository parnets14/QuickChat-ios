/**
 * WhatsApp-like time formatting utility
 * Returns relative time strings like "just now", "2 min ago", "1 hour ago", etc.
 */

export const formatMessageTime = timestamp => {
  if (!timestamp) return '';

  const now = new Date();
  const messageTime = new Date(timestamp);
  const diffInSeconds = Math.floor((now - messageTime) / 1000);
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  const diffInHours = Math.floor(diffInMinutes / 60);
  const diffInDays = Math.floor(diffInHours / 24);
  const diffInWeeks = Math.floor(diffInDays / 7);
  const diffInMonths = Math.floor(diffInDays / 30);
  const diffInYears = Math.floor(diffInDays / 365);

  // Just now (less than 1 minute)
  if (diffInSeconds < 60) {
    return 'just now';
  }

  // Minutes (1-59 minutes)
  if (diffInMinutes < 60) {
    return diffInMinutes === 1 ? '1 min ago' : `${diffInMinutes} min ago`;
  }

  // Hours (1-23 hours)
  if (diffInHours < 24) {
    return diffInHours === 1 ? '1 hour ago' : `${diffInHours} hours ago`;
  }

  // Days (1-6 days)
  if (diffInDays < 7) {
    return diffInDays === 1 ? '1 day ago' : `${diffInDays} days ago`;
  }

  // Weeks (1-3 weeks)
  if (diffInWeeks < 4) {
    return diffInWeeks === 1 ? '1 week ago' : `${diffInWeeks} weeks ago`;
  }

  // Months (1-11 months)
  if (diffInMonths < 12) {
    return diffInMonths === 1 ? '1 month ago' : `${diffInMonths} months ago`;
  }

  // Years
  return diffInYears === 1 ? '1 year ago' : `${diffInYears} years ago`;
};

/**
 * Format time for chat list (last message time)
 * Shows more detailed format for recent messages
 */
export const formatChatListTime = timestamp => {
  if (!timestamp) return '';

  const now = new Date();
  const messageTime = new Date(timestamp);
  const diffInSeconds = Math.floor((now - messageTime) / 1000);
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  const diffInHours = Math.floor(diffInMinutes / 60);
  const diffInDays = Math.floor(diffInHours / 24);

  // Just now (less than 1 minute)
  if (diffInSeconds < 60) {
    return 'now';
  }

  // Minutes (1-59 minutes)
  if (diffInMinutes < 60) {
    return `${diffInMinutes}m`;
  }

  // Hours (1-23 hours)
  if (diffInHours < 24) {
    return `${diffInHours}h`;
  }

  // Today (show time)
  if (diffInDays === 0) {
    return messageTime.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }

  // Yesterday
  if (diffInDays === 1) {
    return 'Yesterday';
  }

  // This week (show day name)
  if (diffInDays < 7) {
    return messageTime.toLocaleDateString('en-US', { weekday: 'short' });
  }

  // Older (show date)
  return messageTime.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
};

/**
 * Format time for message bubbles (detailed time)
 */
export const formatBubbleTime = timestamp => {
  if (!timestamp) return '';

  const messageTime = new Date(timestamp);
  return messageTime.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

/**
 * Check if message is from today
 */
export const isToday = timestamp => {
  if (!timestamp) return false;

  const today = new Date();
  const messageDate = new Date(timestamp);

  return (
    today.getDate() === messageDate.getDate() &&
    today.getMonth() === messageDate.getMonth() &&
    today.getFullYear() === messageDate.getFullYear()
  );
};

/**
 * Check if message is from yesterday
 */
export const isYesterday = timestamp => {
  if (!timestamp) return false;

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const messageDate = new Date(timestamp);

  return (
    yesterday.getDate() === messageDate.getDate() &&
    yesterday.getMonth() === messageDate.getMonth() &&
    yesterday.getFullYear() === messageDate.getFullYear()
  );
};

/**
 * Get date separator text for message groups
 */
export const getDateSeparator = timestamp => {
  if (!timestamp) return '';

  if (isToday(timestamp)) {
    return 'Today';
  }

  if (isYesterday(timestamp)) {
    return 'Yesterday';
  }

  const messageDate = new Date(timestamp);
  const now = new Date();
  const diffInDays = Math.floor((now - messageDate) / (1000 * 60 * 60 * 24));

  // This week
  if (diffInDays < 7) {
    return messageDate.toLocaleDateString('en-US', { weekday: 'long' });
  }

  // Older
  return messageDate.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};
