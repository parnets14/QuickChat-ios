import React from 'react';
import { View, StyleSheet, Animated, Easing } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { useSelector } from 'react-redux';
import VectorIcon from '../components/common/VectorIcon';

// Import tab screens (we'll create these next)
import ConsultationsScreen from '../screens/main/ConsultationsScreen';
import WalletScreen from '../screens/main/WalletScreen';
import ChatScreen from '../screens/main/ChatScreen';
import ProfileScreen from '../screens/main/ProfileScreen';
import DashboardScreen from '../screens/main/DashboardScreen';

// Import modal screens
import ConsultationRoomScreenClean from '../screens/consultation/ConsultationRoomScreenClean';
import RatingScreen from '../screens/consultation/RatingScreen';
import ProviderProfileScreen from '../screens/provider/ProviderProfileScreen';
import ProviderProfileManagement from '../screens/provider/ProviderProfileManagement';
import SearchScreen from '../screens/search/SearchScreen';
import ChatRoomScreen from '../screens/chat/ChatRoomScreen';
import DocumentManagement from '../screens/documents/DocumentManagement';
import EarningsManagement from '../screens/earnings/EarningsManagement';
import ReviewsScreen from '../screens/reviews/ReviewsScreen';
import NotificationsScreen from '../screens/notifications/NotificationsScreen';

// Import guest screens
import GuestDashboardScreen from '../screens/guest/GuestDashboardScreen';
import GuestWalletScreen from '../screens/guest/GuestWalletScreen';
import GuestChatsScreen from '../screens/guest/GuestChatsScreen';
import GuestChatScreen from '../screens/guest/GuestChatScreen';
import GuestProfileEditScreen from '../screens/guest/GuestProfileEditScreen';

import { selectIsGuest } from '../store/slices/authSlice';
import { selectConversations } from '../store/slices/chatSlice';
import { COLORS } from '../config/constants';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

// Animated Center Button Component
const AnimatedCenterButton = () => {
  const scaleAnim = React.useRef(new Animated.Value(1)).current;
  const pulseAnim = React.useRef(new Animated.Value(1)).current;

  React.useEffect(() => {
    // Pulsing animation for outer circle
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.3,
          duration: 1500,
          easing: Easing.ease,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1500,
          easing: Easing.ease,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, [pulseAnim]);

  return (
    <View style={styles.centerTabButton}>
      {/* Outer pulsing circle */}
      <Animated.View
        style={[
          styles.centerTabButtonOuter,
          {
            transform: [{ scale: pulseAnim }],
            opacity: pulseAnim.interpolate({
              inputRange: [1, 1.3],
              outputRange: [0.3, 0],
            }),
          },
        ]}
      />
      {/* Middle circle */}
      <View style={styles.centerTabButtonMiddle} />
      {/* Inner button */}
      <Animated.View
        style={[
          styles.centerTabButtonInner,
          { transform: [{ scale: scaleAnim }] },
        ]}
      >
        <VectorIcon name="search" size={28} color="#FFFFFF" />
      </Animated.View>
    </View>
  );
};

// Guest Tab Navigator (different from regular users)
const GuestTabNavigator = () => {
  console.log('🔍 GUEST TABS: GuestTabNavigator is rendering');

  return (
    <Tab.Navigator
      initialRouteName="Search"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary, // Use primary color for guests too
        tabBarInactiveTintColor: '#8A8D91',
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#E4E6EB',
          paddingBottom: 8,
          paddingTop: 8,
          height: 70,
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
      <Tab.Screen
        name="GuestChats"
        component={GuestChatsScreen}
        options={{
          tabBarLabel: 'Chats',
          tabBarIcon: ({ focused, color }) => (
            <VectorIcon
              name="chatbubbles"
              size={24}
              color={color}
              filled={focused}
            />
          ),
        }}
        listeners={{
          focus: () => console.log('🔍 GUEST TABS: Focused on GuestChats tab'),
        }}
      />

      <Tab.Screen
        name="Search"
        component={SearchScreen}
        options={{
          tabBarLabel: '',
          tabBarIcon: () => <AnimatedCenterButton />,
        }}
        listeners={{
          focus: () => console.log('🔍 GUEST TABS: Focused on Search tab'),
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
              size={24}
              color={color}
              filled={focused}
            />
          ),
        }}
        listeners={{
          focus: () => console.log('🔍 GUEST TABS: Focused on Profile tab'),
        }}
      />
    </Tab.Navigator>
  );
};

// Tab Navigator
const TabNavigator = () => {
  const isGuest = useSelector(selectIsGuest);
  const conversations = useSelector(selectConversations);

  // Calculate total unread count across all conversations
  const totalUnreadCount = conversations.reduce(
    (total, conv) => total + (conv.unreadCount || 0),
    0,
  );

  return (
    <Tab.Navigator
      initialRouteName="Search"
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
            tabBarLabel: 'Chats',
            tabBarBadge: totalUnreadCount > 0 ? totalUnreadCount : undefined,
            tabBarBadgeStyle: {
              backgroundColor: '#F44336',
              color: '#FFFFFF',
              fontSize: 10,
              fontWeight: 'bold',
              minWidth: 18,
              height: 18,
              borderRadius: 9,
              lineHeight: 18,
              textAlign: 'center',
            },
            tabBarIcon: ({ focused, color }) => (
              <VectorIcon
                name="chatbubble"
                size={24}
                color={color}
                filled={focused}
              />
            ),
          }}
        />
      )}

      {isGuest && (
        <Tab.Screen
          name="GuestChats"
          component={GuestChatsScreen}
          options={{
            tabBarLabel: 'Chats',
            tabBarIcon: ({ focused, color }) => (
              <VectorIcon
                name="chatbubble"
                size={24}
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
          tabBarLabel: '',
          tabBarIcon: () => <AnimatedCenterButton />,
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
              size={24}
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
const MainNavigator = ({ route }) => {
  const isGuest = useSelector(selectIsGuest);

  // Determine the initial route based on user type
  const getInitialRouteName = () => {
    const paramRoute = route?.params?.initialRoute;

    // For guest users, always start with GuestTabs
    if (isGuest) {
      const selectedRoute = paramRoute || 'GuestTabs';
      console.log('🔍 DEBUG: MainNavigator getInitialRouteName (Guest):', {
        isGuest,
        initialRouteParam: paramRoute,
        selectedRoute,
      });
      return selectedRoute;
    }

    // For regular users, start with Tabs
    const selectedRoute = paramRoute || 'Tabs';
    console.log('🔍 DEBUG: MainNavigator getInitialRouteName (Regular):', {
      isGuest,
      initialRouteParam: paramRoute,
      selectedRoute,
    });
    return selectedRoute;
  };

  return (
    <Stack.Navigator
      initialRouteName={getInitialRouteName()}
      screenOptions={{
        headerShown: false,
        cardStyle: { backgroundColor: '#FFFFFF' }, // Ensure white background
      }}
    >
      <Stack.Screen
        name="Tabs"
        component={TabNavigator}
        listeners={{
          focus: () =>
            console.log('🔍 NAVIGATION: Focused on Tabs (Regular Users)'),
        }}
      />
      <Stack.Screen
        name="GuestTabs"
        component={GuestTabNavigator}
        listeners={{
          focus: () =>
            console.log('🔍 NAVIGATION: Focused on GuestTabs (Guest Users)'),
        }}
      />

      {/* Dashboard and main screens */}
      <Stack.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          cardStyle: { backgroundColor: '#F5F5F5' },
        }}
        listeners={{
          focus: () =>
            console.log('🔍 NAVIGATION: Focused on Dashboard screen'),
        }}
      />

      {/* Main screens - HomeScreenWebMatch removed to prevent confusion */}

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
        name="NotificationsScreen"
        component={NotificationsScreen}
        options={{
          cardStyle: { backgroundColor: '#F5F5F5' },
        }}
      />

      {/* Guest screens */}
      <Stack.Screen
        name="GuestDashboard"
        component={GuestDashboardScreen}
        options={{
          cardStyle: { backgroundColor: '#F5F5F5' },
        }}
      />

      <Stack.Screen
        name="GuestWallet"
        component={GuestWalletScreen}
        options={{
          cardStyle: { backgroundColor: '#F5F5F5' },
        }}
      />

      <Stack.Screen
        name="GuestChats"
        component={GuestChatsScreen}
        options={{
          cardStyle: { backgroundColor: '#F5F5F5' },
        }}
      />

      <Stack.Screen
        name="GuestChat"
        component={GuestChatScreen}
        options={{
          cardStyle: { backgroundColor: '#F5F5F5' },
        }}
      />

      <Stack.Screen
        name="GuestProfileEdit"
        component={GuestProfileEditScreen}
        options={{
          cardStyle: { backgroundColor: '#F5F5F5' },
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
          component={ConsultationRoomScreenClean}
        />
        <Stack.Screen name="RatingScreen" component={RatingScreen} />
      </Stack.Group>
    </Stack.Navigator>
  );
};

const styles = StyleSheet.create({
  centerTabButton: {
    top: -20,
    justifyContent: 'center',
    alignItems: 'center',
    width: 80,
    height: 80,
  },
  centerTabButtonOuter: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#2196F3',
  },
  centerTabButtonMiddle: {
    position: 'absolute',
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(33, 150, 243, 0.3)',
  },
  centerTabButtonInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#2196F3',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
});

export default MainNavigator;
