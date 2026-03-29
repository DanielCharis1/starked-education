export enum VulnerabilityType {
  REENTRANCY = 'REENTRANCY',
  INTEGER_OVERFLOW = 'INTEGER_OVERFLOW',
  ACCESS_CONTROL = 'ACCESS_CONTROL',
  LOGIC_ERROR = 'LOGIC_ERROR',
  DENIAL_OF_SERVICE = 'DENIAL_OF_SERVICE',
  FRONT_RUNNING = 'FRONT_RUNNING',
  FLASH_LOAN_ATTACK = 'FLASH_LOAN_ATTACK',
  ORACLE_MANIPULATION = 'ORACLE_MANIPULATION',
  GAS_EXHAUSTION = 'GAS_EXHAUSTION',
  UNAUTHORIZED_ACCESS = 'UNAUTHORIZED_ACCESS',
  OTHER = 'OTHER',
}

export enum Severity {
  CRITICAL = 'CRITICAL',
  HIGH = 'HIGH',
  MEDIUM = 'MEDIUM',
  LOW = 'LOW',
  INFO = 'INFO',
}

export enum ReportStatus {
  SUBMITTED = 'SUBMITTED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  CONFIRMED = 'CONFIRMED',
  DISPUTED = 'DISPUTED',
  RESOLVED = 'RESOLVED',
  PAID = 'PAID',
  FALSE_POSITIVE = 'FALSE_POSITIVE',
}

export enum AuditAction {
  CREATED = 'CREATED',
  REVIEWED = 'REVIEWED',
  CONFIRMED = 'CONFIRMED',
  DISPUTED = 'DISPUTED',
  RESOLVED = 'RESOLVED',
  PAID = 'PAID',
}

export interface VulnerabilityReport {
  id: string;
  reporter: string;
  contractAddress: string;
  vulnerabilityType: VulnerabilityType;
  severity: Severity;
  title: string;
  description: string;
  proofOfConcept: string;
  affectedFunctions: string[];
  cvssScore: number;
  bountyAmount: number;
  status: ReportStatus;
  createdAt: number;
  updatedAt: number;
  metadata: Record<string, any>;
}

export interface SecurityConfig {
  minBounty: number;
  maxBounty: number;
  reviewPeriod: number; // In seconds
  requiredReviewers: number;
  autoPayoutEnabled: boolean;
  disputeThreshold: number;
}

export interface AuditLog {
  id: string;
  reportId: string;
  auditor: string;
  action: AuditAction;
  comment: string;
  timestamp: number;
}

export enum ScanType {
  FULL_AUDIT = 'FULL_AUDIT',
  QUICK_SCAN = 'QUICK_SCAN',
  CUSTOM = 'CUSTOM',
}

export enum ScanStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}

export interface VulnerabilityFinding {
  id: string;
  title: string;
  description: string;
  severity: Severity;
  confidence: number; // 0-100
  location: string; // Function or line number
  recommendation: string;
  cweId?: string;
  cvssScore?: number;
}

export interface ScanResult {
  id: string;
  scannerAddress: string;
  targetContract: string;
  scanType: ScanType;
  vulnerabilitiesFound: VulnerabilityFinding[];
  scanTimestamp: number;
  scanDuration: number; // In seconds
  gasUsed: number;
  status: ScanStatus;
  metadata: Record<string, any>;
}

export interface MonitoringConfig {
  autoScanEnabled: boolean;
  scanInterval: number; // In seconds
  alertThreshold: Severity;
  authorizedScanners: string[];
  gasLimitPerScan: number;
}

export interface MonitoringStats {
  totalScans: number;
  scansByStatus: Record<string, number>;
  scansByType: Record<string, number>;
  totalVulnerabilitiesFound: number;
  vulnerabilitiesBySeverity: Record<string, number>;
  averageScanDuration: number;
  totalGasUsed: number;
  activeScansCount: number;
}

export enum AlertType {
  SUSPICIOUS_ACTIVITY = 'SUSPICIOUS_ACTIVITY',
  VULNERABILITY_DETECTED = 'VULNERABILITY_DETECTED',
  UNAUTHORIZED_ACCESS = 'UNAUTHORIZED_ACCESS',
  REENTRANCY_ATTEMPT = 'REENTRANCY_ATTEMPT',
  LARGE_TRANSFER = 'LARGE_TRANSFER',
  CONTRACT_UPGRADE = 'CONTRACT_UPGRADE',
  CONFIGURATION_CHANGE = 'CONFIGURATION_CHANGE',
  OTHER = 'OTHER',
}

export interface SecurityAlert {
  id: string;
  alertType: AlertType;
  severity: Severity;
  sourceContract: string;
  description: string;
  affectedAddresses: string[];
  transactionHash?: string;
  blockNumber: number;
  timestamp: number;
  acknowledged: boolean;
  metadata: Record<string, any>;
}

export interface AlertRule {
  id: string;
  name: string;
  description: string;
  alertType: AlertType;
  severityThreshold: Severity;
  conditions: AlertCondition[];
  enabled: boolean;
  createdAt: number;
  lastTriggered?: number;
}

export interface AlertCondition {
  field: string;
  operator: ComparisonOperator;
  value: string;
}

export enum ComparisonOperator {
  EQUALS = 'EQUALS',
  NOT_EQUALS = 'NOT_EQUALS',
  GREATER_THAN = 'GREATER_THAN',
  LESS_THAN = 'LESS_THAN',
  CONTAINS = 'CONTAINS',
  NOT_CONTAINS = 'NOT_CONTAINS',
}

export interface NotificationConfig {
  emailEnabled: boolean;
  webhookEnabled: boolean;
  webhookUrl: string;
  notificationChannels: string[];
  escalationRules: EscalationRule[];
}

export interface EscalationRule {
  condition: string;
  delay: number; // In seconds
  action: EscalationAction;
}

export enum EscalationAction {
  SEND_EMAIL = 'SEND_EMAIL',
  CALL_WEBHOOK = 'CALL_WEBHOOK',
  PAUSE_CONTRACT = 'PAUSE_CONTRACT',
  REQUIRE_MANUAL_REVIEW = 'REQUIRE_MANUAL_REVIEW',
}

export interface ThreatStats {
  totalAlerts: number;
  alertsBySeverity: Record<string, number>;
  alertsByType: Record<string, number>;
  unacknowledgedAlerts: number;
  averageResponseTime: number;
  mostActiveSources: string[];
  recentAlerts: SecurityAlert[];
}
