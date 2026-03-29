import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PWAInstallPrompt } from '../src/components/Mobile/PWAInstallPrompt';

// Mock navigator.standalone and matchMedia
Object.defineProperty(window.navigator, 'standalone', {
  value: false,
  writable: true,
});

Object.defineProperty(window, 'matchMedia', {
  value: jest.fn(() => ({
    matches: false,
    addListener: jest.fn(),
    removeListener: jest.fn(),
  })),
  writable: true,
});

// Mock sessionStorage
const sessionStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'sessionStorage', {
  value: sessionStorageMock,
  writable: true,
});

describe('PWAInstallPrompt', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    sessionStorageMock.getItem.mockReturnValue(null);
  });

  it('renders install prompt when not installed', () => {
    render(<PWAInstallPrompt />);
    
    expect(screen.getByText('Install StarkEd App')).toBeInTheDocument();
    expect(screen.getByText('Install our app for a faster, offline-capable experience')).toBeInTheDocument();
  });

  it('shows iOS instructions on iOS devices', () => {
    // Mock iOS device
    Object.defineProperty(window.navigator, 'userAgent', {
      value: 'iPhone',
      writable: true,
    });

    render(<PWAInstallPrompt />);
    
    expect(screen.getByText('Install Instructions')).toBeInTheDocument();
  });

  it('shows install button on non-iOS devices', () => {
    // Mock Android device
    Object.defineProperty(window.navigator, 'userAgent', {
      value: 'Android',
      writable: true,
    });

    render(<PWAInstallPrompt />);
    
    expect(screen.getByText('Install App')).toBeInTheDocument();
  });

  it('does not render when app is already installed', () => {
    // Mock standalone mode
    Object.defineProperty(window.navigator, 'standalone', {
      value: true,
      writable: true,
    });

    render(<PWAInstallPrompt />);
    
    expect(screen.queryByText('Install StarkEd App')).not.toBeInTheDocument();
  });

  it('does not render when dismissed in current session', () => {
    sessionStorageMock.getItem.mockReturnValue('true');

    render(<PWAInstallPrompt />);
    
    expect(screen.queryByText('Install StarkEd App')).not.toBeInTheDocument();
  });

  it('calls onInstall when app is installed', async () => {
    const mockOnInstall = jest.fn();
    
    // Mock beforeinstallprompt event
    const mockDeferredPrompt = {
      prompt: jest.fn().mockResolvedValue({ outcome: 'accepted' }),
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    };

    render(<PWAInstallPrompt onInstall={mockOnInstall} />);
    
    // Simulate beforeinstallprompt event
    fireEvent(window, new Event('beforeinstallprompt'));
    
    await waitFor(() => {
      expect(screen.getByText('Install App')).toBeInTheDocument();
    });

    // Click install button
    fireEvent.click(screen.getByText('Install App'));
    
    await waitFor(() => {
      expect(mockDeferredPrompt.prompt).toHaveBeenCalled();
      expect(mockOnInstall).toHaveBeenCalled();
    });
  });

  it('calls onDismiss when prompt is dismissed', () => {
    const mockOnDismiss = jest.fn();

    render(<PWAInstallPrompt onDismiss={mockOnDismiss} />);
    
    const dismissButton = screen.getByRole('button', { name: /dismiss/i });
    fireEvent.click(dismissButton);
    
    expect(mockOnDismiss).toHaveBeenCalled();
    expect(sessionStorageMock.setItem).toHaveBeenCalledWith('pwa-prompt-dismissed', 'true');
  });

  it('shows benefits correctly', () => {
    render(<PWAInstallPrompt />);
    
    expect(screen.getByText('Fast')).toBeInTheDocument();
    expect(screen.getByText('Offline')).toBeInTheDocument();
    expect(screen.getByText('Notifications')).toBeInTheDocument();
  });
});
