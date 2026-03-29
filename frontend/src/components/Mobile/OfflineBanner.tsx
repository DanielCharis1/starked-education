import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Wifi, 
  WifiOff, 
  Download, 
  RefreshCw, 
  AlertCircle,
  CheckCircle2,
  X
} from 'lucide-react';

interface OfflineBannerProps {
  onRetry?: () => void;
  onSyncComplete?: () => void;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({
  onRetry,
  onSyncComplete
}) => {
  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState(0);
  const [showBanner, setShowBanner] = useState(false);
  const [queuedActions, setQueuedActions] = useState(0);

  useEffect(() => {
    const updateOnlineStatus = () => {
      const online = navigator.onLine;
      setIsOnline(online);
      
      if (!online) {
        setShowBanner(true);
        loadQueuedActions();
      } else if (queuedActions > 0) {
        syncOfflineActions();
      }
    };

    const handleOnline = () => updateOnlineStatus();
    const handleOffline = () => updateOnlineStatus();

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    updateOnlineStatus();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [queuedActions]);

  const loadQueuedActions = async () => {
    try {
      const actions = await getQueuedActions();
      setQueuedActions(actions.length);
    } catch (error) {
      console.error('Failed to load queued actions:', error);
    }
  };

  const getQueuedActions = async (): Promise<any[]> => {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('StarkEdOfflineQueue', 1);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const transaction = db.transaction(['actions'], 'readonly');
        const store = transaction.objectStore('actions');
        const getAll = store.getAll();
        
        getAll.onsuccess = () => resolve(getAll.result || []);
        getAll.onerror = () => reject(getAll.error);
      };
    });
  };

  const syncOfflineActions = async () => {
    if (isSyncing) return;
    
    setIsSyncing(true);
    setSyncProgress(0);

    try {
      const actions = await getQueuedActions();
      const totalActions = actions.length;
      
      for (let i = 0; i < actions.length; i++) {
        const action = actions[i];
        
        try {
          const response = await fetch(action.url, action.options);
          
          if (response.ok) {
            await removeQueuedAction(action.id);
            setSyncProgress(((i + 1) / totalActions) * 100);
          }
        } catch (error) {
          console.error('Failed to sync action:', error);
        }
      }

      setQueuedActions(0);
      setShowBanner(false);
      onSyncComplete?.();
    } catch (error) {
      console.error('Sync failed:', error);
    } finally {
      setIsSyncing(false);
    }
  };

  const removeQueuedAction = async (actionId: string): Promise<void> => {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('StarkEdOfflineQueue', 1);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const transaction = db.transaction(['actions'], 'readwrite');
        const store = transaction.objectStore('actions');
        const deleteRequest = store.delete(actionId);
        
        deleteRequest.onsuccess = () => resolve(deleteRequest.result);
        deleteRequest.onerror = () => reject(deleteRequest.error);
      };
    });
  };

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
    } else {
      window.location.reload();
    }
  };

  const handleDismiss = () => {
    setShowBanner(false);
  };

  if (!showBanner) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -100, opacity: 0 }}
        className={`fixed top-0 left-0 right-0 z-50 p-4 ${
          isOnline 
            ? 'bg-green-50 border-b border-green-200' 
            : 'bg-orange-50 border-b border-orange-200'
        }`}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {isOnline ? (
              <Wifi className="w-5 h-5 text-green-600" />
            ) : (
              <WifiOff className="w-5 h-5 text-orange-600" />
            )}
            
            <div className="flex flex-col">
              <span className={`text-sm font-medium ${
                isOnline ? 'text-green-800' : 'text-orange-800'
              }`}>
                {isOnline ? 'Connection Restored' : 'Offline Mode'}
              </span>
              
              {!isOnline && (
                <span className="text-xs text-orange-600">
                  Some features may be limited
                </span>
              )}
              
              {isOnline && queuedActions > 0 && !isSyncing && (
                <span className="text-xs text-green-600">
                  {queuedActions} pending actions
                </span>
              )}
              
              {isSyncing && (
                <div className="flex items-center space-x-2">
                  <span className="text-xs text-green-600">
                    Syncing... {Math.round(syncProgress)}%
                  </span>
                  <div className="w-24 h-1 bg-green-200 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-green-600 transition-all duration-300"
                      style={{ width: `${syncProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {!isOnline && (
              <button
                onClick={handleRetry}
                className="flex items-center space-x-1 px-3 py-1 text-xs font-medium text-orange-700 bg-orange-100 rounded-md hover:bg-orange-200 transition-colors"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Retry</span>
              </button>
            )}
            
            {isOnline && queuedActions > 0 && !isSyncing && (
              <button
                onClick={syncOfflineActions}
                className="flex items-center space-x-1 px-3 py-1 text-xs font-medium text-green-700 bg-green-100 rounded-md hover:bg-green-200 transition-colors"
              >
                <Download className="w-3 h-3" />
                <span>Sync Now</span>
              </button>
            )}
            
            <button
              onClick={handleDismiss}
              className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
