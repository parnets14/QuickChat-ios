// Quick test to verify VectorIcon component works
import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import VectorIcon from './src/components/common/VectorIcon';
import { COLORS } from './src/config/constants';

const TestVectorIcons = () => {
  const testIcons = [
    'home', 'search', 'call', 'person', 'wallet', 
    'notifications', 'checkmark', 'star', 'settings'
  ];

  return (
    <ScrollView style={{ flex: 1, padding: 20, backgroundColor: COLORS.background }}>
      <Text style={{ fontSize: 24, fontWeight: 'bold', color: COLORS.textLight, marginBottom: 20 }}>
        Vector Icons Test
      </Text>
      
      {testIcons.map((iconName, index) => (
        <View key={index} style={{ 
          flexDirection: 'row', 
          alignItems: 'center', 
          marginBottom: 15,
          padding: 10,
          backgroundColor: COLORS.surface,
          borderRadius: 8
        }}>
          <VectorIcon 
            name={iconName} 
            size={32} 
            color={COLORS.primary} 
            style={{ marginRight: 15 }}
          />
          <Text style={{ fontSize: 16, color: COLORS.textPrimary }}>
            {iconName}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
};

export default TestVectorIcons;