import React from 'react';
import { View } from 'react-native';

// Simple gradient simulation using View with backgroundColor
// In a real app, you would use react-native-linear-gradient
const LinearGradient = ({ colors, style, children, ...props }) => {
  // For now, we'll use the first color as the background
  // In production, you would use the actual LinearGradient from react-native-linear-gradient
  const gradientStyle = {
    backgroundColor: colors[0],
    ...style,
  };

  return (
    <View style={gradientStyle} {...props}>
      {children}
    </View>
  );
};

export default LinearGradient;