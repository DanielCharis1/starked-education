import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { SecurityDashboard } from '../src/components/Security/SecurityDashboard';

// Mock fetch
global.fetch = jest.fn();

const mockReports = [
  {
    id: '1',
    reporter: '0x1234567890123456789012345678901234567890',
    contractAddress: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcd',
    vulnerabilityType: 'REENTRANCY',
    severity: 'HIGH',
    title: 'Reentrancy Vulnerability in Withdraw Function',
    description: 'The withdraw function is vulnerable to reentrancy attacks as it performs external calls before updating state.',
    proofOfConcept: 'Attacker can call withdraw() recursively before balance is updated.',
    affectedFunctions: ['withdraw', 'balanceOf'],
    cvssScore: 8.5,
    bountyAmount: 5000,
    status: 'CONFIRMED',
    createdAt: Date.now() - 86400000, // 1 day ago
    updatedAt: Date.now() - 3600000, // 1 hour ago
    metadata: { cweId: 'CWE-841' }
  },
  {
    id: '2',
    reporter: '0x9876543210987654321098765432109876543210',
    contractAddress: '0xfedcbafedcbafedcbafedcbafedcbafedcbafedcba',
    vulnerabilityType: 'INTEGER_OVERFLOW',
    severity: 'CRITICAL',
    title: 'Integer Overflow in Mint Function',
    description: 'The mint function lacks proper overflow checks, allowing unlimited token creation.',
    proofOfConcept: 'Minting with max uint256 value overflows to zero.',
    affectedFunctions: ['mint'],
    cvssScore: 9.2,
    bountyAmount: 10000,
    status: 'UNDER_REVIEW',
    createdAt: Date.now() - 172800000, // 2 days ago
    updatedAt: Date.now() - 86400000, // 1 day ago
    metadata: { cweId: 'CWE-190' }
  }
];

const mockStats = {
  totalReports: 25,
  criticalReports: 3,
  highReports: 8,
  mediumReports: 10,
  lowReports: 4,
  totalBountyPaid: 45000,
  averageResolutionTime: 48,
  topReporters: [
    { address: '0x1234567890123456789012345678901234567890', reports: 5 },
    { address: '0x9876543210987654321098765432109876543210', reports: 3 }
  ]
};

describe('SecurityDashboard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock fetch responses
    (fetch as jest.Mock).mockImplementation((url) => {
      if (url.includes('/api/security/reports')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockReports)
        });
      }
      if (url.includes('/api/security/stats')) {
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

  it('renders security dashboard header', async () => {
    render(<SecurityDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Security Audit')).toBeInTheDocument();
      expect(screen.getByText('Monitor and manage vulnerability reports')).toBeInTheDocument();
    });
  });

  it('displays security statistics', async () => {
    render(<SecurityDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Total Reports')).toBeInTheDocument();
      expect(screen.getByText('25')).toBeInTheDocument();
      expect(screen.getByText('Critical')).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument();
      expect(screen.getByText('High')).toBeInTheDocument();
      expect(screen.getByText('8')).toBeInTheDocument();
      expect(screen.getByText('Medium')).toBeInTheDocument();
      expect(screen.getByText('10')).toBeInTheDocument();
      expect(screen.getByText('Low')).toBeInTheDocument();
      expect(screen.getByText('4')).toBeInTheDocument();
      expect(screen.getByText('Bounty Paid')).toBeInTheDocument();
      expect(screen.getByText('45K')).toBeInTheDocument();
    });
  });

  it('displays vulnerability reports', async () => {
    render(<SecurityDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Reentrancy Vulnerability in Withdraw Function')).toBeInTheDocument();
      expect(screen.getByText('Integer Overflow in Mint Function')).toBeInTheDocument();
      expect(screen.getByText('REENTRANCY')).toBeInTheDocument();
      expect(screen.getByText('INTEGER_OVERFLOW')).toBeInTheDocument();
      expect(screen.getByText('HIGH')).toBeInTheDocument();
      expect(screen.getByText('CRITICAL')).toBeInTheDocument();
      expect(screen.getByText('CONFIRMED')).toBeInTheDocument();
      expect(screen.getByText('UNDER REVIEW')).toBeInTheDocument();
    });
  });

  it('filters reports by severity', async () => {
    render(<SecurityDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Reentrancy Vulnerability in Withdraw Function')).toBeInTheDocument();
      expect(screen.getByText('Integer Overflow in Mint Function')).toBeInTheDocument();
    });

    // Filter by critical severity
    const severityFilter = screen.getByLabelText('All Severities');
    fireEvent.change(severityFilter, { target: { value: 'CRITICAL' } });

    await waitFor(() => {
      expect(screen.queryByText('Reentrancy Vulnerability in Withdraw Function')).not.toBeInTheDocument();
      expect(screen.getByText('Integer Overflow in Mint Function')).toBeInTheDocument();
    });
  });

  it('filters reports by status', async () => {
    render(<SecurityDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Reentrancy Vulnerability in Withdraw Function')).toBeInTheDocument();
      expect(screen.getByText('Integer Overflow in Mint Function')).toBeInTheDocument();
    });

    // Filter by confirmed status
    const statusFilter = screen.getByLabelText('All Statuses');
    fireEvent.change(statusFilter, { target: { value: 'CONFIRMED' } });

    await waitFor(() => {
      expect(screen.getByText('Reentrancy Vulnerability in Withdraw Function')).toBeInTheDocument();
      expect(screen.queryByText('Integer Overflow in Mint Function')).not.toBeInTheDocument();
    });
  });

  it('searches reports', async () => {
    render(<SecurityDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Reentrancy Vulnerability in Withdraw Function')).toBeInTheDocument();
      expect(screen.getByText('Integer Overflow in Mint Function')).toBeInTheDocument();
    });

    // Search for "reentrancy"
    const searchInput = screen.getByPlaceholderText('Search reports...');
    fireEvent.change(searchInput, { target: { value: 'reentrancy' } });

    await waitFor(() => {
      expect(screen.getByText('Reentrancy Vulnerability in Withdraw Function')).toBeInTheDocument();
      expect(screen.queryByText('Integer Overflow in Mint Function')).not.toBeInTheDocument();
    });
  });

  it('expands report details', async () => {
    render(<SecurityDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Reentrancy Vulnerability in Withdraw Function')).toBeInTheDocument();
    });

    // Click expand button for first report
    const expandButtons = screen.getAllByRole('button');
    const firstExpandButton = expandButtons.find(button => 
      button.getAttribute('aria-label')?.includes('expand')
    );
    
    if (firstExpandButton) {
      fireEvent.click(firstExpandButton);
    }

    await waitFor(() => {
      expect(screen.getByText('Contract Address:')).toBeInTheDocument();
      expect(screen.getByText('Proof of Concept:')).toBeInTheDocument();
      expect(screen.getByText('Affected Functions:')).toBeInTheDocument();
      expect(screen.getByText('Additional Information:')).toBeInTheDocument();
    });
  });

  it('refreshes data', async () => {
    render(<SecurityDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Security Audit')).toBeInTheDocument();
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
    
    render(<SecurityDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    expect(screen.getByText('Loading security data...')).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument(); // Loading spinner
  });

  it('displays empty state when no reports', async () => {
    (fetch as jest.Mock).mockImplementation((url) => {
      if (url.includes('/api/security/reports')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([])
        });
      }
      if (url.includes('/api/security/stats')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            totalReports: 0,
            criticalReports: 0,
            highReports: 0,
            mediumReports: 0,
            lowReports: 0,
            totalBountyPaid: 0,
            averageResolutionTime: 0,
            topReporters: []
          })
        });
      }
      return Promise.resolve({
        ok: false,
        status: 404
      });
    });

    render(<SecurityDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('No reports found')).toBeInTheDocument();
      expect(screen.getByText('No vulnerability reports have been submitted yet')).toBeInTheDocument();
    });
  });

  it('displays filtered empty state', async () => {
    render(<SecurityDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Reentrancy Vulnerability in Withdraw Function')).toBeInTheDocument();
    });

    // Search for non-existent term
    const searchInput = screen.getByPlaceholderText('Search reports...');
    fireEvent.change(searchInput, { target: { value: 'nonexistent' } });

    await waitFor(() => {
      expect(screen.getByText('No reports found')).toBeInTheDocument();
      expect(screen.getByText('Try adjusting your filters or search terms')).toBeInTheDocument();
    });
  });

  it('formats dates correctly', async () => {
    render(<SecurityDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      // Check if dates are formatted (should show relative dates)
      const dateElements = screen.getAllByText(/\d{1,2}\/\d{1,2}\/\d{4}/);
      expect(dateElements.length).toBeGreaterThan(0);
    });
  });

  it('formats amounts correctly', async () => {
    render(<SecurityDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      // Check if amounts are formatted (45K for 45000)
      expect(screen.getByText('45K')).toBeInTheDocument();
    });
  });

  it('displays CVSS scores correctly', async () => {
    render(<SecurityDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('CVSS: 8.5')).toBeInTheDocument();
      expect(screen.getByText('CVSS: 9.2')).toBeInTheDocument();
    });
  });

  it('handles API errors gracefully', async () => {
    (fetch as jest.Mock).mockImplementation(() => 
      Promise.resolve({
        ok: false,
        status: 500
      })
    );

    render(<SecurityDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      // Should still render the dashboard structure
      expect(screen.getByText('Security Audit')).toBeInTheDocument();
      expect(screen.getByText('Monitor and manage vulnerability reports')).toBeInTheDocument();
    });
  });

  it('displays affected functions correctly', async () => {
    render(<SecurityDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      expect(screen.getByText('Affected Functions:')).toBeInTheDocument();
      expect(screen.getByText('withdraw')).toBeInTheDocument();
      expect(screen.getByText('balanceOf')).toBeInTheDocument();
      expect(screen.getByText('mint')).toBeInTheDocument();
    });
  });

  it('truncates long addresses correctly', async () => {
    render(<SecurityDashboard userAddress="0x1234567890123456789012345678901234567890" />);
    
    await waitFor(() => {
      // Check if addresses are truncated (first 8 + ... + last 8)
      const truncatedAddresses = screen.getAllByText(/0x[a-fA-F0-9]{8}\.\.\.[a-fA-F0-9]{8}/);
      expect(truncatedAddresses.length).toBeGreaterThan(0);
    });
  });
});
