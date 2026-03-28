import { 
  VulnerabilityReport, 
  VulnerabilityType, 
  Severity, 
  ReportStatus,
  SecurityConfig,
  AuditLog,
  AuditAction
} from './types';
import { StellarService } from '../governance/stellarService';
import { DatabaseService } from '../governance/databaseService';
import { EventEmitter } from 'events';

export class SecurityAuditService extends EventEmitter {
  private stellarService: StellarService;
  private dbService: DatabaseService;
  private config: SecurityConfig;

  constructor(stellarService: StellarService, dbService: DatabaseService) {
    super();
    this.stellarService = stellarService;
    this.dbService = dbService;
    this.config = {
      minBounty: 100,
      maxBounty: 10000,
      reviewPeriod: 7 * 24 * 60 * 60, // 7 days
      requiredReviewers: 2,
      autoPayoutEnabled: false,
      disputeThreshold: 3,
    };
  }

  /**
   * Submit a vulnerability report
   */
  async submitReport(report: {
    reporter: string;
    contractAddress: string;
    vulnerabilityType: VulnerabilityType;
    severity: Severity;
    title: string;
    description: string;
    proofOfConcept: string;
    affectedFunctions: string[];
    cvssScore: number;
    metadata: Record<string, any>;
  }): Promise<string> {
    try {
      // Validate CVSS score
      if (report.cvssScore < 0 || report.cvssScore > 10) {
        throw new Error('CVSS score must be between 0 and 10');
      }

      // Submit to blockchain
      const reportId = await this.stellarService.invokeContract(
        process.env.SECURITY_AUDIT_CONTRACT_ADDRESS!,
        'submit_report',
        {
          reporter: report.reporter,
          contract_address: report.contractAddress,
          vulnerability_type: report.vulnerabilityType,
          severity: report.severity,
          title: report.title,
          description: report.description,
          proof_of_concept: report.proofOfConcept,
          affected_functions: report.affectedFunctions,
          cvss_score: report.cvssScore,
          metadata: report.metadata,
        }
      );

      // Store in database
      const vulnerabilityReport: VulnerabilityReport = {
        id: reportId,
        reporter: report.reporter,
        contractAddress: report.contractAddress,
        vulnerabilityType: report.vulnerabilityType,
        severity: report.severity,
        title: report.title,
        description: report.description,
        proofOfConcept: report.proofOfConcept,
        affectedFunctions: report.affectedFunctions,
        cvssScore: report.cvssScore,
        bountyAmount: this.calculateBounty(report.severity, report.cvssScore),
        status: ReportStatus.SUBMITTED,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        metadata: report.metadata,
      };

      await this.dbService.createVulnerabilityReport(vulnerabilityReport);

      // Emit event
      this.emit('reportSubmitted', vulnerabilityReport);

      return reportId;
    } catch (error) {
      console.error('Error submitting report:', error);
      throw error;
    }
  }

  /**
   * Review a vulnerability report
   */
  async reviewReport(review: {
    reviewer: string;
    reportId: string;
    approved: boolean;
    comment: string;
    severityAdjustment?: Severity;
    cvssAdjustment?: number;
  }): Promise<void> {
    try {
      // Submit review to blockchain
      await this.stellarService.invokeContract(
        process.env.SECURITY_AUDIT_CONTRACT_ADDRESS!,
        'review_report',
        {
          reviewer: review.reviewer,
          report_id: review.reportId,
          approved: review.approved,
          comment: review.comment,
          severity_adjustment: review.severityAdjustment,
          cvss_adjustment: review.cvssAdjustment,
        }
      );

      // Update in database
      await this.dbService.updateVulnerabilityReport(review.reportId, {
        status: review.approved ? ReportStatus.CONFIRMED : ReportStatus.DISPUTED,
        updatedAt: Date.now(),
      });

      // Create audit log
      const auditLog: AuditLog = {
        id: Date.now().toString(),
        reportId: review.reportId,
        auditor: review.reviewer,
        action: AuditAction.REVIEWED,
        comment: review.comment,
        timestamp: Date.now(),
      };

      await this.dbService.createAuditLog(auditLog);

      // Emit event
      this.emit('reportReviewed', {
        reportId: review.reportId,
        reviewer: review.reviewer,
        approved: review.approved,
      });

    } catch (error) {
      console.error('Error reviewing report:', error);
      throw error;
    }
  }

  /**
   * Dispute a vulnerability report
   */
  async disputeReport(dispute: {
    disputer: string;
    reportId: string;
    reason: string;
  }): Promise<void> {
    try {
      // Submit dispute to blockchain
      await this.stellarService.invokeContract(
        process.env.SECURITY_AUDIT_CONTRACT_ADDRESS!,
        'dispute_report',
        {
          disputer: dispute.disputer,
          report_id: dispute.reportId,
          reason: dispute.reason,
        }
      );

      // Update in database
      await this.dbService.updateVulnerabilityReport(dispute.reportId, {
        status: ReportStatus.DISPUTED,
        updatedAt: Date.now(),
      });

      // Create audit log
      const auditLog: AuditLog = {
        id: Date.now().toString(),
        reportId: dispute.reportId,
        auditor: dispute.disputer,
        action: AuditAction.DISPUTED,
        comment: dispute.reason,
        timestamp: Date.now(),
      };

      await this.dbService.createAuditLog(auditLog);

      // Emit event
      this.emit('reportDisputed', {
        reportId: dispute.reportId,
        disputer: dispute.disputer,
        reason: dispute.reason,
      });

    } catch (error) {
      console.error('Error disputing report:', error);
      throw error;
    }
  }

  /**
   * Resolve a vulnerability report
   */
  async resolveReport(resolution: {
    resolver: string;
    reportId: string;
    resolutionComment: string;
  }): Promise<void> {
    try {
      // Submit resolution to blockchain
      await this.stellarService.invokeContract(
        process.env.SECURITY_AUDIT_CONTRACT_ADDRESS!,
        'resolve_report',
        {
          resolver: resolution.resolver,
          report_id: resolution.reportId,
          resolution_comment: resolution.resolutionComment,
        }
      );

      // Update in database
      await this.dbService.updateVulnerabilityReport(resolution.reportId, {
        status: ReportStatus.RESOLVED,
        updatedAt: Date.now(),
      });

      // Create audit log
      const auditLog: AuditLog = {
        id: Date.now().toString(),
        reportId: resolution.reportId,
        auditor: resolution.resolver,
        action: AuditAction.RESOLVED,
        comment: resolution.resolutionComment,
        timestamp: Date.now(),
      };

      await this.dbService.createAuditLog(auditLog);

      // Emit event
      this.emit('reportResolved', {
        reportId: resolution.reportId,
        resolver: resolution.resolver,
      });

    } catch (error) {
      console.error('Error resolving report:', error);
      throw error;
    }
  }

  /**
   * Pay bounty for a resolved report
   */
  async payBounty(reportId: string): Promise<void> {
    try {
      // Submit payment to blockchain
      await this.stellarService.invokeContract(
        process.env.SECURITY_AUDIT_CONTRACT_ADDRESS!,
        'pay_bounty',
        { report_id: reportId }
      );

      // Update in database
      await this.dbService.updateVulnerabilityReport(reportId, {
        status: ReportStatus.PAID,
        updatedAt: Date.now(),
      });

      // Create audit log
      const auditLog: AuditLog = {
        id: Date.now().toString(),
        reportId,
        auditor: process.env.SECURITY_ADMIN_ADDRESS!,
        action: AuditAction.PAID,
        comment: 'Bounty paid',
        timestamp: Date.now(),
      };

      await this.dbService.createAuditLog(auditLog);

      // Emit event
      this.emit('bountyPaid', { reportId });

    } catch (error) {
      console.error('Error paying bounty:', error);
      throw error;
    }
  }

  /**
   * Get vulnerability report details
   */
  async getReport(reportId: string): Promise<VulnerabilityReport | null> {
    try {
      // Get from database first
      const report = await this.dbService.getVulnerabilityReport(reportId);
      if (report) {
        return report;
      }

      // Get from blockchain
      const blockchainReport = await this.stellarService.invokeContract(
        process.env.SECURITY_AUDIT_CONTRACT_ADDRESS!,
        'get_report',
        { report_id: reportId }
      );

      if (blockchainReport) {
        // Convert and store in database
        const report = this.deserializeReport(blockchainReport);
        await this.dbService.createVulnerabilityReport(report);
        return report;
      }

      return null;
    } catch (error) {
      console.error('Error getting report:', error);
      return null;
    }
  }

  /**
   * Get reports by status
   */
  async getReportsByStatus(status: ReportStatus): Promise<VulnerabilityReport[]> {
    try {
      return await this.dbService.getReportsByStatus(status);
    } catch (error) {
      console.error('Error getting reports by status:', error);
      return [];
    }
  }

  /**
   * Get reports by severity
   */
  async getReportsBySeverity(severity: Severity): Promise<VulnerabilityReport[]> {
    try {
      return await this.dbService.getReportsBySeverity(severity);
    } catch (error) {
      console.error('Error getting reports by severity:', error);
      return [];
    }
  }

  /**
   * Get audit logs for a report
   */
  async getAuditLogs(reportId: string): Promise<AuditLog[]> {
    try {
      return await this.dbService.getAuditLogs(reportId);
    } catch (error) {
      console.error('Error getting audit logs:', error);
      return [];
    }
  }

  /**
   * Get security statistics
   */
  async getSecurityStats(): Promise<any> {
    try {
      const [
        totalReports,
        reportsByStatus,
        reportsBySeverity,
        totalBountyPaid,
        averageResolutionTime,
        topReporters,
      ] = await Promise.all([
        this.dbService.getTotalReports(),
        this.dbService.getReportsByStatusCount(),
        this.dbService.getReportsBySeverityCount(),
        this.dbService.getTotalBountyPaid(),
        this.dbService.getAverageResolutionTime(),
        this.dbService.getTopReporters(),
      ]);

      return {
        totalReports,
        reportsByStatus,
        reportsBySeverity,
        totalBountyPaid,
        averageResolutionTime,
        topReporters,
        config: this.config,
      };
    } catch (error) {
      console.error('Error getting security stats:', error);
      return null;
    }
  }

  /**
   * Add authorized reviewer
   */
  async addReviewer(admin: string, reviewer: string): Promise<void> {
    try {
      // Add to blockchain
      await this.stellarService.invokeContract(
        process.env.SECURITY_AUDIT_CONTRACT_ADDRESS!,
        'add_reviewer',
        { admin, reviewer }
      );

      // Add to database
      await this.dbService.addAuthorizedReviewer(reviewer);

      // Emit event
      this.emit('reviewerAdded', { reviewer });

    } catch (error) {
      console.error('Error adding reviewer:', error);
      throw error;
    }
  }

  /**
   * Remove authorized reviewer
   */
  async removeReviewer(admin: string, reviewer: string): Promise<void> {
    try {
      // Remove from blockchain
      await this.stellarService.invokeContract(
        process.env.SECURITY_AUDIT_CONTRACT_ADDRESS!,
        'remove_reviewer',
        { admin, reviewer }
      );

      // Remove from database
      await this.dbService.removeAuthorizedReviewer(reviewer);

      // Emit event
      this.emit('reviewerRemoved', { reviewer });

    } catch (error) {
      console.error('Error removing reviewer:', error);
      throw error;
    }
  }

  /**
   * Update security configuration
   */
  async updateConfig(newConfig: Partial<SecurityConfig>): Promise<void> {
    try {
      this.config = { ...this.config, ...newConfig };
      
      // Store in database
      await this.dbService.updateSecurityConfig(this.config);

      // Emit event
      this.emit('configUpdated', this.config);

    } catch (error) {
      console.error('Error updating config:', error);
      throw error;
    }
  }

  /**
   * Calculate bounty amount based on severity and CVSS score
   */
  private calculateBounty(severity: Severity, cvssScore: number): number {
    let baseAmount: number;

    switch (severity) {
      case Severity.CRITICAL:
        baseAmount = this.config.maxBounty;
        break;
      case Severity.HIGH:
        baseAmount = this.config.maxBounty * 0.75;
        break;
      case Severity.MEDIUM:
        baseAmount = this.config.maxBounty * 0.5;
        break;
      case Severity.LOW:
        baseAmount = this.config.maxBounty * 0.25;
        break;
      case Severity.INFO:
        baseAmount = this.config.minBounty;
        break;
      default:
        baseAmount = this.config.minBounty;
    }

    // Adjust based on CVSS score
    const cvssMultiplier = (cvssScore * 10) / 100;
    const adjustedAmount = baseAmount * cvssMultiplier / 100;

    // Ensure within bounds
    if (adjustedAmount < this.config.minBounty) {
      return this.config.minBounty;
    } else if (adjustedAmount > this.config.maxBounty) {
      return this.config.maxBounty;
    } else {
      return Math.round(adjustedAmount);
    }
  }

  /**
   * Deserialize report from blockchain
   */
  private deserializeReport(blockchainReport: any): VulnerabilityReport {
    return {
      id: blockchainReport.id,
      reporter: blockchainReport.reporter,
      contractAddress: blockchainReport.contract_address,
      vulnerabilityType: blockchainReport.vulnerability_type,
      severity: blockchainReport.severity,
      title: blockchainReport.title,
      description: blockchainReport.description,
      proofOfConcept: blockchainReport.proof_of_concept,
      affectedFunctions: blockchainReport.affected_functions,
      cvssScore: blockchainReport.cvss_score,
      bountyAmount: Number(blockchainReport.bounty_amount),
      status: blockchainReport.status,
      createdAt: Number(blockchainReport.created_at),
      updatedAt: Number(blockchainReport.updated_at),
      metadata: blockchainReport.metadata,
    };
  }

  /**
   * Get pending reviews
   */
  async getPendingReviews(): Promise<VulnerabilityReport[]> {
    try {
      return await this.dbService.getReportsByStatus(ReportStatus.UNDER_REVIEW);
    } catch (error) {
      console.error('Error getting pending reviews:', error);
      return [];
    }
  }

  /**
   * Get reports awaiting payment
   */
  async getReportsAwaitingPayment(): Promise<VulnerabilityReport[]> {
    try {
      return await this.dbService.getReportsByStatus(ReportStatus.RESOLVED);
    } catch (error) {
      console.error('Error getting reports awaiting payment:', error);
      return [];
    }
  }

  /**
   * Auto-payout bounties for resolved reports
   */
  async autoPayoutBounties(): Promise<void> {
    if (!this.config.autoPayoutEnabled) {
      return;
    }

    try {
      const resolvedReports = await this.getReportsAwaitingPayment();
      
      for (const report of resolvedReports) {
        await this.payBounty(report.id);
      }

      this.emit('autoPayoutCompleted', {
        count: resolvedReports.length,
      });

    } catch (error) {
      console.error('Error in auto-payout:', error);
    }
  }

  /**
   * Validate report submission
   */
  validateReportSubmission(report: any): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!report.title || report.title.trim().length === 0) {
      errors.push('Title is required');
    }

    if (!report.description || report.description.trim().length === 0) {
      errors.push('Description is required');
    }

    if (!report.proofOfConcept || report.proofOfConcept.trim().length === 0) {
      errors.push('Proof of concept is required');
    }

    if (report.cvssScore < 0 || report.cvssScore > 10) {
      errors.push('CVSS score must be between 0 and 10');
    }

    if (!report.contractAddress || !this.stellarService.validateAddress(report.contractAddress)) {
      errors.push('Valid contract address is required');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Get reviewer workload
   */
  async getReviewerWorkload(reviewer: string): Promise<number> {
    try {
      return await this.dbService.getReviewerWorkload(reviewer);
    } catch (error) {
      console.error('Error getting reviewer workload:', error);
      return 0;
    }
  }

  /**
   * Assign reports to reviewers
   */
  async assignReportToReviewer(reportId: string, reviewer: string): Promise<void> {
    try {
      await this.dbService.assignReportToReviewer(reportId, reviewer);

      this.emit('reportAssigned', {
        reportId,
        reviewer,
      });

    } catch (error) {
      console.error('Error assigning report to reviewer:', error);
      throw error;
    }
  }
}
