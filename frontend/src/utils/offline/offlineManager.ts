interface OfflineAction {
  id: string;
  type: 'course_progress' | 'quiz_submission' | 'user_profile' | 'achievement_unlock';
  url: string;
  options: RequestInit;
  timestamp: number;
  data?: any;
}

interface OfflineStorage {
  actions: OfflineAction[];
  cache: Map<string, any>;
}

class OfflineManager {
  private dbName = 'StarkEdOfflineDB';
  private version = 1;
  private db: IDBDatabase | null = null;
  private cache = new Map<string, any>();

  constructor() {
    this.initDB();
  }

  private async initDB(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        
        // Create object stores
        if (!db.objectStoreNames.contains('actions')) {
          const actionStore = db.createObjectStore('actions', { keyPath: 'id' });
          actionStore.createIndex('type', 'type', { unique: false });
          actionStore.createIndex('timestamp', 'timestamp', { unique: false });
        }

        if (!db.objectStoreNames.contains('cache')) {
          const cacheStore = db.createObjectStore('cache', { keyPath: 'key' });
          cacheStore.createIndex('expiry', 'expiry', { unique: false });
        }
      };
    });
  }

  // Queue an action for when we're back online
  async queueAction(action: Omit<OfflineAction, 'id' | 'timestamp'>): Promise<string> {
    if (!this.db) await this.initDB();

    const id = this.generateId();
    const timestamp = Date.now();

    const fullAction: OfflineAction = {
      ...action,
      id,
      timestamp
    };

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['actions'], 'readwrite');
      const store = transaction.objectStore('actions');
      const request = store.add(fullAction);

      request.onsuccess = () => resolve(id);
      request.onerror = () => reject(request.error);
    });
  }

  // Get all queued actions
  async getQueuedActions(): Promise<OfflineAction[]> {
    if (!this.db) await this.initDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['actions'], 'readonly');
      const store = transaction.objectStore('actions');
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  // Remove a queued action after successful sync
  async removeQueuedAction(id: string): Promise<void> {
    if (!this.db) await this.initDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['actions'], 'readwrite');
      const store = transaction.objectStore('actions');
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  // Cache data for offline use
  async cacheData(key: string, data: any, ttl: number = 3600000): Promise<void> {
    if (!this.db) await this.initDB();

    const expiry = Date.now() + ttl;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['cache'], 'readwrite');
      const store = transaction.objectStore('cache');
      const request = store.add({ key, data, expiry });

      request.onsuccess = () => {
        this.cache.set(key, data);
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
  }

  // Get cached data
  async getCachedData(key: string): Promise<any | null> {
    // Check memory cache first
    if (this.cache.has(key)) {
      return this.cache.get(key);
    }

    if (!this.db) await this.initDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['cache'], 'readonly');
      const store = transaction.objectStore('cache');
      const request = store.get(key);

      request.onsuccess = () => {
        const result = request.result;
        
        if (result && result.expiry > Date.now()) {
          this.cache.set(key, result.data);
          resolve(result.data);
        } else {
          // Remove expired cache
          if (result) {
            this.removeCachedData(key);
          }
          resolve(null);
        }
      };
      request.onerror = () => reject(request.error);
    });
  }

  // Remove cached data
  async removeCachedData(key: string): Promise<void> {
    if (!this.db) await this.initDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['cache'], 'readwrite');
      const store = transaction.objectStore('cache');
      const request = store.delete(key);

      request.onsuccess = () => {
        this.cache.delete(key);
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
  }

  // Clear expired cache entries
  async clearExpiredCache(): Promise<void> {
    if (!this.db) await this.initDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['cache'], 'readwrite');
      const store = transaction.objectStore('cache');
      const index = store.index('expiry');
      const request = index.openCursor(IDBKeyRange.upperBound(Date.now()));

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        } else {
          resolve();
        }
      };
      request.onerror = () => reject(request.error);
    });
  }

  // Sync queued actions with server
  async syncActions(): Promise<{ success: number; failed: number }> {
    const actions = await this.getQueuedActions();
    let success = 0;
    let failed = 0;

    for (const action of actions) {
      try {
        const response = await fetch(action.url, action.options);
        
        if (response.ok) {
          await this.removeQueuedAction(action.id);
          success++;
        } else {
          failed++;
        }
      } catch (error) {
        console.error('Failed to sync action:', action.id, error);
        failed++;
      }
    }

    return { success, failed };
  }

  // Get storage usage statistics
  async getStorageStats(): Promise<{
    actions: number;
    cacheSize: number;
    totalSize: string;
  }> {
    if (!this.db) await this.initDB();

    const [actions, cacheSize] = await Promise.all([
      this.getQueuedActions().then(actions => actions.length),
      this.estimateCacheSize()
    ]);

    const totalSize = this.formatBytes(cacheSize + (actions * 500)); // Rough estimate

    return {
      actions,
      cacheSize,
      totalSize
    };
  }

  // Estimate cache size
  private async estimateCacheSize(): Promise<number> {
    return new Promise((resolve) => {
      if ('storage' in navigator && 'estimate' in navigator.storage) {
        navigator.storage.estimate().then((estimate) => {
          resolve(estimate.usage || 0);
        });
      } else {
        resolve(0);
      }
    });
  }

  // Format bytes to human readable format
  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  // Generate unique ID
  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  // Check if online
  isOnline(): boolean {
    return navigator.onLine;
  }

  // Listen for online/offline events
  onConnectionChange(callback: (online: boolean) => void): () => void {
    const handleOnline = () => callback(true);
    const handleOffline = () => callback(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }
}

export const offlineManager = new OfflineManager();
export type { OfflineAction };
