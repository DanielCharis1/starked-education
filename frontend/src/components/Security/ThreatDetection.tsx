import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  Shield,
  Bell,
  BellOff,
  CheckCircle,
  X,
  Search,
  Filter,
  Clock,
  User,
  Settings,
  Eye,
  EyeOff,
  ExternalLink,
  RefreshCw
} from 'lucide-react';

interface SecurityAlert {
  id: string;
  alertType: 'SUSPICIOUS_ACTIVITY' | 'VULNERABILITY_DETECTED' | 'UNAUTHORIZED_ACCESS' | 'REENTRANCY_ATTEMPT' | 'LARGE_TRANSFER' | 'CONTRACT_UPGRADE' | 'CONFIGURATION_CHANGE' | 'OTHER';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
  sourceContract: string;
  description: string;
  affectedAddresses: string[];
  transactionHash?: string;
  blockNumber: number;
  timestamp: number;
  acknowledged: boolean;
  metadata: Record<string, any>;
}

interface ThreatDetectionProps {
  userAddress: string;
}

export const ThreatDetection: React.FC<ThreatDetectionProps> = ({ userAddress }) => {
  const [alerts, setAlerts] = useState<SecurityAlert[]>([]);
  const [filteredAlerts, setFilteredAlerts] = useState<SecurityAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSeverity, setFilterSeverity] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [expandedAlert, setExpandedAlert] = useState<string | null>(null);
  const [stats, setStats] = useState({
    totalAlerts: 0,
    criticalAlerts: 0,
    highAlerts: 0,
    mediumAlerts: 0,
    lowAlerts: 0,
    unacknowledgedAlerts: 0,
    averageResponseTime: 0,
    mostActiveSources: [],
    recentAlerts: [],
  });

  useEffect(() => {
    loadThreatData();
  }, [userAddress]);

  useEffect(() => {
    filterAlerts();
  }, [alerts, searchTerm, filterSeverity, filterStatus]);

  const loadThreatData = async () => {
    try {
      setLoading(true);
      
      const [alertsResponse, statsResponse] = await Promise.all([
        fetch('/api/security/alerts'),
        fetch('/api/security/threat-stats')
      ]);

      const alertsData = await alertsResponse.json();
      const statsData = await statsResponse.json();

      setAlerts(alertsData);
      setStats(statsData);
    } catch (error) {
      console.error('Failed to load threat data:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterAlerts = () => {
    let filtered = alerts;

    // Filter by severity
    if (filterSeverity !== 'all') {
      filtered = filtered.filter(alert => alert.severity === filterSeverity);
    }

    // Filter by status
    if (filterStatus === 'unacknowledged') {
      filtered = filtered.filter(alert => !alert.acknowledged);
    } else if (filterStatus === 'acknowledged') {
      filtered = filtered.filter(alert => alert.acknowledged);
    }

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter(alert =>
        alert.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        alert.sourceContract.toLowerCase().includes(searchTerm.toLowerCase()) ||
        alert.alertType.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredAlerts(filtered);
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

  const getAlertTypeIcon = (alertType: string) => {
    switch (alertType) {
      case 'SUSPICIOUS_ACTIVITY':
        return <AlertTriangle className="w-4 h-4" />;
      case 'VULNERABILITY_DETECTED':
        return <Shield className="w-4 h-4" />;
      case 'UNAUTHORIZED_ACCESS':
        return <User className="w-4 h-4" />;
      case 'REENTRANCY_ATTEMPT':
        return <RefreshCw className="w-4 h-4" />;
      case 'LARGE_TRANSFER':
        return <AlertTriangle className="w-4 h-4" />;
      case 'CONTRACT_UPGRADE':
        return <Settings className="w-4 h-4" />;
      case 'CONFIGURATION_CHANGE':
        return <Settings className="w-4 h-4" />;
      default:
        return <Bell className="w-4 h-4" />;
    }
  };

  const getAlertTypeColor = (alertType: string) => {
    switch (alertType) {
      case 'SUSPICIOUS_ACTIVITY':
        return 'bg-purple-100 text-purple-700';
      case 'VULNERABILITY_DETECTED':
        return 'bg-red-100 text-red-700';
      case 'UNAUTHORIZED_ACCESS':
        return 'bg-orange-100 text-orange-700';
      case 'REENTRANCY_ATTEMPT':
        return 'bg-pink-100 text-pink-700';
      case 'LARGE_TRANSFER':
        return 'bg-blue-100 text-blue-700';
      case 'CONTRACT_UPGRADE':
        return 'bg-green-100 text-green-700';
      case 'CONFIGURATION_CHANGE':
        return 'bg-yellow-100 text-yellow-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString();
  };

  const handleAcknowledgeAlert = async (alertId: string) => {
    try {
      await fetch('/api/security/acknowledge-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          alertId,
          comment: 'Alert acknowledged via dashboard'
        })
      });
      await loadThreatData();
    } catch (error) {
      console.error('Failed to acknowledge alert:', error);
    }
  };

  const handleAcknowledgeAll = async () => {
    try {
      const unacknowledgedAlerts = alerts.filter(alert => !alert.acknowledged);
      
      await fetch('/api/security/acknowledge-all-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          alertIds: unacknowledgedAlerts.map(alert => alert.id),
          comment: 'Bulk acknowledgment via dashboard'
        })
      });
      await loadThreatData();
    } catch (error) {
      console.error('Failed to acknowledge all alerts:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="flex items-center space-x-2">
          <RefreshCw className="w-5 h-5 animate-spin text-blue-600" />
          <span className="text-gray-600">Loading threat data...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Threat Detection</h1>
          <p className="text-gray-600">Real-time security threat monitoring and alerts</p>
        </div>
        
        <div className="flex items-center space-x-2">
          {stats.unacknowledgedAlerts > 0 && (
            <button
              onClick={handleAcknowledgeAll}
              className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Acknowledge All ({stats.unacknowledgedAlerts})</span>
            </button>
          )}
          
          <button
            onClick={loadThreatData}
            className="flex items-center space-x-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Refresh</span>
          </button>
        </div>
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
            <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
              <Bell className="w-5 h-5 text-gray-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Total Alerts</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalAlerts}</p>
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
            <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Critical</p>
              <p className="text-2xl font-bold text-red-600">{stats.criticalAlerts}</p>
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
              <p className="text-sm text-gray-600">High</p>
              <p className="text-2xl font-bold text-orange-600">{stats.highAlerts}</p>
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
            <div className="w-10 h-10 bg-yellow-100 rounded-lg flex items-center justify-center">
              <BellOff className="w-5 h-5 text-yellow-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Unacknowledged</p>
              <p className="text-2xl font-bold text-yellow-600">{stats.unacknowledgedAlerts}</p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Most Active Sources */}
      {stats.mostActiveSources.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Most Active Sources</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {stats.mostActiveSources.map((source: any, index: number) => (
              <div key={index} className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-900">{source.address}</p>
                  <p className="text-sm text-gray-600">{source.count} alerts</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex flex-col md:flex-row md:items-center md:space-x-4 space-y-4 md:space-y-0">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search alerts..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <select
              value={filterSeverity}
              onChange={(e) => setFilterSeverity(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
              <option value="INFO">Info</option>
            </select>
          </div>

          <div className="flex items-center space-x-2">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Statuses</option>
              <option value="unacknowledged">Unacknowledged</option>
              <option value="acknowledged">Acknowledged</option>
            </select>
          </div>
        </div>
      </div>

      {/* Alerts List */}
      <div className="space-y-4">
        {filteredAlerts.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Shield className="w-6 h-6 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No alerts found</h3>
            <p className="text-gray-600">
              {searchTerm || filterSeverity !== 'all' || filterStatus !== 'all'
                ? 'Try adjusting your filters or search terms'
                : 'No security alerts have been detected'}
            </p>
          </div>
        ) : (
          filteredAlerts.map((alert, index) => (
            <motion.div
              key={alert.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className={`bg-white rounded-xl border ${alert.acknowledged ? 'border-gray-200' : 'border-red-200'} overflow-hidden`}
            >
              <div className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      <span className={`inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${getSeverityColor(alert.severity)}`}>
                        {getSeverityIcon(alert.severity)}
                        <span>{alert.severity}</span>
                      </span>
                      
                      <span className={`inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${getAlertTypeColor(alert.alertType)}`}>
                        {getAlertTypeIcon(alert.alertType)}
                        <span>{alert.alertType.replace('_', ' ')}</span>
                      </span>
                      
                      {!alert.acknowledged && (
                        <span className="inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700">
                          <Bell className="w-3 h-3" />
                          <span>New</span>
                        </span>
                      )}
                    </div>
                    
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      Security Alert #{alert.id}
                    </h3>
                    
                    <p className="text-gray-600 text-sm mb-3">
                      {alert.description}
                    </p>

                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                      <div className="flex items-center space-x-1">
                        <Shield className="w-4 h-4" />
                        <span>{alert.sourceContract.slice(0, 8)}...{alert.sourceContract.slice(-8)}</span>
                      </div>
                      
                      <div className="flex items-center space-x-1">
                        <Clock className="w-4 h-4" />
                        <span>{formatDate(alert.timestamp)}</span>
                      </div>
                      
                      <div className="flex items-center space-x-1">
                        <span className="font-medium">Block:</span>
                        <span>{alert.blockNumber}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    {!alert.acknowledged && (
                      <button
                        onClick={() => handleAcknowledgeAlert(alert.id)}
                        className="flex items-center space-x-1 px-3 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
                      >
                        <CheckCircle className="w-4 h-4" />
                        <span>Acknowledge</span>
                      </button>
                    )}
                    
                    <button
                      onClick={() => setExpandedAlert(expandedAlert === alert.id ? null : alert.id)}
                      className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                    >
                      {expandedAlert === alert.id ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                {/* Affected Addresses */}
                {alert.affectedAddresses.length > 0 && (
                  <div className="mb-3">
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Affected Addresses:</h4>
                    <div className="flex flex-wrap gap-2">
                      {alert.affectedAddresses.slice(0, 3).map((address, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs font-mono"
                        >
                          {address.slice(0, 8)}...{address.slice(-8)}
                        </span>
                      ))}
                      {alert.affectedAddresses.length > 3 && (
                        <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs">
                          +{alert.affectedAddresses.length - 3} more
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Expanded Content */}
              <AnimatePresence>
                {expandedAlert === alert.id && (
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: 'auto' }}
                    exit={{ height: 0 }}
                    className="border-t border-gray-200"
                  >
                    <div className="p-6 space-y-4">
                      {/* Transaction Hash */}
                      {alert.transactionHash && (
                        <div>
                          <h4 className="font-medium text-gray-900 mb-2">Transaction Hash:</h4>
                          <div className="flex items-center space-x-2">
                            <code className="bg-gray-100 px-3 py-2 rounded text-sm font-mono">
                              {alert.transactionHash}
                            </code>
                            <button className="p-2 text-gray-400 hover:text-gray-600 transition-colors">
                              <ExternalLink className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Metadata */}
                      {Object.keys(alert.metadata).length > 0 && (
                        <div>
                          <h4 className="font-medium text-gray-900 mb-2">Additional Information:</h4>
                          <div className="bg-gray-50 rounded-lg p-4">
                            {Object.entries(alert.metadata).map(([key, value]) => (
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
