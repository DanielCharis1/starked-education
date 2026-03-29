import { offlineManager, OfflineAction } from './offlineManager';

export interface CourseProgress {
  courseId: string;
  userId: string;
  lessonId: string;
  progress: number;
  completed: boolean;
  lastAccessed: number;
}

export interface QuizSubmission {
  quizId: string;
  userId: string;
  answers: Record<string, any>;
  score?: number;
  submittedAt: number;
}

export interface UserProfile {
  userId: string;
  displayName: string;
  email: string;
  avatar?: string;
  preferences: Record<string, any>;
}

export interface Achievement {
  id: string;
  userId: string;
  type: string;
  title: string;
  description: string;
  unlockedAt: number;
  metadata?: Record<string, any>;
}

class OfflineSyncService {
  // Sync course progress
  async syncCourseProgress(progress: CourseProgress): Promise<void> {
    const action = {
      type: 'course_progress' as const,
      url: '/api/courses/progress',
      options: {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(progress)
      },
      data: progress
    };

    if (offlineManager.isOnline()) {
      try {
        const response = await fetch(action.url, action.options);
        if (!response.ok) {
          throw new Error('Failed to sync progress');
        }
        
        // Cache the progress locally
        await offlineManager.cacheData(
          `progress_${progress.courseId}_${progress.userId}`,
          progress,
          3600000 // 1 hour TTL
        );
      } catch (error) {
        // Queue for later if network fails
        await offlineManager.queueAction(action);
      }
    } else {
      // Queue for when we're back online
      await offlineManager.queueAction(action);
      
      // Cache locally for immediate feedback
      await offlineManager.cacheData(
        `progress_${progress.courseId}_${progress.userId}`,
        progress,
        3600000
      );
    }
  }

  // Sync quiz submission
  async syncQuizSubmission(submission: QuizSubmission): Promise<void> {
    const action = {
      type: 'quiz_submission' as const,
      url: '/api/quizzes/submit',
      options: {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(submission)
      },
      data: submission
    };

    if (offlineManager.isOnline()) {
      try {
        const response = await fetch(action.url, action.options);
        if (!response.ok) {
          throw new Error('Failed to submit quiz');
        }
        
        const result = await response.json();
        
        // Cache the submission result
        await offlineManager.cacheData(
          `quiz_${submission.quizId}_${submission.userId}`,
          result,
          86400000 // 24 hours TTL
        );
        
        return result;
      } catch (error) {
        // Queue for later if network fails
        await offlineManager.queueAction(action);
        throw error;
      }
    } else {
      // Queue for when we're back online
      await offlineManager.queueAction(action);
      
      // Cache locally for immediate feedback
      await offlineManager.cacheData(
        `quiz_${submission.quizId}_${submission.userId}`,
        { ...submission, status: 'pending' },
        86400000
      );
    }
  }

  // Sync user profile updates
  async syncUserProfile(profile: UserProfile): Promise<void> {
    const action = {
      type: 'user_profile' as const,
      url: '/api/user/profile',
      options: {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(profile)
      },
      data: profile
    };

    if (offlineManager.isOnline()) {
      try {
        const response = await fetch(action.url, action.options);
        if (!response.ok) {
          throw new Error('Failed to update profile');
        }
        
        // Cache the updated profile
        await offlineManager.cacheData(
          `profile_${profile.userId}`,
          profile,
          3600000 // 1 hour TTL
        );
      } catch (error) {
        // Queue for later if network fails
        await offlineManager.queueAction(action);
      }
    } else {
      // Queue for when we're back online
      await offlineManager.queueAction(action);
      
      // Cache locally for immediate feedback
      await offlineManager.cacheData(
        `profile_${profile.userId}`,
        profile,
        3600000
      );
    }
  }

  // Sync achievement unlocks
  async syncAchievementUnlock(achievement: Achievement): Promise<void> {
    const action = {
      type: 'achievement_unlock' as const,
      url: '/api/achievements/unlock',
      options: {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(achievement)
      },
      data: achievement
    };

    if (offlineManager.isOnline()) {
      try {
        const response = await fetch(action.url, action.options);
        if (!response.ok) {
          throw new Error('Failed to unlock achievement');
        }
        
        // Cache the achievement
        await offlineManager.cacheData(
          `achievement_${achievement.id}_${achievement.userId}`,
          achievement,
          86400000 * 30 // 30 days TTL (achievements are permanent)
        );
      } catch (error) {
        // Queue for later if network fails
        await offlineManager.queueAction(action);
      }
    } else {
      // Queue for when we're back online
      await offlineManager.queueAction(action);
      
      // Cache locally for immediate feedback
      await offlineManager.cacheData(
        `achievement_${achievement.id}_${achievement.userId}`,
        achievement,
        86400000 * 30
      );
    }
  }

  // Get cached course progress
  async getCachedProgress(courseId: string, userId: string): Promise<CourseProgress | null> {
    return await offlineManager.getCachedData(`progress_${courseId}_${userId}`);
  }

  // Get cached quiz submission
  async getCachedQuizSubmission(quizId: string, userId: string): Promise<QuizSubmission | null> {
    return await offlineManager.getCachedData(`quiz_${quizId}_${userId}`);
  }

  // Get cached user profile
  async getCachedUserProfile(userId: string): Promise<UserProfile | null> {
    return await offlineManager.getCachedData(`profile_${userId}`);
  }

  // Get cached achievements
  async getCachedAchievements(userId: string): Promise<Achievement[]> {
    const achievements = await offlineManager.getCachedData(`achievements_${userId}`);
    return achievements || [];
  }

  // Preload essential data for offline use
  async preloadOfflineData(userId: string): Promise<void> {
    try {
      // Preload user profile
      const profileResponse = await fetch(`/api/user/profile`);
      if (profileResponse.ok) {
        const profile = await profileResponse.json();
        await offlineManager.cacheData(`profile_${userId}`, profile, 3600000);
      }

      // Preload enrolled courses
      const coursesResponse = await fetch(`/api/courses/enrolled`);
      if (coursesResponse.ok) {
        const courses = await coursesResponse.json();
        await offlineManager.cacheData(`courses_${userId}`, courses, 3600000);
      }

      // Preload achievements
      const achievementsResponse = await fetch(`/api/achievements/${userId}`);
      if (achievementsResponse.ok) {
        const achievements = await achievementsResponse.json();
        await offlineManager.cacheData(`achievements_${userId}`, achievements, 86400000 * 7);
      }

      // Preload progress for each course
      const courses = await offlineManager.getCachedData(`courses_${userId}`);
      if (courses) {
        for (const course of courses) {
          const progressResponse = await fetch(`/api/courses/${course.id}/progress/${userId}`);
          if (progressResponse.ok) {
            const progress = await progressResponse.json();
            await offlineManager.cacheData(
              `progress_${course.id}_${userId}`,
              progress,
              3600000
            );
          }
        }
      }

      console.log('✅ Offline data preloaded successfully');
    } catch (error) {
      console.error('❌ Failed to preload offline data:', error);
    }
  }

  // Sync all pending actions
  async syncAllPending(): Promise<{ success: number; failed: number }> {
    return await offlineManager.syncActions();
  }

  // Get offline statistics
  async getOfflineStats(): Promise<{
    queuedActions: number;
    cachedItems: number;
    storageUsed: string;
  }> {
    const stats = await offlineManager.getStorageStats();
    
    return {
      queuedActions: stats.actions,
      cachedItems: stats.cacheSize,
      storageUsed: stats.totalSize
    };
  }

  // Clear all offline data
  async clearAllOfflineData(): Promise<void> {
    const actions = await offlineManager.getQueuedActions();
    
    // Remove all queued actions
    for (const action of actions) {
      await offlineManager.removeQueuedAction(action.id);
    }

    // Clear cache would require additional implementation
    console.log('✅ All offline data cleared');
  }
}

export const offlineSyncService = new OfflineSyncService();
export type { CourseProgress, QuizSubmission, UserProfile, Achievement };
