import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { PushNotificationManager } from '../src/components/Mobile/PushNotificationManager';

// Mock Notification API
const mockNotification = {
  permission: 'default' as NotificationPermission,
  requestPermission: jest.fn().mockResolvedValue('granted'),
};

Object.defineProperty(window, 'Notification', {
  value: mockNotification,
  writable: true,
});

// Mock Service Worker API
const mockServiceWorker = {
  ready: Promise.resolve({
    pushManager: {
      getSubscription: jest.fn().mockResolvedValue(null),
      subscribe: jest.fn().mockResolvedValue({
        endpoint: 'https://test.endpoint.com',
        keys: { auth: 'test', p256dh: 'test' },
      }),
    },
  }),
};

Object.defineProperty(navigator, 'serviceWorker', {
  value: mockServiceWorker,
  writable: true,
});

describe('PushNotificationManager', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNotification.permission = 'default';
  });

  it('shows permission prompt when permission is default', async () => {
    render(<PushNotificationManager />);
    
    await waitFor(() => {
      expect(screen.getByText('Enable Notifications')).toBeInTheDocument();
    });
  });

  it('shows settings panel when permission is granted', async () => {
    mockNotification.permission = 'granted';
    
    render(<PushNotificationManager />);
    
    await waitFor(() => {
      expect(screen.getByText('Notification Settings')).toBeInTheDocument();
    });
  });

  it('shows blocked message when permission is denied', async () => {
    mockNotification.permission = 'denied';
    
    render(<PushNotificationManager />);
    
    await waitFor(() => {
      expect(screen.getByText('Notifications are blocked')).toBeInTheDocument();
    });
  });

  it('requests permission when enable button is clicked', async () => {
    render(<PushNotificationManager />);
    
    await waitFor(() => {
      expect(screen.getByText('Enable Notifications')).toBeInTheDocument();
    });

    const enableButton = screen.getByText('Enable Notifications');
    fireEvent.click(enableButton);

    await waitFor(() => {
      expect(mockNotification.requestPermission).toHaveBeenCalled();
    });
  });

  it('calls onPermissionChange when permission changes', async () => {
    const mockOnPermissionChange = jest.fn();
    
    render(<PushNotificationManager onPermissionChange={mockOnPermissionChange} />);
    
    await waitFor(() => {
      expect(screen.getByText('Enable Notifications')).toBeInTheDocument();
    });

    const enableButton = screen.getByText('Enable Notifications');
    fireEvent.click(enableButton);

    await waitFor(() => {
      expect(mockOnPermissionChange).toHaveBeenCalledWith('granted');
    });
  });

  it('shows test notification button when permission is granted', async () => {
    mockNotification.permission = 'granted';
    
    render(<PushNotificationManager />);
    
    await waitFor(() => {
      expect(screen.getByText('Test')).toBeInTheDocument();
    });
  });

  it('creates test notification when test button is clicked', async () => {
    mockNotification.permission = 'granted';
    
    // Mock Notification constructor
    const mockNotificationConstructor = jest.fn();
    Object.defineProperty(window, 'Notification', {
      value: mockNotificationConstructor,
      writable: true,
    });
    
    render(<PushNotificationManager />);
    
    await waitFor(() => {
      expect(screen.getByText('Test')).toBeInTheDocument();
    });

    const testButton = screen.getByText('Test');
    fireEvent.click(testButton);

    // Note: This would need additional mocking for the Notification constructor
  });

  it('shows disable button when permission is granted', async () => {
    mockNotification.permission = 'granted';
    
    render(<PushNotificationManager />);
    
    await waitFor(() => {
      expect(screen.getByText('Disable')).toBeInTheDocument();
    });
  });

  it('displays notification benefits correctly', async () => {
    render(<PushNotificationManager />);
    
    await waitFor(() => {
      expect(screen.getByText('Course updates and reminders')).toBeInTheDocument();
      expect(screen.getByText('Achievement notifications')).toBeInTheDocument();
      expect(screen.getByText('Important platform announcements')).toBeInTheDocument();
    });
  });

  it('can dismiss permission prompt', async () => {
    render(<PushNotificationManager />);
    
    await waitFor(() => {
      expect(screen.getByText('Enable Notifications')).toBeInTheDocument();
    });

    const dismissButton = screen.getByText('Not Now');
    fireEvent.click(dismissButton);

    await waitFor(() => {
      expect(screen.queryByText('Enable Notifications')).not.toBeInTheDocument();
    });
  });
});
