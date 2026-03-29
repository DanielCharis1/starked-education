import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Plus,
  Search,
  Filter,
  TrendingUp,
  Users,
  Clock,
  CheckCircle,
  XCircle,
  BarChart3,
  RefreshCw
} from 'lucide-react';
import { ProposalCard } from './ProposalCard';

interface Proposal {
  id: string;
  title: string;
  description: string;
  proposalType: {
    type: string;
    data: any;
  };
  startTime: number;
  endTime: number;
  quorum: number;
  yesVotes: number;
  noVotes: number;
  abstainVotes: number;
  executed: boolean;
  metadata: Record<string, any>;
}

interface GovernanceDashboardProps {
  userAddress: string;
  onCreateProposal: () => void;
}

export const GovernanceDashboard: React.FC<GovernanceDashboardProps> = ({
  userAddress,
  onCreateProposal
}) => {
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [filteredProposals, setFilteredProposals] = useState<Proposal[]>([]);
  const [userVotingPower, setUserVotingPower] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'pending' | 'ended'>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [votedProposals, setVotedProposals] = useState<Set<string>>(new Set());
  const [stats, setStats] = useState({
    totalProposals: 0,
    activeProposals: 0,
    totalVotes: 0,
    participationRate: 0,
  });

  useEffect(() => {
    loadGovernanceData();
  }, [userAddress]);

  useEffect(() => {
    filterProposals();
  }, [proposals, searchTerm, filterStatus, filterType]);

  const loadGovernanceData = async () => {
    try {
      setLoading(true);
      
      // Load proposals
      const proposalsResponse = await fetch('/api/governance/proposals');
      const proposalsData = await proposalsResponse.json();
      setProposals(proposalsData);

      // Load user voting power
      const votingPowerResponse = await fetch(`/api/governance/voting-power/${userAddress}`);
      const votingPowerData = await votingPowerResponse.json();
      setUserVotingPower(votingPowerData.power);

      // Load user votes
      const votesResponse = await fetch(`/api/governance/votes/${userAddress}`);
      const votesData = await votesResponse.json();
      setVotedProposals(new Set(votesData.map((vote: any) => vote.proposalId)));

      // Load stats
      const statsResponse = await fetch('/api/governance/stats');
      const statsData = await statsResponse.json();
      setStats(statsData);

    } catch (error) {
      console.error('Failed to load governance data:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterProposals = () => {
    let filtered = proposals;

    // Filter by status
    const now = Date.now();
    switch (filterStatus) {
      case 'active':
        filtered = filtered.filter(p => now >= p.startTime && now <= p.endTime && !p.executed);
        break;
      case 'pending':
        filtered = filtered.filter(p => now < p.startTime && !p.executed);
        break;
      case 'ended':
        filtered = filtered.filter(p => now > p.endTime || p.executed);
        break;
    }

    // Filter by type
    if (filterType !== 'all') {
      filtered = filtered.filter(p => p.proposalType.type === filterType);
    }

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter(p =>
        p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.description.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredProposals(filtered);
  };

  const handleVote = async (proposalId: string, voteType: 'YES' | 'NO' | 'ABSTAIN') => {
    try {
      const response = await fetch('/api/governance/vote', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          proposalId,
          voteType,
        }),
      });

      if (response.ok) {
        // Update voted proposals
        setVotedProposals(prev => new Set([...prev, proposalId]));
        
        // Reload proposals
        await loadGovernanceData();
      } else {
        throw new Error('Vote failed');
      }
    } catch (error) {
      console.error('Failed to vote:', error);
    }
  };

  const handleExecute = async (proposalId: string) => {
    try {
      const response = await fetch('/api/governance/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          proposalId,
        }),
      });

      if (response.ok) {
        // Reload proposals
        await loadGovernanceData();
      } else {
        throw new Error('Execution failed');
      }
    } catch (error) {
      console.error('Failed to execute proposal:', error);
    }
  };

  const getProposalTypes = () => {
    const types = new Set(proposals.map(p => p.proposalType.type));
    return Array.from(types);
  };

  const now = Date.now();
  const activeProposals = proposals.filter(p => now >= p.startTime && now <= p.endTime && !p.executed);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="flex items-center space-x-2">
          <RefreshCw className="w-5 h-5 animate-spin text-blue-600" />
          <span className="text-gray-600">Loading governance data...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Governance</h1>
          <p className="text-gray-600">Participate in platform decisions</p>
        </div>
        
        <button
          onClick={onCreateProposal}
          className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Create Proposal</span>
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-xl border border-gray-200 p-6"
        >
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Total Proposals</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalProposals}</p>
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
              <Clock className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Active</p>
              <p className="text-2xl font-bold text-gray-900">{activeProposals.length}</p>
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
            <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
              <Users className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Total Votes</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalVotes.toLocaleString()}</p>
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
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Your Voting Power</p>
              <p className="text-2xl font-bold text-gray-900">{userVotingPower.toLocaleString()}</p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex flex-col md:flex-row md:items-center md:space-x-4 space-y-4 md:space-y-0">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search proposals..."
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
              onChange={(e) => setFilterStatus(e.target.value as any)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="ended">Ended</option>
            </select>
          </div>

          <div className="flex items-center space-x-2">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Types</option>
              {getProposalTypes().map(type => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Proposals List */}
      <div className="space-y-4">
        {filteredProposals.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-6 h-6 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No proposals found</h3>
            <p className="text-gray-600">
              {searchTerm || filterStatus !== 'all' || filterType !== 'all'
                ? 'Try adjusting your filters or search terms'
                : 'No proposals have been created yet'}
            </p>
          </div>
        ) : (
          filteredProposals.map((proposal, index) => (
            <motion.div
              key={proposal.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <ProposalCard
                proposal={proposal}
                userVotingPower={userVotingPower}
                hasVoted={votedProposals.has(proposal.id)}
                onVote={handleVote}
                onExecute={handleExecute}
              />
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};
