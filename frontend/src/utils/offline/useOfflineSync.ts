import { useState, useEffect, useCallback } from 'react';
import { offlineManager } from './offlineManager';
import { offlineSyncService } from './offlineSync';

export interface UseOfflineSyncReturn {
  isOnline: boolean;
  queuedActions: number;
  syncProgress: number;
  isSyncing: boolean;
  lastSyncTime: number | null;
  sync: () => Promise<void>;
  preloadData: (userId: string) => Promise<void>;
  clearOfflineData: () => Promise<void>;
  getStats: () => Promise<{
    queuedActions: number;
    cachedItems: number;
    storageUsed: string;
  }>;
}

export const useOfflineSync = (): UseOfflineSyncReturn => {
  const [isOnline, setIsOnline] = useState(true);
  const [queuedActions, setQueuedActions] = useState(0);
  const [syncProgress, setSyncProgress] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<number | null>(null);

  // Update online status
  useEffect(() => {
    const updateOnlineStatus = () => {
      setIsOnline(navigator.onLine);
    };

    updateOnlineStatus();

    const unsubscribe = offlineManager.onConnectionChange(updateOnlineStatus);
    
    return unsubscribe;
  }, []);

  // Update queued actions count
  useEffect(() => {
    const updateQueuedActions = async () => {
      const actions = await offlineManager.getQueuedActions();
      setQueuedActions(actions.length);
    };

    updateQueuedActions();

    // Update every 30 seconds
    const interval = setInterval(updateQueuedActions, 30000);
    
    return () => clearInterval(interval);
  }, []);

  // Auto-sync when coming back online
  useEffect(() => {
    if (isOnline && queuedActions > 0 && !isSyncing) {
      sync();
    }
  }, [isOnline, queuedActions]);

  const sync = useCallback(async () => {
    if (isSyncing) return;
    
    setIsSyncing(true);
    setSyncProgress(0);

    try {
      const actions = await offlineManager.getQueuedActions();
      const totalActions = actions.length;
      
      for (let i = 0; i < actions.length; i++) {
        const action = actions[i];
        
        try {
          const response = await fetch(action.url, action.options);
          
          if (response.ok) {
            await offlineManager.removeQueuedAction(action.id);
            setSyncProgress(((i + 1) / totalActions) * 100);
          }
        } catch (error) {
          console.error('Failed to sync action:', action.id, error);
        }
      }

      setLastSyncTime(Date.now());
      
      // Update queued actions count
      const remainingActions = await offlineManager.getQueuedActions();
      setQueuedActions(remainingActions.length);
      
    } catch (error) {
      console.error('Sync failed:', error);
    } finally {
      setIsSyncing(false);
      setSyncProgress(0);
    }
  }, [isSyncing]);

  const preloadData = useCallback(async (userId: string) => {
    await offlineSyncService.preloadOfflineData(userId);
  }, []);

  const clearOfflineData = useCallback(async () => {
    await offlineSyncService.clearAllOfflineData();
    setQueuedActions(0);
  }, []);

  const getStats = useCallback(async () => {
    return await offlineSyncService.getOfflineStats();
  }, []);

  return {
    isOnline,
    queuedActions,
    syncProgress,
    isSyncing,
    lastSyncTime,
    sync,
    preloadData,
    clearOfflineData,
    getStats
  };
};

// Hook for managing course progress offline
export const useOfflineCourseProgress = (courseId: string, userId: string) => {
  const [progress, setProgress] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<number | null>(null);

  useEffect(() => {
    loadProgress();
  }, [courseId, userId]);

  const loadProgress = async () => {
    try {
      // Try to get cached progress first
      const cachedProgress = await offlineSyncService.getCachedProgress(courseId, userId);
      if (cachedProgress) {
        setProgress(cachedProgress);
      }

      // Try to fetch fresh data if online
      if (navigator.onLine) {
        const response = await fetch(`/api/courses/${courseId}/progress/${userId}`);
        if (response.ok) {
          const freshProgress = await response.json();
          setProgress(freshProgress);
          await offlineSyncService.syncCourseProgress(freshProgress);
        }
      }
    } catch (error) {
      console.error('Failed to load progress:', error);
    }
  };

  const saveProgress = async (newProgress: any) => {
    setIsSaving(true);
    
    try {
      const progressData = {
        courseId,
        userId,
        ...newProgress,
        lastAccessed: Date.now()
      };

      await offlineSyncService.syncCourseProgress(progressData);
      setProgress(progressData);
      setLastSaved(Date.now());
    } catch (error) {
      console.error('Failed to save progress:', error);
    } finally {
      setIsSaving(false);
    }
  };

  return {
    progress,
    isSaving,
    lastSaved,
    saveProgress,
    refresh: loadProgress
  };
};

// Hook for managing quiz submissions offline
export const useOfflineQuiz = (quizId: string, userId: string) => {
  const [submission, setSubmission] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasPendingSubmission, setHasPendingSubmission] = useState(false);

  useEffect(() => {
    loadSubmission();
  }, [quizId, userId]);

  const loadSubmission = async () => {
    try {
      const cachedSubmission = await offlineSyncService.getCachedQuizSubmission(quizId, userId);
      if (cachedSubmission) {
        setSubmission(cachedSubmission);
        setHasPendingSubmission(cachedSubmission.status === 'pending');
      }
    } catch (error) {
      console.error('Failed to load submission:', error);
    }
  };

  const submitQuiz = async (answers: Record<string, any>) => {
    setIsSubmitting(true);
    
    try {
      const submissionData = {
        quizId,
        userId,
        answers,
        submittedAt: Date.now()
      };

      await offlineSyncService.syncQuizSubmission(submissionData);
      setSubmission(submissionData);
      setHasPendingSubmission(!navigator.onLine);
    } catch (error) {
      console.error('Failed to submit quiz:', error);
      throw error;
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    submission,
    isSubmitting,
    hasPendingSubmission,
    submitQuiz,
    refresh: loadSubmission
  };
};

// Hook for managing user profile offline
export const useOfflineProfile = (userId: string) => {
  const [profile, setProfile] = useState<any>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    loadProfile();
  }, [userId]);

  const loadProfile = async () => {
    try {
      const cachedProfile = await offlineSyncService.getCachedUserProfile(userId);
      if (cachedProfile) {
        setProfile(cachedProfile);
      }

      if (navigator.onLine) {
        const response = await fetch(`/api/user/profile`);
        if (response.ok) {
          const freshProfile = await response.json();
          setProfile(freshProfile);
          await offlineSyncService.syncUserProfile(freshProfile);
        }
      }
    } catch (error) {
      console.error('Failed to load profile:', error);
    }
  };

  const updateProfile = async (updates: Partial<any>) => {
    setIsUpdating(true);
    
    try {
      const updatedProfile = { ...profile, ...updates };
      await offlineSyncService.syncUserProfile(updatedProfile);
      setProfile(updatedProfile);
    } catch (error) {
      console.error('Failed to update profile:', error);
      throw error;
    } finally {
      setIsUpdating(false);
    }
  };

  return {
    profile,
    isUpdating,
    updateProfile,
    refresh: loadProfile
  };
};
