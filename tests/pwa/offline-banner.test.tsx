import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { OfflineBanner } from '../src/components/Mobile/OfflineBanner';

// Mock IndexedDB
const mockIndexedDB = {
  open: jest.fn(() => ({
    onsuccess: jest.fn(),
    onerror: jest.fn(),
    result: {
      transaction: jest.fn(() => ({
        objectStore: jest.fn(() => ({
          getAll: jest.fn(() => ({
            onsuccess: jest.fn((event) => {
              event.target.result = [];
            }),
            onerror: jest.fn(),
          })),
        })),
      })),
    },
  })),
};

// Mock navigator
Object.defineProperty(window, 'navigator', {
  value: {
    onLine: true,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  },
  writable: true,
});

// Mock IndexedDB global
Object.defineProperty(window, 'indexedDB', {
  value: mockIndexedDB,
  writable: true,
});

describe('OfflineBanner', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders when offline', () => {
    Object.defineProperty(window.navigator, 'onLine', {
      value: false,
      writable: true,
    });

    render(<OfflineBanner />);
    
    expect(screen.getByText('Offline Mode')).toBeInTheDocument();
    expect(screen.getByText('Some features may be limited')).toBeInTheDocument();
  });

  it('shows connection restored message when online', () => {
    Object.defineProperty(window.navigator, 'onLine', {
      value: true,
      writable: true,
    });

    render(<OfflineBanner />);
    
    expect(screen.getByText('Connection Restored')).toBeInTheDocument();
  });

  it('shows retry button when offline', () => {
    Object.defineProperty(window.navigator, 'onLine', {
      value: false,
      writable: true,
    });

    render(<OfflineBanner />);
    
    const retryButton = screen.getByText('Retry');
    expect(retryButton).toBeInTheDocument();
  });

  it('calls onRetry when retry button is clicked', () => {
    Object.defineProperty(window.navigator, 'onLine', {
      value: false,
      writable: true,
    });

    const mockOnRetry = jest.fn();
    render(<OfflineBanner onRetry={mockOnRetry} />);
    
    const retryButton = screen.getByText('Retry');
    fireEvent.click(retryButton);
    
    expect(mockOnRetry).toHaveBeenCalled();
  });

  it('shows sync button when online with pending actions', async () => {
    Object.defineProperty(window.navigator, 'onLine', {
      value: true,
      writable: true,
    });

    // Mock queued actions
    const mockGetAll = jest.fn((event) => {
      event.target.result = [{ id: '1', type: 'course_progress' }];
    });

    mockIndexedDB.open.mockReturnValue({
      onsuccess: jest.fn((event) => {
        event.target.result = {
          transaction: jest.fn(() => ({
            objectStore: jest.fn(() => ({
              getAll: mockGetAll,
            })),
          })),
        };
      }),
      onerror: jest.fn(),
    });

    render(<OfflineBanner />);
    
    await waitFor(() => {
      expect(screen.getByText('Sync Now')).toBeInTheDocument();
    });
  });

  it('can be dismissed', () => {
    Object.defineProperty(window.navigator, 'onLine', {
      value: false,
      writable: true,
    });

    render(<OfflineBanner />);
    
    const dismissButton = screen.getByRole('button', { name: /dismiss/i });
    fireEvent.click(dismissButton);
    
    // Banner should be removed from DOM
    expect(screen.queryByText('Offline Mode')).not.toBeInTheDocument();
  });
});
