export enum VoteType {
  YES = 'YES',
  NO = 'NO',
  ABSTAIN = 'ABSTAIN',
}

export interface ProposalType {
  type: 'TokenTransfer' | 'ParameterChange' | 'ContractUpgrade' | 'TreasuryWithdrawal' | 'Custom';
  data: any;
}

export interface Proposal {
  id: string;
  proposer: string;
  title: string;
  description: string;
  proposalType: ProposalType;
  startTime: number;
  endTime: number;
  quorum: number;
  yesVotes: number;
  noVotes: number;
  abstainVotes: number;
  executed: boolean;
  metadata: Record<string, any>;
}

export interface VotingPower {
  address: string;
  power: number;
  lastUpdated: number;
  delegatedTo?: string;
  delegatedFrom: string[];
}

export interface GovernanceConfig {
  votingToken: string;
  quorumPercentage: number; // Basis points (10000 = 100%)
  votingPeriod: number; // In seconds
  executionDelay: number; // In seconds
  proposalThreshold: number; // Minimum tokens required to propose
  maxProposals: number; // Maximum active proposals
  delegationEnabled: boolean;
  quadraticVoting: boolean;
}

export interface TreasuryConfig {
  authorizedSigners: string[];
  multiSigThreshold: number; // Number of signatures required
  withdrawalLimits: Record<string, number>; // Per-token limits
  timeLockPeriod: number; // In seconds
  emergencySigners: string[];
}

export interface WithdrawalRequest {
  id: string;
  requester: string;
  token: string;
  amount: number;
  recipient: string;
  reason: string;
  createdAt: number;
  executableAt: number;
  signatures: string[];
  executed: boolean;
}

export interface TokenBalance {
  token: string;
  balance: number;
  lastUpdated: number;
}

export interface Delegation {
  delegator: string;
  delegatee: string;
  amount: number;
  startTime: number;
  endTime: number;
  active: boolean;
}

export interface Vote {
  proposalId: string;
  voter: string;
  voteType: VoteType;
  votingPower: number;
  timestamp: number;
}

export interface Deposit {
  from: string;
  token: string;
  amount: number;
  reason: string;
  timestamp: number;
}

export interface EmergencyWithdrawal {
  emergencySigner: string;
  token: string;
  amount: number;
  recipient: string;
  reason: string;
  timestamp: number;
}

export interface GovernanceStats {
  totalProposals: number;
  activeProposals: number;
  totalVotingPower: number;
  recentVotes: Vote[];
  config: GovernanceConfig;
}

export interface TreasuryStats {
  balances: Record<string, number>;
  pendingRequests: WithdrawalRequest[];
  totalValue: number;
  recentDeposits: Deposit[];
  recentWithdrawals: WithdrawalRequest[];
  config: TreasuryConfig;
}
