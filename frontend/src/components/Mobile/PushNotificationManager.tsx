import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Bell, 
  BellOff, 
  Settings, 
  Check,
  X,
  AlertTriangle,
  Info
} from 'lucide-react';

interface PushNotificationManagerProps {
  onPermissionChange?: (permission: NotificationPermission) => void;
}

export const PushNotificationManager: React.FC<PushNotificationManagerProps> = ({
  onPermissionChange
}) => {
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [showPrompt, setShowPrompt] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);

  useEffect(() => {
    checkNotificationPermission();
    checkExistingSubscription();
  }, []);

  const checkNotificationPermission = async () => {
    if ('Notification' in window) {
      const currentPermission = Notification.permission;
      setPermission(currentPermission);
      onPermissionChange?.(currentPermission);
      
      // Show prompt for first-time users after some interaction
      if (currentPermission === 'default') {
        const timer = setTimeout(() => {
          setShowPrompt(true);
        }, 15000); // Show after 15 seconds

        return () => clearTimeout(timer);
      }
    }
  };

  const checkExistingSubscription = async () => {
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      try {
        const registration = await navigator.serviceWorker.ready;
        const existingSubscription = await registration.pushManager.getSubscription();
        setSubscription(existingSubscription);
      } catch (error) {
        console.error('Error checking push subscription:', error);
      }
    }
  };

  const requestPermission = async () => {
    if (!('Notification' in window)) {
      console.log('This browser does not support notifications');
      return false;
    }

    setIsLoading(true);

    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      onPermissionChange?.(result);

      if (result === 'granted') {
        await subscribeToPush();
        setShowPrompt(false);
        return true;
      } else {
        console.log('Notification permission denied');
        return false;
      }
    } catch (error) {
      console.error('Error requesting notification permission:', error);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const subscribeToPush = async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      console.log('Push messaging is not supported');
      return;
    }

    try {
      const registration = await navigator.serviceWorker.ready;
      
      // In a real app, you would get this from your server
      const applicationServerKey = urlB64ToUint8Array(
        'BEl62iUYU5MP3P1Y0DjcAzsK7Y9AeqwdqS3EwcQBQwJQ8YJSE2hjnWvP6G9Oj5lbBllF4Pc8TLerbqL2Ls0wvVA'
      );

      const pushSubscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey
      });

      setSubscription(pushSubscription);
      
      // Send subscription to server
      await sendSubscriptionToServer(pushSubscription);
      
      console.log('User is subscribed to push notifications');
    } catch (error) {
      console.error('Failed to subscribe the user: ', error);
    }
  };

  const unsubscribeFromPush = async () => {
    if (subscription) {
      try {
        await subscription.unsubscribe();
        setSubscription(null);
        
        // Remove subscription from server
        await removeSubscriptionFromServer(subscription);
        
        console.log('User is unsubscribed from push notifications');
      } catch (error) {
        console.error('Error unsubscribing from push notifications:', error);
      }
    }
  };

  const sendSubscriptionToServer = async (subscription: PushSubscription) => {
    // In a real app, send this to your backend
    console.log('Sending subscription to server:', subscription);
    
    // Example API call:
    // await fetch('/api/push/subscribe', {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify(subscription)
    // });
  };

  const removeSubscriptionFromServer = async (subscription: PushSubscription) => {
    // In a real app, send this to your backend
    console.log('Removing subscription from server:', subscription);
    
    // Example API call:
    // await fetch('/api/push/unsubscribe', {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify(subscription)
    // });
  };

  const urlB64ToUint8Array = (base64String: string) => {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
      .replace(/-/g, '+')
      .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  };

  const handleDismiss = () => {
    setShowPrompt(false);
  };

  const testNotification = () => {
    if (permission === 'granted') {
      new Notification('StarkEd Test Notification', {
        body: 'This is a test notification from StarkEd!',
        icon: '/icons/icon-192x192.png',
        badge: '/icons/badge-72x72.png',
        tag: 'test'
      });
    }
  };

  return (
    <>
      {/* Permission Request Prompt */}
      <AnimatePresence>
        {showPrompt && permission === 'default' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4"
          >
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <Bell className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">
                    Enable Notifications
                  </h3>
                  <p className="text-sm text-gray-600">
                    Stay updated with your learning progress
                  </p>
                </div>
              </div>

              <div className="space-y-3 mb-6">
                <div className="flex items-center space-x-2">
                  <Check className="w-4 h-4 text-green-500" />
                  <span className="text-sm text-gray-700">Course updates and reminders</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Check className="w-4 h-4 text-green-500" />
                  <span className="text-sm text-gray-700">Achievement notifications</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Check className="w-4 h-4 text-green-500" />
                  <span className="text-sm text-gray-700">Important platform announcements</span>
                </div>
              </div>

              <div className="flex space-x-3">
                <button
                  onClick={requestPermission}
                  disabled={isLoading}
                  className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? 'Enabling...' : 'Enable Notifications'}
                </button>
                <button
                  onClick={handleDismiss}
                  className="flex-1 bg-gray-100 text-gray-700 px-4 py-2 rounded-lg font-medium hover:bg-gray-200 transition-colors"
                >
                  Not Now
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Settings Panel */}
      {permission !== 'default' && (
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2">
              <Settings className="w-5 h-5 text-gray-600" />
              <h3 className="text-sm font-semibold text-gray-900">
                Notification Settings
              </h3>
            </div>
            <div className={`w-2 h-2 rounded-full ${
              permission === 'granted' ? 'bg-green-500' : 'bg-red-500'
            }`} />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                {permission === 'granted' ? (
                  <Bell className="w-4 h-4 text-green-500" />
                ) : (
                  <BellOff className="w-4 h-4 text-red-500" />
                )}
                <span className="text-sm text-gray-700">
                  Push Notifications
                </span>
              </div>
              
              <div className="flex items-center space-x-2">
                {permission === 'granted' && (
                  <button
                    onClick={testNotification}
                    className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                  >
                    Test
                  </button>
                )}
                
                {permission === 'granted' ? (
                  <button
                    onClick={unsubscribeFromPush}
                    className="text-xs text-red-600 hover:text-red-700 font-medium"
                  >
                    Disable
                  </button>
                ) : (
                  <button
                    onClick={requestPermission}
                    className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                  >
                    Enable
                  </button>
                )}
              </div>
            </div>

            {permission === 'denied' && (
              <div className="flex items-start space-x-2 p-3 bg-yellow-50 rounded-lg">
                <AlertTriangle className="w-4 h-4 text-yellow-600 mt-0.5" />
                <div className="flex-1">
                  <p className="text-xs text-yellow-800">
                    Notifications are blocked in your browser settings.
                  </p>
                  <p className="text-xs text-yellow-700 mt-1">
                    Please enable them in your browser settings to receive updates.
                  </p>
                </div>
              </div>
            )}

            {subscription && (
              <div className="flex items-start space-x-2 p-3 bg-green-50 rounded-lg">
                <Info className="w-4 h-4 text-green-600 mt-0.5" />
                <div className="flex-1">
                  <p className="text-xs text-green-800">
                    You're subscribed to push notifications!
                  </p>
                  <p className="text-xs text-green-700 mt-1">
                    You'll receive updates about your courses and achievements.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
