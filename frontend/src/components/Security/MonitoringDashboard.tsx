import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield,
  AlertTriangle,
  CheckCircle,
  Play,
  Pause,
  Square,
  RefreshCw,
  Clock,
  Zap,
  BarChart3,
  Filter,
  Search,
  TrendingUp,
  TrendingDown,
  Activity
} from 'lucide-react';

interface ScanResult {
  id: string;
  scannerAddress: string;
  targetContract: string;
  scanType: 'FULL_AUDIT' | 'QUICK_SCAN' | 'CUSTOM';
  vulnerabilitiesFound: Array<{
    id: string;
    title: string;
    description: string;
    severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
    confidence: number;
    location: string;
    recommendation: string;
    cweId?: string;
    cvssScore?: number;
  }>;
  scanTimestamp: number;
  scanDuration: number;
  gasUsed: number;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  metadata: Record<string, any>;
}

interface MonitoringDashboardProps {
  userAddress: string;
}

export const MonitoringDashboard: React.FC<MonitoringDashboardProps> = ({ userAddress }) => {
  const [scans, setScans] = useState<ScanResult[]>([]);
  const [filteredScans, setFilteredScans] = useState<ScanResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [expandedScan, setExpandedScan] = useState<string | null>(null);
  const [stats, setStats] = useState({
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
    lowVulnerabilities: 0,
  });

  useEffect(() => {
    loadMonitoringData();
  }, [userAddress]);

  useEffect(() => {
    filterScans();
  }, [scans, searchTerm, filterStatus, filterType]);

  const loadMonitoringData = async () => {
    try {
      setLoading(true);
      
      const [scansResponse, statsResponse] = await Promise.all([
        fetch('/api/security/scans'),
        fetch('/api/security/monitoring-stats')
      ]);

      const scansData = await scansResponse.json();
      const statsData = await statsResponse.json();

      setScans(scansData);
      setStats(statsData);
    } catch (error) {
      console.error('Failed to load monitoring data:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterScans = () => {
    let filtered = scans;

    // Filter by status
    if (filterStatus !== 'all') {
      filtered = filtered.filter(scan => scan.status === filterStatus);
    }

    // Filter by type
    if (filterType !== 'all') {
      filtered = filtered.filter(scan => scan.scanType === filterType);
    }

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter(scan =>
        scan.targetContract.toLowerCase().includes(searchTerm.toLowerCase()) ||
        scan.id.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredScans(filtered);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'PENDING':
        return <Clock className="w-4 h-4 text-gray-500" />;
      case 'IN_PROGRESS':
        return <Play className="w-4 h-4 text-blue-500" />;
      case 'COMPLETED':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'FAILED':
        return <AlertTriangle className="w-4 h-4 text-red-500" />;
      case 'CANCELLED':
        return <Square className="w-4 h-4 text-orange-500" />;
      default:
        return <Clock className="w-4 h-4 text-gray-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PENDING':
        return 'bg-gray-100 text-gray-700';
      case 'IN_PROGRESS':
        return 'bg-blue-100 text-blue-700';
      case 'COMPLETED':
        return 'bg-green-100 text-green-700';
      case 'FAILED':
        return 'bg-red-100 text-red-700';
      case 'CANCELLED':
        return 'bg-orange-100 text-orange-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'CRITICAL':
        return <AlertTriangle className="w-4 h-4 text-red-500" />;
      case 'HIGH':
        return <AlertTriangle className="w-4 h-4 text-orange-500" />;
      case 'MEDIUM':
        return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
      case 'LOW':
        return <AlertTriangle className="w-4 h-4 text-blue-500" />;
      default:
        return <Shield className="w-4 h-4 text-gray-500" />;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'CRITICAL':
        return 'bg-red-100 text-red-700 border-red-200';
      case 'HIGH':
        return 'bg-orange-100 text-orange-700 border-orange-200';
      case 'MEDIUM':
        return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      case 'LOW':
        return 'bg-blue-100 text-blue-700 border-blue-200';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const formatDuration = (seconds: number) => {
    if (seconds < 60) {
      return `${seconds}s`;
    } else if (seconds < 3600) {
      return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
    } else {
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);
      return `${hours}h ${minutes}m`;
    }
  };

  const formatGas = (gas: number) => {
    if (gas >= 1000000) {
      return `${(gas / 1000000).toFixed(1)}M`;
    } else if (gas >= 1000) {
      return `${(gas / 1000).toFixed(1)}K`;
    }
    return gas.toString();
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString();
  };

  const handleStartScan = async (scanId: string) => {
    try {
      await fetch('/api/security/start-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scanId })
      });
      await loadMonitoringData();
    } catch (error) {
      console.error('Failed to start scan:', error);
    }
  };

  const handleCancelScan = async (scanId: string) => {
    try {
      await fetch('/api/security/cancel-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scanId })
      });
      await loadMonitoringData();
    } catch (error) {
      console.error('Failed to cancel scan:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="flex items-center space-x-2">
          <RefreshCw className="w-5 h-5 animate-spin text-blue-600" />
          <span className="text-gray-600">Loading monitoring data...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Continuous Monitoring</h1>
          <p className="text-gray-600">Real-time security scanning and monitoring</p>
        </div>
        
        <button
          onClick={loadMonitoringData}
          className="flex items-center space-x-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-xl border border-gray-200 p-6"
        >
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <Activity className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Total Scans</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalScans}</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white rounded-xl border border-gray-200 p-6"
        >
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
              <Play className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Active Scans</p>
              <p className="text-2xl font-bold text-green-600">{stats.activeScans}</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-white rounded-xl border border-gray-200 p-6"
        >
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Vulnerabilities</p>
              <p className="text-2xl font-bold text-orange-600">{stats.totalVulnerabilitiesFound}</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-white rounded-xl border border-gray-200 p-6"
        >
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
              <Zap className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Avg Duration</p>
              <p className="text-2xl font-bold text-purple-600">{formatDuration(stats.averageScanDuration)}</p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Vulnerability Breakdown */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Vulnerability Breakdown</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
              <AlertTriangle className="w-4 h-4 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Critical</p>
              <p className="text-lg font-bold text-red-600">{stats.criticalVulnerabilities}</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center">
              <AlertTriangle className="w-4 h-4 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">High</p>
              <p className="text-lg font-bold text-orange-600">{stats.highVulnerabilities}</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-yellow-100 rounded-lg flex items-center justify-center">
              <AlertTriangle className="w-4 h-4 text-yellow-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Medium</p>
              <p className="text-lg font-bold text-yellow-600">{stats.mediumVulnerabilities}</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
              <AlertTriangle className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Low</p>
              <p className="text-lg font-bold text-blue-600">{stats.lowVulnerabilities}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex flex-col md:flex-row md:items-center md:space-x-4 space-y-4 md:space-y-0">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search scans..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="FAILED">Failed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div className="flex items-center space-x-2">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Types</option>
              <option value="FULL_AUDIT">Full Audit</option>
              <option value="QUICK_SCAN">Quick Scan</option>
              <option value="CUSTOM">Custom</option>
            </select>
          </div>
        </div>
      </div>

      {/* Scans List */}
      <div className="space-y-4">
        {filteredScans.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Shield className="w-6 h-6 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No scans found</h3>
            <p className="text-gray-600">
              {searchTerm || filterStatus !== 'all' || filterType !== 'all'
                ? 'Try adjusting your filters or search terms'
                : 'No scans have been initiated yet'}
            </p>
          </div>
        ) : (
          filteredScans.map((scan, index) => (
            <motion.div
              key={scan.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="bg-white rounded-xl border border-gray-200 overflow-hidden"
            >
              <div className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      <span className={`inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(scan.status)}`}>
                        {getStatusIcon(scan.status)}
                        <span>{scan.status.replace('_', ' ')}</span>
                      </span>
                      
                      <span className="inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                        <BarChart3 className="w-3 h-3" />
                        <span>{scan.scanType.replace('_', ' ')}</span>
                      </span>
                    </div>
                    
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      Scan #{scan.id}
                    </h3>
                    
                    <div className="flex items-center space-x-4 text-sm text-gray-600 mb-3">
                      <div className="flex items-center space-x-1">
                        <Shield className="w-4 h-4" />
                        <span>{scan.targetContract.slice(0, 8)}...{scan.targetContract.slice(-8)}</span>
                      </div>
                      
                      <div className="flex items-center space-x-1">
                        <Clock className="w-4 h-4" />
                        <span>{formatDate(scan.scanTimestamp)}</span>
                      </div>
                      
                      <div className="flex items-center space-x-1">
                        <Zap className="w-4 h-4" />
                        <span>{formatGas(scan.gasUsed)} gas</span>
                      </div>
                      
                      <div className="flex items-center space-x-1">
                        <Clock className="w-4 h-4" />
                        <span>{formatDuration(scan.scanDuration)}</span>
                      </div>
                    </div>

                    {/* Vulnerability Summary */}
                    {scan.vulnerabilitiesFound.length > 0 && (
                      <div className="mb-3">
                        <div className="flex items-center space-x-2 mb-2">
                          <span className="text-sm font-medium text-gray-700">
                            {scan.vulnerabilitiesFound.length} vulnerabilities found
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {scan.vulnerabilitiesFound.slice(0, 3).map((vuln, idx) => (
                            <span
                              key={idx}
                              className={`inline-flex items-center space-x-1 px-2 py-1 rounded text-xs font-medium ${getSeverityColor(vuln.severity)}`}
                            >
                              {getSeverityIcon(vuln.severity)}
                              <span>{vuln.severity}</span>
                            </span>
                          ))}
                          {scan.vulnerabilitiesFound.length > 3 && (
                            <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs font-medium">
                              +{scan.vulnerabilitiesFound.length - 3} more
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    {scan.status === 'PENDING' && (
                      <button
                        onClick={() => handleStartScan(scan.id)}
                        className="flex items-center space-x-1 px-3 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
                      >
                        <Play className="w-4 h-4" />
                        <span>Start</span>
                      </button>
                    )}
                    
                    {scan.status === 'IN_PROGRESS' && (
                      <button
                        onClick={() => handleCancelScan(scan.id)}
                        className="flex items-center space-x-1 px-3 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors"
                      >
                        <Square className="w-4 h-4" />
                        <span>Cancel</span>
                      </button>
                    )}
                    
                    <button
                      onClick={() => setExpandedScan(expandedScan === scan.id ? null : scan.id)}
                      className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                    >
                      {expandedScan === scan.id ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Expanded Content */}
              <AnimatePresence>
                {expandedScan === scan.id && (
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: 'auto' }}
                    exit={{ height: 0 }}
                    className="border-t border-gray-200"
                  >
                    <div className="p-6 space-y-4">
                      {/* Vulnerability Details */}
                      {scan.vulnerabilitiesFound.length > 0 && (
                        <div>
                          <h4 className="font-medium text-gray-900 mb-3">Vulnerability Details</h4>
                          <div className="space-y-3">
                            {scan.vulnerabilitiesFound.map((vuln, idx) => (
                              <div key={idx} className="border border-gray-200 rounded-lg p-4">
                                <div className="flex items-start justify-between mb-2">
                                  <div className="flex-1">
                                    <div className="flex items-center space-x-2 mb-2">
                                      <span className={`inline-flex items-center space-x-1 px-2 py-1 rounded text-xs font-medium ${getSeverityColor(vuln.severity)}`}>
                                        {getSeverityIcon(vuln.severity)}
                                        <span>{vuln.severity}</span>
                                      </span>
                                      
                                      <span className="text-sm text-gray-600">
                                        Confidence: {vuln.confidence}%
                                      </span>
                                      
                                      {vuln.cvssScore && (
                                        <span className="text-sm text-gray-600">
                                          CVSS: {vuln.cvssScore.toFixed(1)}
                                        </span>
                                      )}
                                    </div>
                                    
                                    <h5 className="font-medium text-gray-900 mb-1">
                                      {vuln.title}
                                    </h5>
                                    
                                    <p className="text-sm text-gray-600 mb-2">
                                      {vuln.description}
                                    </p>
                                    
                                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                                      <span className="font-medium">Location:</span>
                                      <code className="bg-gray-100 px-2 py-1 rounded text-xs">
                                        {vuln.location}
                                      </code>
                                    </div>
                                  </div>
                                </div>
                                
                                <div className="mt-3 p-3 bg-gray-50 rounded">
                                  <p className="text-sm font-medium text-gray-700 mb-1">Recommendation:</p>
                                  <p className="text-sm text-gray-600">{vuln.recommendation}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Metadata */}
                      {Object.keys(scan.metadata).length > 0 && (
                        <div>
                          <h4 className="font-medium text-gray-900 mb-2">Scan Metadata</h4>
                          <div className="bg-gray-50 rounded-lg p-4">
                            {Object.entries(scan.metadata).map(([key, value]) => (
                              <div key={key} className="flex justify-between py-1">
                                <span className="text-sm font-medium text-gray-700">{key}:</span>
                                <span className="text-sm text-gray-600">{String(value)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};
