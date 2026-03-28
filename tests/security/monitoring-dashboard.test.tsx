import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MonitoringDashboard } from '../src/components/Security/MonitoringDashboard';

// Mock fetch
global.fetch = jest.fn();

const mockScans = [
  {
    id: '1',
    scannerAddress: '0x1234567890123456789012345678901234567890',
    targetContract: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcd',
    scanType: 'FULL_AUDIT',
    vulnerabilitiesFound: [
      {
        id: 'vuln-1',
        title: 'Reentrancy Vulnerability',
        description: 'The contract is vulnerable to reentrancy attacks.',
        severity: 'HIGH',
        confidence: 95,
        location: 'withdraw function',
        recommendation: 'Implement reentrancy protection',
        cweId: 'CWE-841',
        cvssScore: 8.5
      },
      {
        id: 'vuln-2',
        title: 'Integer Overflow',
        description: 'Potential integer overflow in arithmetic operations.',
        severity: 'CRITICAL',
        confidence: 90,
        location: 'mint function',
        recommendation: 'Add proper overflow checks',
        cweId: 'CWE-190',
        cvssScore: 9.2
      }
    ],
    scanTimestamp: Date.now() - 3600000, // 1 hour ago
    scanDuration: 120, // 2 minutes
    gasUsed: 250000,
    status: 'COMPLETED',
    metadata: { scannerVersion: '1.0.0' }
  },
  {
    id: '2',
    scannerAddress: '0x9876543210987654321098765432109876543210',
    targetContract: '0xfedcbafedcbafedcbafedcbafedcbafedcbafedcba',
    scanType: 'QUICK_SCAN',
    vulnerabilitiesFound: [
      {
        id: 'vuln-3',
        title: 'Access Control Issue',
        description: 'Missing access control on sensitive functions.',
        severity: 'MEDIUM',
        confidence: 85,
        location: 'admin function',
        recommendation: 'Add proper access control modifiers',
        cweId: 'CWE-284',
        cvssScore: 6.5
      }
    ],
    scanTimestamp: Date.now() - 7200000, // 2 hours ago
    scanDuration: 45, // 45 seconds
    gasUsed: 150000,
    status: 'IN_PROGRESS',
    metadata: { scannerVersion: '1.0.0' }
  },
  {
    id: '3',
    scannerAddress: '0x1234567890123456789012345678901234567890',
    targetContract: '0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef',
    scanType: 'CUSTOM',
    vulnerabilitiesFound: [],
    scanTimestamp: Date.now() - 1800000, // 30 minutes ago
    scanDuration: 0,
    gasUsed: 0,
    status: 'PENDING',
    metadata: { scannerVersion: '1.0.0' }
  }
];

const mockStats = {
  totalScans: 50,
  activeScans: 3,
  completedScans: 45,
  failedScans: 2,
  totalVulnerabilitiesFound: 25,
  averageScanDuration: 90,
  totalGasUsed: 5000000,
  criticalVulnerabilities: 5,
  highVulnerabilities: 8,
  mediumVulnerabilities: 10,
  lowVulnerabilities: 2
};

describe('MonitoringDashboard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock fetch responses
    (fetch as jest.Mock).mockImplementation((url) => {
      if (url.includes('/api/security/scans')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockScans)
        });
      }
      if (url.includes('/api/security/monitoring-stats')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockStats)
        });
      }
      return Promise.resolve({
        ok: false,
        status: 404
      });
    });
  });

  it('renders monitoring dashboard header', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Continuous Monitoring')).toBeInTheDocument();
      expect(screen.getByText('Real-time security scanning and monitoring')).toBeInTheDocument();
    });
  });

  it('displays monitoring statistics', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Total Scans')).toBeInTheDocument();
      expect(screen.getByText('50')).toBeInTheDocument();
      expect(screen.getByText('Active Scans')).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument();
      expect(screen.getByText('Vulnerabilities')).toBeInTheDocument();
      expect(screen.getByText('25')).toBeInTheDocument();
      expect(screen.getByText('Avg Duration')).toBeInTheDocument();
      expect(screen.getByText('1m 30s')).toBeInTheDocument();
    });
  });

  it('displays vulnerability breakdown', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Vulnerability Breakdown')).toBeInTheDocument();
      expect(screen.getByText('Critical')).toBeInTheDocument();
      expect(screen.getByText('5')).toBeInTheDocument();
      expect(screen.getByText('High')).toBeInTheDocument();
      expect(screen.getByText('8')).toBeInTheDocument();
      expect(screen.getByText('Medium')).toBeInTheDocument();
      expect(screen.getByText('10')).toBeInTheDocument();
      expect(screen.getByText('Low')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
    });
  });

  it('displays scan results', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Scan #1')).toBeInTheDocument();
      expect(screen.getByText('Scan #2')).toBeInTheDocument();
      expect(screen.getByText('Scan #3')).toBeInTheDocument();
      expect(screen.getByText('FULL AUDIT')).toBeInTheDocument();
      expect(screen.getByText('QUICK SCAN')).toBeInTheDocument();
      expect(screen.getByText('CUSTOM')).toBeInTheDocument();
      expect(screen.getByText('COMPLETED')).toBeInTheDocument();
      expect(screen.getByText('IN PROGRESS')).toBeInTheDocument();
      expect(screen.getByText('PENDING')).toBeInTheDocument();
    });
  });

  it('displays vulnerability counts per scan', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('2 vulnerabilities found')).toBeInTheDocument();
      expect(screen.getByText('1 vulnerabilities found')).toBeInTheDocument();
      expect(screen.getByText('0 vulnerabilities found')).toBeInTheDocument();
    });
  });

  it('filters scans by status', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Scan #1')).toBeInTheDocument();
      expect(screen.getByText('Scan #2')).toBeInTheDocument();
      expect(screen.getByText('Scan #3')).toBeInTheDocument();
    });

    // Filter by completed status
    const statusFilter = screen.getByLabelText('All Statuses');
    fireEvent.change(statusFilter, { target: { value: 'COMPLETED' } });

    await waitFor(() => {
      expect(screen.getByText('Scan #1')).toBeInTheDocument();
      expect(screen.queryByText('Scan #2')).not.toBeInTheDocument();
      expect(screen.queryByText('Scan #3')).not.toBeInTheDocument();
    });
  });

  it('filters scans by type', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Scan #1')).toBeInTheDocument();
      expect(screen.getByText('Scan #2')).toBeInTheDocument();
      expect(screen.getByText('Scan #3')).toBeInTheDocument();
    });

    // Filter by full audit type
    const typeFilter = screen.getByLabelText('All Types');
    fireEvent.change(typeFilter, { target: { value: 'FULL_AUDIT' } });

    await waitFor(() => {
      expect(screen.getByText('Scan #1')).toBeInTheDocument();
      expect(screen.queryByText('Scan #2')).not.toBeInTheDocument();
      expect(screen.queryByText('Scan #3')).not.toBeInTheDocument();
    });
  });

  it('searches scans', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Scan #1')).toBeInTheDocument();
      expect(screen.getByText('Scan #2')).toBeInTheDocument();
      expect(screen.getByText('Scan #3')).toBeInTheDocument();
    });

    // Search for specific contract
    const searchInput = screen.getByPlaceholderText('Search scans...');
    fireEvent.change(searchInput, { target: { value: '0xabcdef' } });

    await waitFor(() => {
      expect(screen.getByText('Scan #1')).toBeInTheDocument();
      expect(screen.queryByText('Scan #2')).not.toBeInTheDocument();
      expect(screen.queryByText('Scan #3')).not.toBeInTheDocument();
    });
  });

  it('expands scan details', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Scan #1')).toBeInTheDocument();
    });

    // Click expand button for first scan
    const expandButtons = screen.getAllByRole('button');
    const firstExpandButton = expandButtons.find(button => 
      button.getAttribute('aria-label')?.includes('expand')
    );
    
    if (firstExpandButton) {
      fireEvent.click(firstExpandButton);
    }

    await waitFor(() => {
      expect(screen.getByText('Vulnerability Details')).toBeInTheDocument();
      expect(screen.getByText('Reentrancy Vulnerability')).toBeInTheDocument();
      expect(screen.getByText('Integer Overflow')).toBeInTheDocument();
      expect(screen.getByText('Access Control Issue')).toBeInTheDocument();
      expect(screen.getByText('HIGH')).toBeInTheDocument();
      expect(screen.getByText('CRITICAL')).toBeInTheDocument();
      expect(screen.getByText('MEDIUM')).toBeInTheDocument();
    });
  });

  it('starts pending scan', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Scan #3')).toBeInTheDocument();
    });

    // Click start button for pending scan
    const startButton = screen.getByText('Start');
    fireEvent.click(startButton);

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        '/api/security/start-scan',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ scanId: '3' })
        })
      );
    });
  });

  it('cancels in-progress scan', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Scan #2')).toBeInTheDocument();
    });

    // Click cancel button for in-progress scan
    const cancelButton = screen.getByText('Cancel');
    fireEvent.click(cancelButton);

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        '/api/security/cancel-scan',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ scanId: '2' })
        })
      );
    });
  });

  it('refreshes data', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Continuous Monitoring')).toBeInTheDocument();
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
    
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    expect(screen.getByText('Loading monitoring data...')).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument(); // Loading spinner
  });

  it('displays empty state when no scans', async () => {
    (fetch as jest.Mock).mockImplementation((url) => {
      if (url.includes('/api/security/scans')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([])
        });
      }
      if (url.includes('/api/security/monitoring-stats')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            totalScans: 0,
            activeScans: 0,
            completedScans: 0,
            failedScans: 0,
            totalVulnerabilitiesFound: 0,
            averageScanDuration: 0,
            totalGasUsed: 0,
            criticalVulnerabilities: 0,
            highVulnerabilities: 0,
            mediumVulnerabilities: 0,
            lowVulnerabilities: 0
          })
        });
      }
      return Promise.resolve({
        ok: false,
        status: 404
      });
    });

    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('No scans found')).toBeInTheDocument();
      expect(screen.getByText('No scans have been initiated yet')).toBeInTheDocument();
    });
  });

  it('displays filtered empty state', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Scan #1')).toBeInTheDocument();
    });

    // Search for non-existent scan
    const searchInput = screen.getByPlaceholderText('Search scans...');
    fireEvent.change(searchInput, { target: { value: 'nonexistent' } });

    await waitFor(() => {
      expect(screen.getByText('No scans found')).toBeInTheDocument();
      expect(screen.getByText('Try adjusting your filters or search terms')).toBeInTheDocument();
    });
  });

  it('formats duration correctly', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      // Check if durations are formatted
      expect(screen.getByText('2m 0s')).toBeInTheDocument(); // 120 seconds
      expect(screen.getByText('45s')).toBeInTheDocument(); // 45 seconds
      expect(screen.getByText('1m 30s')).toBeInTheDocument(); // 90 seconds (average)
    });
  });

  it('formats gas usage correctly', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      // Check if gas usage is formatted
      expect(screen.getByText('250K gas')).toBeInTheDocument(); // 250000
      expect(screen.getByText('150K gas')).toBeInTheDocument(); // 150000
    });
  });

  it('displays CVSS scores correctly', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('CVSS: 8.5')).toBeInTheDocument();
      expect(screen.getByText('CVSS: 9.2')).toBeInTheDocument();
      expect(screen.getByText('CVSS: 6.5')).toBeInTheDocument();
    });
  });

  it('displays confidence levels correctly', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Confidence: 95%')).toBeInTheDocument();
      expect(screen.getByText('Confidence: 90%')).toBeInTheDocument();
      expect(screen.getByText('Confidence: 85%')).toBeInTheDocument();
    });
  });

  it('truncates long addresses correctly', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      // Check if addresses are truncated (first 8 + ... + last 8)
      const truncatedAddresses = screen.getAllByText(/0x[a-fA-F0-9]{8}\.\.\.[a-fA-F0-9]{8}/);
      expect(truncatedAddresses.length).toBeGreaterThan(0);
    });
  });

  it('displays vulnerability location correctly', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      // Expand first scan to see vulnerability details
      const expandButtons = screen.getAllByRole('button');
      const firstExpandButton = expandButtons.find(button => 
        button.getAttribute('aria-label')?.includes('expand')
      );
      
      if (firstExpandButton) {
        fireEvent.click(firstExpandButton);
      }
    });

    await waitFor(() => {
      expect(screen.getByText('withdraw function')).toBeInTheDocument();
      expect(screen.getByText('mint function')).toBeInTheDocument();
      expect(screen.getByText('admin function')).toBeInTheDocument();
    });
  });

  it('handles API errors gracefully', async () => {
    (fetch as jest.Mock).mockImplementation(() => 
      Promise.resolve({
        ok: false,
        status: 500
      })
    );

    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      // Should still render the dashboard structure
      expect(screen.getByText('Continuous Monitoring')).toBeInTheDocument();
      expect(screen.getByText('Real-time security scanning and monitoring')).toBeInTheDocument();
    });
  });

  it('shows correct action buttons based on scan status', async () => {
    render(<MonitoringDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      // Pending scan should show Start button
      expect(screen.getByText('Start')).toBeInTheDocument();
      // In-progress scan should show Cancel button
      expect(screen.getByText('Cancel')).toBeInTheDocument();
      // Completed scan should not show action buttons
      const completedScanButtons = screen.getAllByText('Scan #1')[0].parentElement?.querySelectorAll('button');
      const actionButtons = Array.from(completedScanButtons || []).filter(button => 
        button.textContent === 'Start' || button.textContent === 'Cancel'
      );
      expect(actionButtons?.length).toBe(0);
    });
  });
});
