import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { useSelector } from 'react-redux';
import VectorIcon from '../components/common/VectorIcon';

// Import tab screens (we'll create these next)
import HomeScreenWebMatch from '../screens/main/HomeScreenWebMatch';
import ConsultationsScreen from '../screens/main/ConsultationsScreen';
import WalletScreen from '../screens/main/WalletScreen';
import ChatScreen from '../screens/main/ChatScreen';
import ProfileScreen from '../screens/main/ProfileScreen';

// Import modal screens
import ConsultationRoomScreen from '../screens/consultation/ConsultationRoomScreen';
import RatingScreen from '../screens/consultation/RatingScreen';
import ProviderProfileScreen from '../screens/provider/ProviderProfileScreen';
import ProviderProfileManagement from '../screens/provider/ProviderProfileManagement';
import SearchScreen from '../screens/search/SearchScreen';
import ChatRoomScreen from '../screens/chat/ChatRoomScreen';
import DocumentManagement from '../screens/documents/DocumentManagement';
import EarningsManagement from '../screens/earnings/EarningsManagement';
import ReviewsScreen from '../screens/reviews/ReviewsScreen';

import { selectIsGuest } from '../store/slices/authSlice';
import { COLORS } from '../config/constants';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

// Tab Navigator
const TabNavigator = () => {
  const isGuest = useSelector(selectIsGuest);

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary, // Blue for active
        tabBarInactiveTintColor: '#8A8D91', // Gray for inactive
        tabBarStyle: {
          backgroundColor: '#FFFFFF', // Clean white tab bar
          borderTopWidth: 1,
          borderTopColor: '#E4E6EB', // Light border
          paddingBottom: 8,
          paddingTop: 8,
          height: 70, // Slightly taller for better touch targets
          elevation: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.1,
          shadowRadius: 8,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
          marginTop: 4,
        },
        tabBarIconStyle: {
          marginTop: 4,
        },
      }}
    >
      {!isGuest && (
        <Tab.Screen
          name="Chat"
          component={ChatScreen}
          options={{
            tabBarLabel: 'Chat',
            tabBarIcon: ({ focused, color }) => (
              <VectorIcon
                name="chatbubble"
                size={28}
                color={color}
                filled={focused}
              />
            ),
          }}
        />
      )}

      <Tab.Screen
        name="Search"
        component={SearchScreen}
        options={{
          tabBarLabel: 'Find Person',
          tabBarIcon: ({ focused, color }) => (
            <VectorIcon
              name="search"
              size={28}
              color={color}
              filled={focused}
            />
          ),
        }}
      />

      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarLabel: 'Profile',
          tabBarIcon: ({ focused, color }) => (
            <VectorIcon
              name="person"
              size={28}
              color={color}
              filled={focused}
            />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

// Main Stack Navigator with modals
const MainNavigator = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        cardStyle: { backgroundColor: '#FFFFFF' }, // Ensure white background
      }}
    >
      <Stack.Screen name="Tabs" component={TabNavigator} />

      {/* Dashboard and main screens */}
      <Stack.Screen
        name="Home"
        component={HomeScreenWebMatch}
        options={{
          cardStyle: { backgroundColor: '#FFFFFF' },
        }}
      />

      <Stack.Screen
        name="Consultations"
        component={ConsultationsScreen}
        options={{
          cardStyle: { backgroundColor: '#FFFFFF' },
        }}
      />

      <Stack.Screen
        name="Wallet"
        component={WalletScreen}
        options={{
          cardStyle: { backgroundColor: '#FFFFFF' },
        }}
      />

      {/* Regular stack screens */}
      <Stack.Screen
        name="ProviderProfile"
        component={ProviderProfileScreen}
        options={{
          cardStyle: { backgroundColor: '#FFFFFF' },
        }}
      />

      <Stack.Screen
        name="ProviderProfileManagement"
        component={ProviderProfileManagement}
        options={{
          cardStyle: { backgroundColor: '#FFFFFF' },
        }}
      />

      <Stack.Screen
        name="DocumentManagement"
        component={DocumentManagement}
        options={{
          cardStyle: { backgroundColor: '#FFFFFF' },
        }}
      />

      <Stack.Screen
        name="EarningsScreen"
        component={EarningsManagement}
        options={{
          cardStyle: { backgroundColor: '#FFFFFF' },
        }}
      />

      <Stack.Screen
        name="ReviewsScreen"
        component={ReviewsScreen}
        options={{
          cardStyle: { backgroundColor: '#FFFFFF' },
        }}
      />

      <Stack.Screen
        name="ChatRoom"
        component={ChatRoomScreen}
        options={{
          cardStyle: { backgroundColor: '#E5DDD5' },
        }}
      />

      {/* Modal screens */}
      <Stack.Group screenOptions={{ presentation: 'modal' }}>
        <Stack.Screen
          name="ConsultationRoom"
          component={ConsultationRoomScreen}
        />
        <Stack.Screen name="RatingScreen" component={RatingScreen} />
      </Stack.Group>
    </Stack.Navigator>
  );
};

export default MainNavigator;
