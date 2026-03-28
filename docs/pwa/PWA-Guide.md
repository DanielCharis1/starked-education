# Progressive Web App (PWA) Documentation

## Overview

StarkEd has been transformed into a mobile-first Progressive Web App (PWA) with comprehensive offline capabilities, push notifications, and native app-like experience.

## Features

### 🚀 Core PWA Features

- **Installable**: Can be installed on all devices (iOS, Android, Desktop)
- **Offline Support**: Core functionality available without internet connection
- **Push Notifications**: Real-time updates for courses, achievements, and platform announcements
- **Background Sync**: Automatic synchronization of offline actions when connection is restored
- **Fast Loading**: <3 second load time on mobile devices
- **Responsive Design**: Optimized for all screen sizes

### 📱 Mobile-First Design

- **Mobile Navigation**: Bottom navigation bar with swipe gestures
- **Touch Optimized**: Large touch targets and gesture support
- **Performance Optimized**: Lazy loading and efficient caching strategies
- **Native Feel**: Smooth animations and transitions

## Architecture

### Service Worker (`/public/sw.js`)

The service worker handles:
- Caching strategies (cache-first, network-first, stale-while-revalidate)
- Background sync for offline actions
- Push notification handling
- Cache management and cleanup

### Offline Storage System

- **IndexedDB**: Stores queued actions and cached data
- **Memory Cache**: Fast access to frequently used data
- **Cache Strategies**: Different strategies for different content types

### Mobile Components

- **OfflineBanner**: Shows connection status and sync progress
- **PWAInstallPrompt**: Guides users through app installation
- **PushNotificationManager**: Handles notification permissions and settings
- **MobileNavigation**: Mobile-optimized navigation with gestures

## Installation

### User Installation

1. **Android/Desktop**: Click install prompt or "Add to Home Screen"
2. **iOS**: Tap Share → "Add to Home Screen"

### Developer Setup

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

## Configuration

### Manifest.json (`/public/manifest.json`)

Key settings:
- Display mode: `standalone`
- Orientation: `portrait-primary`
- Theme color: `#3b82f6`
- Icons: Multiple sizes for all devices

### Service Worker Registration

```javascript
// Register service worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js')
    .then(registration => console.log('SW registered'))
    .catch(error => console.log('SW registration failed'));
}
```

## Offline Capabilities

### Cached Content

- **Static Assets**: CSS, JS, images, icons
- **API Responses**: User profile, courses, achievements
- **Dynamic Content**: Course progress, quiz submissions

### Offline Actions

When offline, user actions are queued:
- Course progress updates
- Quiz submissions
- Profile changes
- Achievement unlocks

### Sync Process

1. User comes back online
2. Service worker detects connection
3. Queued actions are sent to server
4. Local cache is updated
5. User is notified of sync completion

## Push Notifications

### Types of Notifications

- **Course Updates**: New lessons, deadlines
- **Achievement Unlocks**: New badges and milestones
- **Platform Announcements**: Important updates
- **Reminders**: Study reminders and deadlines

### Permission Flow

1. User interacts with app (15+ seconds)
2. Permission prompt appears
3. User grants/denies permission
4. Settings panel becomes available

### Notification Formats

```javascript
// Example notification structure
{
  title: "New Course Available!",
  body: "Check out 'Blockchain Fundamentals' now",
  icon: "/icons/icon-192x192.png",
  badge: "/icons/badge-72x72.png",
  tag: "course-update",
  data: { courseId: "123", type: "course" }
}
```

## Performance Optimization

### Loading Performance

- **Code Splitting**: Lazy load components and routes
- **Image Optimization**: WebP format with fallbacks
- **Compression**: Gzip/Brotli compression
- **CDN**: Static assets served via CDN

### Caching Strategy

| Content Type | Strategy | TTL |
|-------------|----------|-----|
| Static Assets | Cache First | 30 days |
| API Data | Network First | 1 hour |
| User Data | Stale-While-Revalidate | 5 minutes |
| Course Content | Cache First | 24 hours |

### Mobile Performance

- **Touch Response**: <100ms touch response time
- **Smooth Scrolling**: Hardware-accelerated scrolling
- **Efficient Animations**: 60fps animations using CSS transforms
- **Memory Management**: Proper cleanup and garbage collection

## Testing

### PWA Tests

```bash
# Run PWA-specific tests
npm run test:pwa

# Lighthouse audit
npm run test:lighthouse

# Offline functionality tests
npm run test:offline
```

### Test Coverage

- Service worker functionality
- Offline/online transitions
- Push notification handling
- Installation flow
- Mobile navigation gestures

## Browser Support

### Supported Browsers

- **Chrome**: Full support
- **Firefox**: Full support
- **Safari**: Limited support (no background sync)
- **Edge**: Full support
- **Mobile browsers**: Optimized for mobile Chrome and Safari

### Fallbacks

- **No Service Worker**: Graceful degradation to regular web app
- **No IndexedDB**: LocalStorage fallback for basic caching
- **No Push API**: In-app notifications instead of push notifications

## Security Considerations

### Content Security Policy

```javascript
// Example CSP header
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self' https://api.starked-education.com;
```

### HTTPS Requirement

- All PWA features require HTTPS
- Service workers only register on secure origins
- Push notifications require secure context

## Troubleshooting

### Common Issues

1. **App not installing**: Check HTTPS and manifest validity
2. **Offline not working**: Verify service worker registration
3. **Push notifications failing**: Check permission and VAPID keys
4. **Slow loading**: Analyze bundle size and caching

### Debug Tools

- **Chrome DevTools**: Application tab for service worker debugging
- **Firefox DevTools**: Service Worker inspector
- **Safari Web Inspector**: Limited PWA debugging support
- **Lighthouse**: PWA audit and performance analysis

## Future Enhancements

### Planned Features

- **Web Share API**: Share courses and achievements
- **Web Payments**: In-app purchases for premium content
- **Background Fetch**: Preload content for offline use
- **Periodic Background Sync**: Regular data updates

### Performance Targets

- **First Contentful Paint**: <1.5s
- **Largest Contentful Paint**: <2.5s
- **Time to Interactive**: <3s
- **Cumulative Layout Shift**: <0.1

## Contributing

When contributing to PWA features:

1. Test on multiple devices and browsers
2. Verify offline functionality
3. Check service worker updates
4. Update documentation
5. Add appropriate tests

## Resources

- [PWA Best Practices](https://web.dev/pwa-checklist/)
- [Service Worker Cookbook](https://serviceworke.rs/)
- [Web.dev PWA Guide](https://web.dev/progressive-web-apps/)
- [MDN PWA Documentation](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps)
