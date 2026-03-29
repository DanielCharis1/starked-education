import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ThreatDetection } from '../src/components/Security/ThreatDetection';

// Mock fetch
global.fetch = jest.fn();

const mockAlerts = [
  {
    id: '1',
    alertType: 'VULNERABILITY_DETECTED',
    severity: 'CRITICAL',
    sourceContract: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcd',
    description: 'Critical vulnerability detected in contract logic',
    affectedAddresses: ['0x1234567890123456789012345678901234567890'],
    transactionHash: '0xabcdef1234567890abcdef1234567890abcdef1234567890',
    blockNumber: 12345678,
    timestamp: Date.now() - 3600000, // 1 hour ago
    acknowledged: false,
    metadata: { cweId: 'CWE-841', cvssScore: 9.5 }
  },
  {
    id: '2',
    alertType: 'UNAUTHORIZED_ACCESS',
    severity: 'HIGH',
    sourceContract: '0xfedcbafedcbafedcbafedcbafedcbafedcbafedcba',
    description: 'Unauthorized access attempt detected',
    affectedAddresses: ['0x9876543210987654321098765432109876543210'],
    blockNumber: 12345679,
    timestamp: Date.now() - 7200000, // 2 hours ago
    acknowledged: true,
    metadata: { sourceIp: '192.168.1.100' }
  },
  {
    id: '3',
    alertType: 'SUSPICIOUS_ACTIVITY',
    severity: 'MEDIUM',
    sourceContract: '0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef',
    description: 'Suspicious transaction pattern detected',
    affectedAddresses: ['0x1111111111111111111111111111111111111111111'],
    blockNumber: 12345680,
    timestamp: Date.now() - 10800000, // 3 hours ago
    acknowledged: false,
    metadata: { pattern: 'high_frequency_transactions' }
  }
];

const mockStats = {
  totalAlerts: 100,
  criticalAlerts: 5,
  highAlerts: 15,
  mediumAlerts: 30,
  lowAlerts: 25,
  unacknowledgedAlerts: 12,
  averageResponseTime: 45,
  mostActiveSources: [
    { address: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcd', count: 8 },
    { address: '0xfedcbafedcbafedcbafedcbafedcbafedcbafedcba', count: 5 },
    { address: '0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef', count: 3 }
  ],
  recentAlerts: mockAlerts
};

describe('ThreatDetection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock fetch responses
    (fetch as jest.Mock).mockImplementation((url) => {
      if (url.includes('/api/security/alerts')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockAlerts)
        });
      }
      if (url.includes('/api/security/threat-stats')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockStats)
        });
      }
      if (url.includes('/api/security/acknowledge-alert')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ success: true })
        });
      }
      if (url.includes('/api/security/acknowledge-all-alerts')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ success: true })
        });
      }
      return Promise.resolve({
        ok: false,
        status: 404
      });
    });
  });

  it('renders threat detection header', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Threat Detection')).toBeInTheDocument();
      expect(screen.getByText('Real-time security threat monitoring and alerts')).toBeInTheDocument();
    });
  });

  it('displays threat statistics', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Total Alerts')).toBeInTheDocument();
      expect(screen.getByText('100')).toBeInTheDocument();
      expect(screen.getByText('Critical')).toBeInTheDocument();
      expect(screen.getByText('5')).toBeInTheDocument();
      expect(screen.getByText('High')).toBeInTheDocument();
      expect(screen.getByText('15')).toBeInTheDocument();
      expect(screen.getByText('Medium')).toBeInTheDocument();
      expect(screen.getByText('30')).toBeInTheDocument();
      expect(screen.getByText('Low')).toBeInTheDocument();
      expect(screen.getByText('25')).toBeInTheDocument();
      expect(screen.getByText('Unacknowledged')).toBeInTheDocument();
      expect(screen.getByText('12')).toBeInTheDocument();
    });
  });

  it('displays most active sources', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Most Active Sources')).toBeInTheDocument();
      expect(screen.getByText('0xabcdef...abcd')).toBeInTheDocument();
      expect(screen.getByText('8 alerts')).toBeInTheDocument();
      expect(screen.getByText('0xfedcba...dcba')).toBeInTheDocument();
      expect(screen.getByText('5 alerts')).toBeInTheDocument();
      expect(screen.getByText('0xdeadbe...beef')).toBeInTheDocument();
      expect(screen.getByText('3 alerts')).toBeInTheDocument();
    });
  });

  it('displays security alerts', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Security Alert #1')).toBeInTheDocument();
      expect(screen.getByText('Security Alert #2')).toBeInTheDocument();
      expect(screen.getByText('Security Alert #3')).toBeInTheDocument();
      expect(screen.getByText('VULNERABILITY DETECTED')).toBeInTheDocument();
      expect(screen.getByText('UNAUTHORIZED ACCESS')).toBeInTheDocument();
      expect(screen.getByText('SUSPICIOUS ACTIVITY')).toBeInTheDocument();
      expect(screen.getByText('CRITICAL')).toBeInTheDocument();
      expect(screen.getByText('HIGH')).toBeInTheDocument();
      expect(screen.getByText('MEDIUM')).toBeInTheDocument();
      expect(screen.getByText('New')).toBeInTheDocument(); // For unacknowledged
    });
  });

  it('filters alerts by severity', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Security Alert #1')).toBeInTheDocument();
      expect(screen.getByText('Security Alert #2')).toBeInTheDocument();
      expect(screen.getByText('Security Alert #3')).toBeInTheDocument();
    });

    // Filter by critical severity
    const severityFilter = screen.getByLabelText('All Severities');
    fireEvent.change(severityFilter, { target: { value: 'CRITICAL' } });

    await waitFor(() => {
      expect(screen.getByText('Security Alert #1')).toBeInTheDocument();
      expect(screen.queryByText('Security Alert #2')).not.toBeInTheDocument();
      expect(screen.queryByText('Security Alert #3')).not.toBeInTheDocument();
    });
  });

  it('filters alerts by status', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Security Alert #1')).toBeInTheDocument();
      expect(screen.getByText('Security Alert #2')).toBeInTheDocument();
      expect(screen.getByText('Security Alert #3')).toBeInTheDocument();
    });

    // Filter by unacknowledged status
    const statusFilter = screen.getByLabelText('All Statuses');
    fireEvent.change(statusFilter, { target: { value: 'unacknowledged' } });

    await waitFor(() => {
      expect(screen.getByText('Security Alert #1')).toBeInTheDocument();
      expect(screen.queryByText('Security Alert #2')).not.toBeInTheDocument(); // This one is acknowledged
      expect(screen.getByText('Security Alert #3')).toBeInTheDocument();
    });
  });

  it('searches alerts', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Security Alert #1')).toBeInTheDocument();
      expect(screen.getByText('Security Alert #2')).toBeInTheDocument();
      expect(screen.getByText('Security Alert #3')).toBeInTheDocument();
    });

    // Search for "vulnerability"
    const searchInput = screen.getByPlaceholderText('Search alerts...');
    fireEvent.change(searchInput, { target: { value: 'vulnerability' } });

    await waitFor(() => {
      expect(screen.getByText('Security Alert #1')).toBeInTheDocument();
      expect(screen.queryByText('Security Alert #2')).not.toBeInTheDocument();
      expect(screen.queryByText('Security Alert #3')).not.toBeInTheDocument();
    });
  });

  it('acknowledges single alert', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Security Alert #1')).toBeInTheDocument();
    });

    // Click acknowledge button for first alert
    const acknowledgeButton = screen.getByText('Acknowledge');
    fireEvent.click(acknowledgeButton);

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        '/api/security/acknowledge-alert',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            alertId: '1',
            comment: 'Alert acknowledged via dashboard'
          })
        })
      );
    });
  });

  it('acknowledges all alerts', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Acknowledge All (2)')).toBeInTheDocument();
    });

    // Click acknowledge all button
    const acknowledgeAllButton = screen.getByText('Acknowledge All (2)');
    fireEvent.click(acknowledgeAllButton);

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        '/api/security/acknowledge-all-alerts',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            alertIds: ['1', '3'], // Unacknowledged alerts
            comment: 'Bulk acknowledgment via dashboard'
          })
        })
      );
    });
  });

  it('expands alert details', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Security Alert #1')).toBeInTheDocument();
    });

    // Click expand button for first alert
    const expandButtons = screen.getAllByRole('button');
    const firstExpandButton = expandButtons.find(button => 
      button.getAttribute('aria-label')?.includes('expand')
    );
    
    if (firstExpandButton) {
      fireEvent.click(firstExpandButton);
    }

    await waitFor(() => {
      expect(screen.getByText('Transaction Hash:')).toBeInTheDocument();
      expect(screen.getByText('Additional Information:')).toBeInTheDocument();
      expect(screen.getByText('Affected Addresses:')).toBeInTheDocument();
    });
  });

  it('refreshes data', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Threat Detection')).toBeInTheDocument();
    });

    // Click refresh button
    const refreshButton = screen.getByText('Refresh');
    fireEvent.click(refreshButton);

    // Verify fetch was called again
    expect(fetch).toHaveBeenCalledTimes(4); // 2 initial calls + 2 refresh calls
  });

  it('displays loading state', () => {
    // Mock fetch to never resolve
    (fetch as jest.Mock).mockImplementation(() => new Promise(() => {}));
    
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    expect(screen.getByText('Loading threat data...')).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument(); // Loading spinner
  });

  it('displays empty state when no alerts', async () => {
    (fetch as jest.Mock).mockImplementation((url) => {
      if (url.includes('/api/security/alerts')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([])
        });
      }
      if (url.includes('/api/security/threat-stats')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            totalAlerts: 0,
            criticalAlerts: 0,
            highAlerts: 0,
            mediumAlerts: 0,
            lowAlerts: 0,
            unacknowledgedAlerts: 0,
            averageResponseTime: 0,
            mostActiveSources: [],
            recentAlerts: []
          })
        });
      }
      return Promise.resolve({
        ok: false,
        status: 404
      });
    });

    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('No alerts found')).toBeInTheDocument();
      expect(screen.getByText('No security alerts have been detected')).toBeInTheDocument();
    });
  });

  it('displays filtered empty state', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Security Alert #1')).toBeInTheDocument();
    });

    // Search for non-existent term
    const searchInput = screen.getByPlaceholderText('Search alerts...');
    fireEvent.change(searchInput, { target: { value: 'nonexistent' } });

    await waitFor(() => {
      expect(screen.getByText('No alerts found')).toBeInTheDocument();
      expect(screen.getByText('Try adjusting your filters or search terms')).toBeInTheDocument();
    });
  });

  it('formats dates correctly', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      // Check if dates are formatted (should show full date/time)
      const dateElements = screen.getAllByText(/\d{1,2}\/\d{1,2}\/\d{4}, \d{1,2}:\d{2}:\d{2}/);
      expect(dateElements.length).toBeGreaterThan(0);
    });
  });

  it('displays block numbers correctly', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Block: 12345678')).toBeInTheDocument();
      expect(screen.getByText('Block: 12345679')).toBeInTheDocument();
      expect(screen.getByText('Block: 12345680')).toBeInTheDocument();
    });
  });

  it('displays transaction hashes correctly', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      // Expand first alert to see transaction hash
      const expandButtons = screen.getAllByRole('button');
      const firstExpandButton = expandButtons.find(button => 
        button.getAttribute('aria-label')?.includes('expand')
      );
      
      if (firstExpandButton) {
        fireEvent.click(firstExpandButton);
      }
    });

    await waitFor(() => {
      expect(screen.getByText('0xabcdef1234567890abcdef1234567890abcdef1234567890')).toBeInTheDocument();
    });
  });

  it('displays affected addresses correctly', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Affected Addresses:')).toBeInTheDocument();
      expect(screen.getByText('0x123456...7890')).toBeInTheDocument();
      expect(screen.getByText('0x987654...3210')).toBeInTheDocument();
      expect(screen.getByText('0x111111...1111')).toBeInTheDocument();
    });
  });

  it('shows correct acknowledge button states', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      // Unacknowledged alerts should show acknowledge button
      const acknowledgeButtons = screen.getAllByText('Acknowledge');
      expect(acknowledgeButtons.length).toBe(2); // 2 unacknowledged alerts
      
      // Acknowledged alerts should not show acknowledge button
      const firstAlert = screen.getAllByText('Security Alert #1')[0].parentElement;
      const firstAlertButtons = firstAlert?.querySelectorAll('button');
      const firstAlertAcknowledgeButtons = Array.from(firstAlertButtons || []).filter(button => 
        button.textContent === 'Acknowledge'
      );
      expect(firstAlertAcknowledgeButtons?.length).toBe(1); // Should have acknowledge button
    });
  });

  it('handles API errors gracefully', async () => {
    (fetch as jest.Mock).mockImplementation(() => 
      Promise.resolve({
        ok: false,
        status: 500
      })
    );

    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      // Should still render the dashboard structure
      expect(screen.getByText('Threat Detection')).toBeInTheDocument();
      expect(screen.getByText('Real-time security threat monitoring and alerts')).toBeInTheDocument();
    });
  });

  it('displays metadata correctly', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      // Expand first alert to see metadata
      const expandButtons = screen.getAllByRole('button');
      const firstExpandButton = expandButtons.find(button => 
        button.getAttribute('aria-label')?.includes('expand')
      );
      
      if (firstExpandButton) {
        fireEvent.click(firstExpandButton);
      }
    });

    await waitFor(() => {
      expect(screen.getByText('cweId:')).toBeInTheDocument();
      expect(screen.getByText('CWE-841')).toBeInTheDocument();
      expect(screen.getByText('sourceIp:')).toBeInTheDocument();
      expect(screen.getByText('192.168.1.100')).toBeInTheDocument();
      expect(screen.getByText('pattern:')).toBeInTheDocument();
      expect(screen.getByText('high_frequency_transactions')).toBeInTheDocument();
    });
  });

  it('truncates long addresses correctly', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      // Check if addresses are truncated (first 8 + ... + last 8)
      const truncatedAddresses = screen.getAllByText(/0x[a-fA-F0-9]{8}\.\.\.[a-fA-F0-9]{8}/);
      expect(truncatedAddresses.length).toBeGreaterThan(0);
    });
  });

  it('shows acknowledge all button only when there are unacknowledged alerts', async () => {
    render(<ThreatDetection userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      // Should show acknowledge all button with count
      expect(screen.getByText('Acknowledge All (2)')).toBeInTheDocument();
    });

    // Filter by acknowledged alerts
    const statusFilter = screen.getByLabelText('All Statuses');
    fireEvent.change(statusFilter, { target: { value: 'acknowledged' } });

    await waitFor(() => {
      // Should not show acknowledge all button when all are acknowledged
      expect(screen.queryByText('Acknowledge All')).not.toBeInTheDocument();
    });
  });
});
