import React, { useState, useEffect } from 'react';
import InAppNotification from '../InAppNotification';
import inAppNotificationManager from '../../services/inAppNotificationManager';

const InAppNotificationProvider = ({ children }) => {
  const [notification, setNotification] = useState(null);

  useEffect(() => {
    console.log('🔔 InAppNotificationProvider: Component mounted and ready');
    console.log('🔔 InAppNotificationProvider: Setting up listeners');

    const handleShow = (notificationData) => {
      console.log('📬 InAppNotificationProvider: Received show event:', {
        title: notificationData?.title,
        message: notificationData?.message?.substring(0, 50),
        type: notificationData?.type,
        visible: notificationData?.visible,
      });
      setNotification(notificationData);
    };

    const handleHide = () => {
      console.log('📭 InAppNotificationProvider: Received hide event');
      setNotification(null);
    };

    inAppNotificationManager.on('show', handleShow);
    inAppNotificationManager.on('hide', handleHide);

    console.log('✅ InAppNotificationProvider: Listeners registered');

    return () => {
      console.log('🧹 InAppNotificationProvider: Cleaning up listeners');
      inAppNotificationManager.off('show', handleShow);
      inAppNotificationManager.off('hide', handleHide);
    };
  }, []);

  const handleDismiss = () => {
    inAppNotificationManager.hide();
  };

  return (
    <>
      {children}
      {notification && (
        <InAppNotification
          visible={notification.visible}
          title={notification.title}
          message={notification.message}
          type={notification.type}
          onPress={notification.onPress}
          onDismiss={handleDismiss}
          autoHide={notification.autoHide}
          duration={notification.duration}
        />
      )}
    </>
  );
};

export default InAppNotificationProvider;
