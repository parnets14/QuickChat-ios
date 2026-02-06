import React from 'react';
import { View, StyleSheet, Animated, Easing } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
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
import SettingsScreen from '../screens/settings/SettingsScreen';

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
  const { t } = useTranslation();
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
          paddingBottom: 10,
          paddingTop: 8,
          height: 72,
          elevation: 10,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -3 },
          shadowOpacity: 0.12,
          shadowRadius: 10,
        },
        tabBarLabelStyle: {
          fontSize: 13,
          fontWeight: '700',
          marginTop: 5,
          letterSpacing: 0.3,
        },
        tabBarIconStyle: {
          marginTop: 5,
        },
      }}
    >
      <Tab.Screen
        name="GuestChats"
        component={GuestChatsScreen}
        options={{
          tabBarLabel: t('chat.chats'),
          tabBarIcon: ({ focused, color }) => (
            <VectorIcon
              name="chatbubbles"
              size={26}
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
          tabBarLabel: t('profile.profile'),
          tabBarIcon: ({ focused, color }) => (
            <VectorIcon
              name="person"
              size={26}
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
  const { t } = useTranslation();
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
          paddingBottom: 10,
          paddingTop: 8,
          height: 72, // Slightly taller for better touch targets
          elevation: 10,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -3 },
          shadowOpacity: 0.12,
          shadowRadius: 10,
        },
        tabBarLabelStyle: {
          fontSize: 13,
          fontWeight: '700',
          marginTop: 5,
          letterSpacing: 0.3,
        },
        tabBarIconStyle: {
          marginTop: 5,
        },
      }}
    >
      {!isGuest && (
        <Tab.Screen
          name="Chat"
          component={ChatScreen}
          options={{
            tabBarLabel: t('chat.chats'),
            tabBarBadge: totalUnreadCount > 0 ? totalUnreadCount : undefined,
            tabBarBadgeStyle: {
              backgroundColor: '#F44336',
              color: '#FFFFFF',
              fontSize: 11,
              fontWeight: 'bold',
              minWidth: 20,
              height: 20,
              borderRadius: 10,
              lineHeight: 20,
              textAlign: 'center',
            },
            tabBarIcon: ({ focused, color }) => (
              <VectorIcon
                name="chatbubble"
                size={26}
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
            tabBarLabel: t('chat.chats'),
            tabBarIcon: ({ focused, color }) => (
              <VectorIcon
                name="chatbubble"
                size={26}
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
          tabBarLabel: t('profile.profile'),
          tabBarIcon: ({ focused, color }) => (
            <VectorIcon
              name="person"
              size={26}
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

      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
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
    top: -22,
    justifyContent: 'center',
    alignItems: 'center',
    width: 85,
    height: 85,
  },
  centerTabButtonOuter: {
    position: 'absolute',
    width: 85,
    height: 85,
    borderRadius: 42.5,
    backgroundColor: '#1BB4AD',
  },
  centerTabButtonMiddle: {
    position: 'absolute',
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: 'rgba(33, 243, 222, 0.35)',
  },
  centerTabButtonInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#1BB4AD',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 12,
    shadowColor: '#1BB4AD',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
  },
});

export default MainNavigator;
