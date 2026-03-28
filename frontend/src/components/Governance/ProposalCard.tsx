import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Vote,
  Clock,
  Users,
  CheckCircle,
  XCircle,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Share2
} from 'lucide-react';

interface ProposalCardProps {
  proposal: {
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
  };
  userVotingPower: number;
  hasVoted: boolean;
  onVote: (proposalId: string, voteType: 'YES' | 'NO' | 'ABSTAIN') => void;
  onExecute?: (proposalId: string) => void;
}

export const ProposalCard: React.FC<ProposalCardProps> = ({
  proposal,
  userVotingPower,
  hasVoted,
  onVote,
  onExecute
}) => {
  const [expanded, setExpanded] = useState(false);
  const [selectedVote, setSelectedVote] = useState<'YES' | 'NO' | 'ABSTAIN' | null>(null);
  const [isVoting, setIsVoting] = useState(false);

  const now = Date.now();
  const isActive = now >= proposal.startTime && now <= proposal.endTime && !proposal.executed;
  const isPending = now < proposal.startTime && !proposal.executed;
  const isEnded = now > proposal.endTime || proposal.executed;
  const totalVotes = proposal.yesVotes + proposal.noVotes + proposal.abstainVotes;
  const quorumReached = totalVotes >= proposal.quorum;
  const passed = proposal.yesVotes > proposal.noVotes && quorumReached;

  const timeRemaining = proposal.endTime - now;
  const daysRemaining = Math.floor(timeRemaining / (1000 * 60 * 60 * 24));
  const hoursRemaining = Math.floor((timeRemaining % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

  const handleVote = async (voteType: 'YES' | 'NO' | 'ABSTAIN') => {
    if (hasVoted || !isActive) return;
    
    setIsVoting(true);
    try {
      await onVote(proposal.id, voteType);
      setSelectedVote(voteType);
    } catch (error) {
      console.error('Vote failed:', error);
    } finally {
      setIsVoting(false);
    }
  };

  const handleExecute = async () => {
    if (!onExecute || !passed || proposal.executed) return;
    
    try {
      await onExecute(proposal.id);
    } catch (error) {
      console.error('Execution failed:', error);
    }
  };

  const getProposalTypeIcon = (type: string) => {
    switch (type) {
      case 'TokenTransfer':
        return <Share2 className="w-4 h-4" />;
      case 'ParameterChange':
        return <AlertCircle className="w-4 h-4" />;
      case 'ContractUpgrade':
        return <ExternalLink className="w-4 h-4" />;
      case 'TreasuryWithdrawal':
        return <Users className="w-4 h-4" />;
      default:
        return <Vote className="w-4 h-4" />;
    }
  };

  const getProposalTypeColor = (type: string) => {
    switch (type) {
      case 'TokenTransfer':
        return 'bg-blue-100 text-blue-700';
      case 'ParameterChange':
        return 'bg-purple-100 text-purple-700';
      case 'ContractUpgrade':
        return 'bg-orange-100 text-orange-700';
      case 'TreasuryWithdrawal':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const getVotePercentage = (votes: number) => {
    return totalVotes > 0 ? (votes / totalVotes) * 100 : 0;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1">
            <div className="flex items-center space-x-2 mb-2">
              <span className={`inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${getProposalTypeColor(proposal.proposalType.type)}`}>
                {getProposalTypeIcon(proposal.proposalType.type)}
                <span>{proposal.proposalType.type}</span>
              </span>
              
              {proposal.executed && (
                <span className="inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">
                  <CheckCircle className="w-3 h-3" />
                  <span>Executed</span>
                </span>
              )}
              
              {passed && !proposal.executed && (
                <span className="inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700">
                  <Clock className="w-3 h-3" />
                  <span>Ready to Execute</span>
                </span>
              )}
            </div>
            
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {proposal.title}
            </h3>
            
            <p className="text-gray-600 text-sm line-clamp-2">
              {proposal.description}
            </p>
          </div>
          
          <button
            onClick={() => setExpanded(!expanded)}
            className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
          >
            {expanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </button>
        </div>

        {/* Status */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-4 text-sm">
            <div className="flex items-center space-x-1">
              <Clock className="w-4 h-4 text-gray-400" />
              <span className="text-gray-600">
                {isActive && daysRemaining > 0 && `${daysRemaining}d ${hoursRemaining}h left`}
                {isActive && daysRemaining === 0 && `${hoursRemaining}h left`}
                {isPending && 'Not started'}
                {isEnded && 'Ended'}
              </span>
            </div>
            
            <div className="flex items-center space-x-1">
              <Users className="w-4 h-4 text-gray-400" />
              <span className="text-gray-600">
                {totalVotes.toLocaleString()} votes
              </span>
            </div>
            
            <div className="flex items-center space-x-1">
              <span className={`w-2 h-2 rounded-full ${quorumReached ? 'bg-green-500' : 'bg-red-500'}`} />
              <span className="text-gray-600">
                Quorum {quorumReached ? 'reached' : 'not reached'}
              </span>
            </div>
          </div>
          
          {hasVoted && (
            <span className="text-xs font-medium text-green-600">
              You voted
            </span>
          )}
        </div>

        {/* Vote Results */}
        <div className="space-y-2 mb-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-green-600">Yes</span>
            <span className="text-sm text-gray-600">{proposal.yesVotes.toLocaleString()} ({getVotePercentage(proposal.yesVotes).toFixed(1)}%)</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className="bg-green-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${getVotePercentage(proposal.yesVotes)}%` }}
            />
          </div>
          
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-red-600">No</span>
            <span className="text-sm text-gray-600">{proposal.noVotes.toLocaleString()} ({getVotePercentage(proposal.noVotes).toFixed(1)}%)</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className="bg-red-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${getVotePercentage(proposal.noVotes)}%` }}
            />
          </div>
          
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-gray-600">Abstain</span>
            <span className="text-sm text-gray-600">{proposal.abstainVotes.toLocaleString()} ({getVotePercentage(proposal.abstainVotes).toFixed(1)}%)</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className="bg-gray-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${getVotePercentage(proposal.abstainVotes)}%` }}
            />
          </div>
        </div>

        {/* Voting Actions */}
        {isActive && !hasVoted && (
          <div className="flex space-x-2">
            <button
              onClick={() => handleVote('YES')}
              disabled={isVoting}
              className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors ${
                selectedVote === 'YES'
                  ? 'bg-green-600 text-white'
                  : 'bg-green-100 text-green-700 hover:bg-green-200'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {isVoting && selectedVote === 'YES' ? 'Voting...' : 'Vote Yes'}
            </button>
            
            <button
              onClick={() => handleVote('NO')}
              disabled={isVoting}
              className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors ${
                selectedVote === 'NO'
                  ? 'bg-red-600 text-white'
                  : 'bg-red-100 text-red-700 hover:bg-red-200'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {isVoting && selectedVote === 'NO' ? 'Voting...' : 'Vote No'}
            </button>
            
            <button
              onClick={() => handleVote('ABSTAIN')}
              disabled={isVoting}
              className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors ${
                selectedVote === 'ABSTAIN'
                  ? 'bg-gray-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {isVoting && selectedVote === 'ABSTAIN' ? 'Voting...' : 'Abstain'}
            </button>
          </div>
        )}

        {/* Execute Button */}
        {passed && !proposal.executed && onExecute && (
          <button
            onClick={handleExecute}
            className="w-full px-4 py-2 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 transition-colors"
          >
            Execute Proposal
          </button>
        )}
      </div>

      {/* Expanded Content */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            className="border-t border-gray-200"
          >
            <div className="p-6 space-y-4">
              {/* Proposal Details */}
              <div>
                <h4 className="font-medium text-gray-900 mb-2">Proposal Details</h4>
                <div className="bg-gray-50 rounded-lg p-4">
                  <pre className="text-sm text-gray-700 whitespace-pre-wrap">
                    {JSON.stringify(proposal.proposalType.data, null, 2)}
                  </pre>
                </div>
              </div>

              {/* Metadata */}
              {Object.keys(proposal.metadata).length > 0 && (
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Additional Information</h4>
                  <div className="bg-gray-50 rounded-lg p-4">
                    {Object.entries(proposal.metadata).map(([key, value]) => (
                      <div key={key} className="flex justify-between py-1">
                        <span className="text-sm font-medium text-gray-700">{key}:</span>
                        <span className="text-sm text-gray-600">{String(value)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Voting Power Info */}
              {userVotingPower > 0 && (
                <div className="bg-blue-50 rounded-lg p-4">
                  <h4 className="font-medium text-blue-900 mb-2">Your Voting Power</h4>
                  <p className="text-sm text-blue-700">
                    You have {userVotingPower.toLocaleString()} voting power available.
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
