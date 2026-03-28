import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Wallet,
  TrendingUp,
  Users,
  ArrowUpRight,
  ArrowDownRight,
  DollarSign,
  Building,
  Clock,
  CheckCircle,
  AlertTriangle,
  RefreshCw
} from 'lucide-react';

interface TreasuryOverviewProps {
  userAddress: string;
}

export const TreasuryOverview: React.FC<TreasuryOverviewProps> = ({ userAddress }) => {
  const [treasuryData, setTreasuryData] = useState({
    balances: {} as Record<string, number>,
    pendingRequests: [],
    totalValue: 0,
    recentDeposits: [],
    recentWithdrawals: [],
    config: {
      authorizedSigners: [],
      multiSigThreshold: 2,
      withdrawalLimits: {},
      timeLockPeriod: 24 * 60 * 60,
      emergencySigners: [],
    }
  });
  const [loading, setLoading] = useState(true);
  const [selectedToken, setSelectedToken] = useState<string>('all');

  useEffect(() => {
    loadTreasuryData();
  }, [userAddress]);

  const loadTreasuryData = async () => {
    try {
      setLoading(true);
      
      const response = await fetch('/api/treasury/overview');
      const data = await response.json();
      setTreasuryData(data);
    } catch (error) {
      console.error('Failed to load treasury data:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatAmount = (amount: number, token: string) => {
    if (amount === 0) return '0';
    
    // Format based on token magnitude
    if (amount > 1e9) {
      return `${(amount / 1e9).toFixed(2)}B ${token}`;
    } else if (amount > 1e6) {
      return `${(amount / 1e6).toFixed(2)}M ${token}`;
    } else if (amount > 1e3) {
      return `${(amount / 1e3).toFixed(2)}K ${token}`;
    } else {
      return `${amount.toFixed(2)} ${token}`;
    }
  };

  const getTokenIcon = (token: string) => {
    // Return appropriate icon based on token
    if (token === 'XLM') return <DollarSign className="w-4 h-4" />;
    if (token === 'USDC') return <DollarSign className="w-4 h-4" />;
    return <Building className="w-4 h-4" />;
  };

  const getTokenColor = (token: string) => {
    if (token === 'XLM') return 'bg-blue-100 text-blue-700';
    if (token === 'USDC') return 'bg-green-100 text-green-700';
    return 'bg-purple-100 text-purple-700';
  };

  const filteredBalances = selectedToken === 'all' 
    ? treasuryData.balances 
    : { [selectedToken]: treasuryData.balances[selectedToken] || 0 };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="flex items-center space-x-2">
          <RefreshCw className="w-5 h-5 animate-spin text-blue-600" />
          <span className="text-gray-600">Loading treasury data...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Treasury</h1>
          <p className="text-gray-600">Manage and monitor platform funds</p>
        </div>
        
        <button
          onClick={loadTreasuryData}
          className="flex items-center space-x-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Total Value Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl p-6 text-white"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-blue-100 text-sm">Total Treasury Value</p>
            <p className="text-3xl font-bold mt-1">
              {formatAmount(treasuryData.totalValue, 'USD')}
            </p>
            <p className="text-blue-100 text-sm mt-2">
              Across {Object.keys(treasuryData.balances).length} tokens
            </p>
          </div>
          <div className="w-16 h-16 bg-white bg-opacity-20 rounded-full flex items-center justify-center">
            <Wallet className="w-8 h-8" />
          </div>
        </div>
      </motion.div>

      {/* Token Balances */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-gray-900">Token Balances</h2>
          
          <select
            value={selectedToken}
            onChange={(e) => setSelectedToken(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Tokens</option>
            {Object.keys(treasuryData.balances).map(token => (
              <option key={token} value={token}>{token}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(filteredBalances).map(([token, balance]) => (
            <motion.div
              key={token}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-gray-50 rounded-lg p-4"
            >
              <div className="flex items-center justify-between mb-3">
                <div className={`inline-flex items-center space-x-2 px-2 py-1 rounded-full text-xs font-medium ${getTokenColor(token)}`}>
                  {getTokenIcon(token)}
                  <span>{token}</span>
                </div>
                
                <div className="flex items-center space-x-1">
                  {balance > 0 ? (
                    <TrendingUp className="w-4 h-4 text-green-500" />
                  ) : (
                    <ArrowDownRight className="w-4 h-4 text-red-500" />
                  )}
                </div>
              </div>
              
              <div>
                <p className="text-2xl font-bold text-gray-900">
                  {formatAmount(balance, token)}
                </p>
                <p className="text-sm text-gray-600 mt-1">
                  {balance > 0 ? 'Available' : 'No balance'}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Pending Requests */}
      {treasuryData.pendingRequests.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-gray-900">Pending Withdrawal Requests</h2>
            <span className="text-sm text-gray-600">
              {treasuryData.pendingRequests.length} pending
            </span>
          </div>

          <div className="space-y-4">
            {treasuryData.pendingRequests.map((request: any) => (
              <motion.div
                key={request.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="border border-gray-200 rounded-lg p-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center space-x-2 mb-2">
                      <span className={`inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${getTokenColor(request.token)}`}>
                        {getTokenIcon(request.token)}
                        <span>{request.token}</span>
                      </span>
                      
                      <span className="text-sm text-gray-600">
                        {request.signatures.length}/{treasuryData.config.multiSigThreshold} signatures
                      </span>
                    </div>
                    
                    <h3 className="font-medium text-gray-900 mb-1">
                      {formatAmount(request.amount, request.token)}
                    </h3>
                    
                    <p className="text-sm text-gray-600 mb-2">
                      To: {request.recipient.slice(0, 8)}...{request.recipient.slice(-8)}
                    </p>
                    
                    <p className="text-sm text-gray-500">
                      {request.reason}
                    </p>
                  </div>
                  
                  <div className="text-right">
                    <div className="text-sm text-gray-600 mb-2">
                      Executable in:
                    </div>
                    <div className="flex items-center space-x-1 text-sm text-orange-600">
                      <Clock className="w-4 h-4" />
                      <span>
                        {Math.max(0, Math.ceil((request.executableAt - Date.now()) / (1000 * 60 * 60)))}h
                      </span>
                    </div>
                  </div>
                </div>
                
                {/* Progress bar for signatures */}
                <div className="mt-4">
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${(request.signatures.length / treasuryData.config.multiSigThreshold) * 100}%` }}
                    />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Deposits */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Deposits</h2>
          
          {treasuryData.recentDeposits.length === 0 ? (
            <div className="text-center py-8">
              <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <ArrowDownRight className="w-6 h-6 text-gray-400" />
              </div>
              <p className="text-gray-600">No recent deposits</p>
            </div>
          ) : (
            <div className="space-y-3">
              {treasuryData.recentDeposits.map((deposit: any, index: number) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                      <ArrowDownRight className="w-4 h-4 text-green-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">
                        {formatAmount(deposit.amount, deposit.token)}
                      </p>
                      <p className="text-sm text-gray-600">
                        From: {deposit.from.slice(0, 8)}...{deposit.from.slice(-8)}
                      </p>
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <p className="text-sm text-gray-600">
                      {new Date(deposit.timestamp).toLocaleDateString()}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Withdrawals */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Withdrawals</h2>
          
          {treasuryData.recentWithdrawals.length === 0 ? (
            <div className="text-center py-8">
              <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <ArrowUpRight className="w-6 h-6 text-gray-400" />
              </div>
              <p className="text-gray-600">No recent withdrawals</p>
            </div>
          ) : (
            <div className="space-y-3">
              {treasuryData.recentWithdrawals.map((withdrawal: any, index: number) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center">
                      <ArrowUpRight className="w-4 h-4 text-red-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">
                        {formatAmount(withdrawal.amount, withdrawal.token)}
                      </p>
                      <p className="text-sm text-gray-600">
                        To: {withdrawal.recipient.slice(0, 8)}...{withdrawal.recipient.slice(-8)}
                      </p>
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <p className="text-sm text-gray-600">
                      {new Date(withdrawal.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Treasury Configuration */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Treasury Configuration</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div>
            <h3 className="text-sm font-medium text-gray-700 mb-2">Multi-Signature Threshold</h3>
            <div className="flex items-center space-x-2">
              <Users className="w-4 h-4 text-gray-400" />
              <span className="text-lg font-semibold text-gray-900">
                {treasuryData.config.multiSigThreshold} signatures
              </span>
            </div>
          </div>
          
          <div>
            <h3 className="text-sm font-medium text-gray-700 mb-2">Time Lock Period</h3>
            <div className="flex items-center space-x-2">
              <Clock className="w-4 h-4 text-gray-400" />
              <span className="text-lg font-semibold text-gray-900">
                {treasuryData.config.timeLockPeriod / (60 * 60)} hours
              </span>
            </div>
          </div>
          
          <div>
            <h3 className="text-sm font-medium text-gray-700 mb-2">Authorized Signers</h3>
            <div className="flex items-center space-x-2">
              <CheckCircle className="w-4 h-4 text-gray-400" />
              <span className="text-lg font-semibold text-gray-900">
                {treasuryData.config.authorizedSigners.length} signers
              </span>
            </div>
          </div>
        </div>
        
        {treasuryData.config.emergencySigners.length > 0 && (
          <div className="mt-4 p-3 bg-orange-50 rounded-lg">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 text-orange-600" />
              <span className="text-sm text-orange-800">
                {treasuryData.config.emergencySigners.length} emergency signers configured
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
