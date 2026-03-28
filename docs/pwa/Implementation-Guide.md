# PWA Implementation Guide

## Setup Instructions

This guide walks through implementing the PWA features for StarkEd.

### 1. Service Worker Setup

The service worker is already implemented in `/public/sw.js`. Key features:

```javascript
// Cache strategies
const CACHE_STRATEGIES = {
  CACHE_FIRST: 'cache-first',
  NETWORK_FIRST: 'network-first', 
  STALE_WHILE_REVALIDATE: 'stale-while-revalidate'
};

// Install event - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE_NAME).then(cache => {
      return cache.addAll(STATIC_URLS);
    })
  );
});
```

### 2. Manifest Configuration

Update `/public/manifest.json` with your app details:

```json
{
  "name": "StarkEd - Decentralized Learning Platform",
  "short_name": "StarkEd",
  "display": "standalone",
  "theme_color": "#3b82f6",
  "background_color": "#ffffff",
  "orientation": "portrait-primary"
}
```

### 3. Mobile Components Integration

Add the mobile components to your app:

```tsx
// In your main layout component
import { OfflineBanner } from '../components/Mobile/OfflineBanner';
import { PWAInstallPrompt } from '../components/Mobile/PWAInstallPrompt';
import { PushNotificationManager } from '../components/Mobile/PushNotificationManager';
import { MobileNavigation } from '../components/Mobile/MobileNavigation';

export default function Layout({ children }) {
  return (
    <div className="min-h-screen">
      <OfflineBanner />
      <PWAInstallPrompt />
      <main>{children}</main>
      <MobileNavigation />
      <PushNotificationManager />
    </div>
  );
}
```

### 4. Offline Sync Integration

Use the offline sync hooks in your components:

```tsx
import { useOfflineSync, useOfflineCourseProgress } from '../utils/offline/useOfflineSync';

function CourseProgress({ courseId, userId }) {
  const { isOnline, sync } = useOfflineSync();
  const { progress, saveProgress, isSaving } = useOfflineCourseProgress(courseId, userId);

  const handleProgressUpdate = async (newProgress) => {
    await saveProgress(newProgress);
    
    if (isOnline) {
      await sync();
    }
  };

  return (
    <div>
      <p>Status: {isOnline ? 'Online' : 'Offline'}</p>
      <button onClick={() => handleProgressUpdate(50)}>
        Update Progress {isSaving && '(Saving...)'}
      </button>
    </div>
  );
}
```

### 5. Service Worker Registration

Register the service worker in your app:

```javascript
// In _app.js or main entry point
useEffect(() => {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js')
      .then(registration => {
        console.log('SW registered:', registration);
        
        // Check for updates
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                // New version available
                if (confirm('New version available! Reload to update?')) {
                  window.location.reload();
                }
              }
            });
          }
        });
      })
      .catch(error => {
        console.log('SW registration failed:', error);
      });
  }
}, []);
```

### 6. Push Notification Setup

Set up VAPID keys for push notifications:

```javascript
// In your backend
const webpush = require('web-push');

webpush.setVAPIDDetails(
  'mailto:your-email@starked-education.com',
  'YOUR_VAPID_PUBLIC_KEY',
  'YOUR_VAPID_PRIVATE_KEY'
);

// Endpoint to subscribe users
app.post('/api/push/subscribe', (req, res) => {
  const subscription = req.body;
  // Store subscription in database
});
```

### 7. Testing PWA Features

#### Lighthouse Audit

```bash
# Install Lighthouse CLI
npm install -g lighthouse

# Run PWA audit
lighthouse https://your-app.com --view --categories=pwa
```

#### Manual Testing Checklist

- [ ] Install prompt appears on mobile
- [ ] App installs successfully
- [ ] Offline mode works for core features
- [ ] Push notifications function
- [ ] Background sync works
- [ ] Cache updates correctly
- [ ] Mobile navigation is responsive

### 8. Performance Optimization

#### Bundle Analysis

```bash
# Analyze bundle size
npm run build -- --analyze

# Check for unused dependencies
npm uninstall unused-package
```

#### Image Optimization

```javascript
// Next.js Image component usage
import Image from 'next/image';

<Image
  src="/course-thumbnail.jpg"
  alt="Course thumbnail"
  width={300}
  height={200}
  priority // Important for above-fold images
/>
```

### 9. Deployment Considerations

#### HTTPS Setup

Ensure your site is served over HTTPS:

```nginx
# Nginx configuration
server {
    listen 443 ssl;
    server_name your-app.com;
    
    ssl_certificate /path/to/certificate.crt;
    ssl_certificate_key /path/to/private.key;
    
    location / {
        # Your app configuration
    }
}
```

#### Cache Headers

```javascript
// Add cache headers for static assets
app.use(express.static('public', {
  maxAge: '1y',
  etag: true,
  lastModified: true
}));
```

### 10. Monitoring and Analytics

Track PWA metrics:

```javascript
// Track PWA installation
window.addEventListener('appinstalled', () => {
  analytics.track('pwa_installed');
});

// Track offline usage
window.addEventListener('offline', () => {
  analytics.track('offline_mode_entered');
});
```

## Troubleshooting

### Service Worker Issues

1. **Clear cache**: Use Chrome DevTools > Application > Storage > Clear storage
2. **Unregister SW**: DevTools > Application > Service Workers > Unregister
3. **Hard refresh**: Ctrl+Shift+R (or Cmd+Shift+R on Mac)

### Manifest Issues

1. **Validate manifest**: Use [Manifest Validator](https://manifest-validator.appspot.com/)
2. **Check HTTPS**: Ensure serving over HTTPS
3. **Verify paths**: Make sure icon paths are correct

### Push Notification Issues

1. **Check permissions**: DevTools > Application > Notifications
2. **Verify VAPID keys**: Ensure keys are correctly configured
3. **Test subscription**: Check if subscription object is valid

## Best Practices

### Performance

- Lazy load components
- Optimize images
- Minimize JavaScript bundle
- Use efficient caching strategies

### User Experience

- Provide clear offline indicators
- Show sync progress
- Graceful degradation
- Responsive design

### Security

- Use HTTPS
- Implement CSP headers
- Validate push subscriptions
- Secure API endpoints

## Resources

- [PWA Checklist](https://web.dev/pwa-checklist/)
- [Service Worker Patterns](https://developers.google.com/web/fundamentals/primers/service-workers/)
- [Push API Guide](https://web.dev/push-notifications/)
- [Offline Cookbook](https://developers.google.com/web/fundamentals/instant-and-offline/offline-cookbook/)
