use soroban_sdk::{contract, contractimpl, contracttype, Address, Env, String, Vec, Map, Symbol, UInt128, IntoVal};
use soroban_sdk::crypto::Hash;

#[contracttype]
pub struct VulnerabilityReport {
    pub id: UInt128,
    pub reporter: Address,
    pub contract_address: Address,
    pub vulnerability_type: VulnerabilityType,
    pub severity: Severity,
    pub title: String,
    pub description: String,
    pub proof_of_concept: String,
    pub affected_functions: Vec<String>,
    pub cvss_score: u32, // 0-10
    pub bounty_amount: UInt128,
    pub status: ReportStatus,
    pub created_at: UInt128,
    pub updated_at: UInt128,
    pub metadata: Map<Symbol, String>,
}

#[contracttype]
pub enum VulnerabilityType {
    Reentrancy,
    IntegerOverflow,
    AccessControl,
    LogicError,
    DenialOfService,
    FrontRunning,
    FlashLoanAttack,
    OracleManipulation,
    GasExhaustion,
    UnauthorizedAccess,
    Other(String),
}

#[contracttype]
pub enum Severity {
    Critical,
    High,
    Medium,
    Low,
    Info,
}

#[contracttype]
pub enum ReportStatus {
    Submitted,
    UnderReview,
    Confirmed,
    Disputed,
    Resolved,
    Paid,
    FalsePositive,
}

#[contracttype]
pub struct SecurityConfig {
    pub min_bounty: UInt128,
    pub max_bounty: UInt128,
    pub review_period: UInt128, // In seconds
    pub required_reviewers: u32,
    pub auto_payout_enabled: bool,
    pub dispute_threshold: u32, // Number of disputes needed to flag
}

#[contracttype]
pub struct AuditLog {
    pub id: UInt128,
    pub report_id: UInt128,
    pub auditor: Address,
    pub action: AuditAction,
    pub comment: String,
    pub timestamp: UInt128,
}

#[contracttype]
pub enum AuditAction {
    Created,
    Reviewed,
    Confirmed,
    Disputed,
    Resolved,
    Paid,
}

const REPORT_COUNTER: Symbol = Symbol::new(&"REPORT_COUNTER");
const REPORTS: Symbol = Symbol::new(&"REPORTS");
const AUDIT_LOGS: Symbol = Symbol::new(&"AUDIT_LOGS");
const CONFIG: Symbol = Symbol::new(&"CONFIG");
const REVIEWERS: Symbol = Symbol::new(&"REVIEWERS");
const DISPUTES: Symbol = Symbol::new(&"DISPUTES");

#[contract]
pub struct SecurityAuditContract;

#[contractimpl]
impl SecurityAuditContract {
    /// Initialize the security audit contract
    pub fn initialize(
        env: Env,
        admin: Address,
        min_bounty: UInt128,
        max_bounty: UInt128,
        review_period: UInt128,
        required_reviewers: u32,
    ) {
        if env.storage().instance().has(&CONFIG) {
            panic!("already initialized");
        }

        let config = SecurityConfig {
            min_bounty,
            max_bounty,
            review_period,
            required_reviewers,
            auto_payout_enabled: false,
            dispute_threshold: 3,
        };

        env.storage().instance().set(&CONFIG, &config);
        env.storage().instance().set(&REPORT_COUNTER, &UInt128::from(0u32));
        env.storage().instance().set(&REVIEWERS, &Vec::new(&env));
    }

    /// Submit a vulnerability report
    pub fn submit_report(
        env: Env,
        reporter: Address,
        contract_address: Address,
        vulnerability_type: VulnerabilityType,
        severity: Severity,
        title: String,
        description: String,
        proof_of_concept: String,
        affected_functions: Vec<String>,
        cvss_score: u32,
        metadata: Map<Symbol, String>,
    ) -> UInt128 {
        let config: SecurityConfig = env.storage().instance().get(&CONFIG).unwrap();
        
        // Validate CVSS score
        if cvss_score > 10 {
            panic!("invalid CVSS score");
        }

        let report_id = env.storage().instance().get::<_, UInt128>(&REPORT_COUNTER)
            .unwrap_or(UInt128::from(0u32)) + UInt128::from(1u32);

        let current_time = env.ledger().timestamp();
        let report = VulnerabilityReport {
            id: report_id,
            reporter: reporter.clone(),
            contract_address,
            vulnerability_type,
            severity: severity.clone(),
            title,
            description,
            proof_of_concept,
            affected_functions,
            cvss_score,
            bounty_amount: Self::calculate_bounty(severity, cvss_score, &config),
            status: ReportStatus::Submitted,
            created_at: current_time,
            updated_at: current_time,
            metadata,
        };

        env.storage().instance().set(&REPORT_COUNTER, &report_id);
        env.storage().instance().set(&Symbol::new(&format!("REPORT_{}", report_id)), &report);

        // Log the submission
        Self::log_audit_action(
            env,
            report_id,
            reporter,
            AuditAction::Created,
            String::from_str(&env, "Report submitted"),
        );

        // Emit report submitted event
        env.events().publish(
            (Symbol::new(&"REPORT_SUBMITTED"), report_id),
            (reporter, contract_address, severity),
        );

        report_id
    }

    /// Review a vulnerability report
    pub fn review_report(
        env: Env,
        reviewer: Address,
        report_id: UInt128,
        approved: bool,
        comment: String,
        severity_adjustment: Option<Severity>,
        cvss_adjustment: Option<u32>,
    ) {
        let config: SecurityConfig = env.storage().instance().get(&CONFIG).unwrap();
        
        // Verify reviewer is authorized
        let reviewers: Vec<Address> = env.storage().instance().get(&REVIEWERS).unwrap();
        if !reviewers.contains(&reviewer) {
            panic!("unauthorized reviewer");
        }

        let report_key = Symbol::new(&format!("REPORT_{}", report_id));
        let mut report: VulnerabilityReport = env.storage().instance().get(&report_key)
            .unwrap_or_else(|| panic!("report not found"));

        // Check if report is in reviewable state
        match report.status {
            ReportStatus::Submitted | ReportStatus::UnderReview => {
                // Continue
            }
            _ => panic!("report not in reviewable state"),
        }

        // Update report status and details
        if approved {
            report.status = ReportStatus::Confirmed;
            
            // Apply adjustments if provided
            if let Some(adjustment) = severity_adjustment {
                report.severity = adjustment;
            }
            if let Some(cvss_adj) = cvss_adjustment {
                report.cvss_score = cvss_adj;
            }
            
            // Recalculate bounty
            report.bounty_amount = Self::calculate_bounty(report.severity, report.cvss_score, &config);
        } else {
            report.status = ReportStatus::Disputed;
        }

        report.updated_at = env.ledger().timestamp();

        env.storage().instance().set(&report_key, &report);

        // Log the review
        Self::log_audit_action(
            env,
            report_id,
            reviewer,
            AuditAction::Reviewed,
            comment,
        );

        // Emit review event
        env.events().publish(
            (Symbol::new(&"REPORT_REVIEWED"), report_id),
            (reviewer, approved, report.status),
        );
    }

    /// Dispute a vulnerability report
    pub fn dispute_report(
        env: Env,
        disputer: Address,
        report_id: UInt128,
        reason: String,
    ) {
        let report_key = Symbol::new(&format!("REPORT_{}", report_id));
        let mut report: VulnerabilityReport = env.storage().instance().get(&report_key)
            .unwrap_or_else(|| panic!("report not found"));

        // Check if report can be disputed
        match report.status {
            ReportStatus::Confirmed | ReportStatus::Resolved => {
                // Continue
            }
            _ => panic!("report cannot be disputed in current state"),
        }

        // Add dispute
        let dispute_key = Symbol::new(&format!("DISPUTES_{}", report_id));
        let mut disputes: Vec<Address> = env.storage().instance().get(&dispute_key)
            .unwrap_or(Vec::new(&env));
        
        if disputes.contains(&disputer) {
            panic!("already disputed this report");
        }

        disputes.push_back(disputer.clone());
        env.storage().instance().set(&dispute_key, &disputes);

        // Check dispute threshold
        let config: SecurityConfig = env.storage().instance().get(&CONFIG).unwrap();
        if disputes.len() >= config.dispute_threshold as u32 {
            report.status = ReportStatus::Disputed;
            report.updated_at = env.ledger().timestamp();
            env.storage().instance().set(&report_key, &report);
        }

        // Log the dispute
        Self::log_audit_action(
            env,
            report_id,
            disputer,
            AuditAction::Disputed,
            reason,
        );

        // Emit dispute event
        env.events().publish(
            (Symbol::new(&"REPORT_DISPUTED"), report_id),
            (disputer, disputes.len()),
        );
    }

    /// Resolve a vulnerability report and pay bounty
    pub fn resolve_report(
        env: Env,
        resolver: Address,
        report_id: UInt128,
        resolution_comment: String,
    ) {
        let config: SecurityConfig = env.storage().instance().get(&CONFIG).unwrap();
        
        // Verify resolver is authorized
        let reviewers: Vec<Address> = env.storage().instance().get(&REVIEWERS).unwrap();
        if !reviewers.contains(&resolver) {
            panic!("unauthorized resolver");
        }

        let report_key = Symbol::new(&format!("REPORT_{}", report_id));
        let mut report: VulnerabilityReport = env.storage().instance().get(&report_key)
            .unwrap_or_else(|| panic!("report not found"));

        // Check if report is in resolvable state
        match report.status {
            ReportStatus::Confirmed => {
                // Continue
            }
            _ => panic!("report not in resolvable state"),
        }

        // Update status
        report.status = ReportStatus::Resolved;
        report.updated_at = env.ledger().timestamp();

        env.storage().instance().set(&report_key, &report);

        // Log the resolution
        Self::log_audit_action(
            env,
            report_id,
            resolver,
            AuditAction::Resolved,
            resolution_comment,
        );

        // Emit resolution event
        env.events().publish(
            (Symbol::new(&"REPORT_RESOLVED"), report_id),
            (resolver, report.bounty_amount),
        );

        // Auto-payout if enabled
        if config.auto_payout_enabled {
            Self::pay_bounty(env, report_id);
        }
    }

    /// Pay bounty for a resolved report
    pub fn pay_bounty(env: Env, report_id: UInt128) {
        let report_key = Symbol::new(&format!("REPORT_{}", report_id));
        let mut report: VulnerabilityReport = env.storage().instance().get(&report_key)
            .unwrap_or_else(|| panic!("report not found"));

        // Check if report is payable
        match report.status {
            ReportStatus::Resolved => {
                // Continue
            }
            _ => panic!("report not payable"),
        }

        if report.status == ReportStatus::Paid {
            panic!("bounty already paid");
        }

        // Transfer bounty to reporter
        // Note: This would require token integration
        // For now, we'll just mark as paid
        
        report.status = ReportStatus::Paid;
        report.updated_at = env.ledger().timestamp();

        env.storage().instance().set(&report_key, &report);

        // Log the payment
        Self::log_audit_action(
            env,
            report_id,
            env.current_contract_address(),
            AuditAction::Paid,
            String::from_str(&env, "Bounty paid"),
        );

        // Emit payment event
        env.events().publish(
            (Symbol::new(&"BOUNTY_PAID"), report_id),
            (report.reporter, report.bounty_amount),
        );
    }

    /// Add authorized reviewer
    pub fn add_reviewer(env: Env, admin: Address, reviewer: Address) {
        // This should check if caller is admin
        // For now, we'll assume admin is the contract deployer
        
        let mut reviewers: Vec<Address> = env.storage().instance().get(&REVIEWERS).unwrap();
        
        if reviewers.contains(&reviewer) {
            panic!("reviewer already exists");
        }

        reviewers.push_back(reviewer.clone());
        env.storage().instance().set(&REVIEWERS, &reviewers);

        // Emit reviewer added event
        env.events().publish(
            Symbol::new(&"REVIEWER_ADDED"),
            reviewer,
        );
    }

    /// Remove authorized reviewer
    pub fn remove_reviewer(env: Env, admin: Address, reviewer: Address) {
        // This should check if caller is admin
        
        let mut reviewers: Vec<Address> = env.storage().instance().get(&REVIEWERS).unwrap();
        
        if let Some(index) = reviewers.iter().position(|x| x == &reviewer) {
            reviewers.remove(index);
            env.storage().instance().set(&REVIEWERS, &reviewers);

            // Emit reviewer removed event
            env.events().publish(
                Symbol::new(&"REVIEWER_REMOVED"),
                reviewer,
            );
        } else {
            panic!("reviewer not found");
        }
    }

    /// Get vulnerability report details
    pub fn get_report(env: Env, report_id: UInt128) -> VulnerabilityReport {
        let report_key = Symbol::new(&format!("REPORT_{}", report_id));
        env.storage().instance().get(&report_key)
            .unwrap_or_else(|| panic!("report not found"))
    }

    /// Get reports by status
    pub fn get_reports_by_status(env: Env, status: ReportStatus) -> Vec<VulnerabilityReport> {
        let mut reports = Vec::new(&env);
        let counter = env.storage().instance().get::<_, UInt128>(&REPORT_COUNTER)
            .unwrap_or(UInt128::from(0u32));

        for i in 1..=counter {
            let report_key = Symbol::new(&format!("REPORT_{}", i));
            if let Some(report) = env.storage().instance().get::<_, VulnerabilityReport>(&report_key) {
                if matches!(report.status, status) {
                    reports.push_back(report);
                }
            }
        }

        reports
    }

    /// Get reports by severity
    pub fn get_reports_by_severity(env: Env, severity: Severity) -> Vec<VulnerabilityReport> {
        let mut reports = Vec::new(&env);
        let counter = env.storage().instance().get::<_, UInt128>(&REPORT_COUNTER)
            .unwrap_or(UInt128::from(0u32));

        for i in 1..=counter {
            let report_key = Symbol::new(&format!("REPORT_{}", i));
            if let Some(report) = env.storage().instance().get::<_, VulnerabilityReport>(&report_key) {
                if matches!(report.severity, severity) {
                    reports.push_back(report);
                }
            }
        }

        reports
    }

    /// Get audit logs for a report
    pub fn get_audit_logs(env: Env, report_id: UInt128) -> Vec<AuditLog> {
        let mut logs = Vec::new(&env);
        let counter = env.storage().instance().get::<_, UInt128>(&REPORT_COUNTER)
            .unwrap_or(UInt128::from(0u32));

        for i in 1..=counter {
            let log_key = Symbol::new(&format!("LOG_{}", i));
            if let Some(log) = env.storage().instance().get::<_, AuditLog>(&log_key) {
                if log.report_id == report_id {
                    logs.push_back(log);
                }
            }
        }

        logs
    }

    /// Get security statistics
    pub fn get_security_stats(env: Env) -> SecurityStats {
        let mut stats = SecurityStats {
            total_reports: 0,
            reports_by_status: Map::new(&env),
            reports_by_severity: Map::new(&env),
            total_bounty_paid: UInt128::from(0u32),
            average_resolution_time: UInt128::from(0u32),
            top_reporters: Vec::new(&env),
        };

        let counter = env.storage().instance().get::<_, UInt128>(&REPORT_COUNTER)
            .unwrap_or(UInt128::from(0u32));

        for i in 1..=counter {
            let report_key = Symbol::new(&format!("REPORT_{}", i));
            if let Some(report) = env.storage().instance().get::<_, VulnerabilityReport>(&report_key) {
                stats.total_reports += 1;

                // Count by status
                let status_count = stats.reports_by_status
                    .get(Self::status_to_symbol(&report.status))
                    .unwrap_or(UInt128::from(0u32));
                stats.reports_by_status.set(
                    Self::status_to_symbol(&report.status),
                    status_count + UInt128::from(1u32),
                );

                // Count by severity
                let severity_count = stats.reports_by_severity
                    .get(Self::severity_to_symbol(&report.severity))
                    .unwrap_or(UInt128::from(0u32));
                stats.reports_by_severity.set(
                    Self::severity_to_symbol(&report.severity),
                    severity_count + UInt128::from(1u32),
                );

                // Sum paid bounties
                if matches!(report.status, ReportStatus::Paid) {
                    stats.total_bounty_paid += report.bounty_amount;
                }
            }
        }

        stats
    }

    /// Helper function to calculate bounty amount
    fn calculate_bounty(severity: Severity, cvss_score: u32, config: &SecurityConfig) -> UInt128 {
        let base_amount = match severity {
            Severity::Critical => config.max_bounty,
            Severity::High => config.max_bounty * UInt128::from(75u32) / UInt128::from(100u32),
            Severity::Medium => config.max_bounty * UInt128::from(50u32) / UInt128::from(100u32),
            Severity::Low => config.max_bounty * UInt128::from(25u32) / UInt128::from(100u32),
            Severity::Info => config.min_bounty,
        };

        // Adjust based on CVSS score
        let cvss_multiplier = UInt128::from(cvss_score) * UInt128::from(10u32) / UInt128::from(100u32);
        let adjusted_amount = base_amount * cvss_multiplier / UInt128::from(100u32);

        // Ensure within bounds
        if adjusted_amount < config.min_bounty {
            config.min_bounty
        } else if adjusted_amount > config.max_bounty {
            config.max_bounty
        } else {
            adjusted_amount
        }
    }

    /// Helper function to log audit actions
    fn log_audit_action(env: Env, report_id: UInt128, auditor: Address, action: AuditAction, comment: String) {
        let log_id = env.storage().instance().get::<_, UInt128>(&REPORT_COUNTER)
            .unwrap_or(UInt128::from(0u32)) + UInt128::from(1u32);

        let log = AuditLog {
            id: log_id,
            report_id,
            auditor,
            action,
            comment,
            timestamp: env.ledger().timestamp(),
        };

        env.storage().instance().set(&Symbol::new(&format!("LOG_{}", log_id)), &log);
    }

    /// Helper function to convert status to symbol
    fn status_to_symbol(status: &ReportStatus) -> Symbol {
        match status {
            ReportStatus::Submitted => Symbol::new(&"submitted"),
            ReportStatus::UnderReview => Symbol::new(&"under_review"),
            ReportStatus::Confirmed => Symbol::new(&"confirmed"),
            ReportStatus::Disputed => Symbol::new(&"disputed"),
            ReportStatus::Resolved => Symbol::new(&"resolved"),
            ReportStatus::Paid => Symbol::new(&"paid"),
            ReportStatus::FalsePositive => Symbol::new(&"false_positive"),
        }
    }

    /// Helper function to convert severity to symbol
    fn severity_to_symbol(severity: &Severity) -> Symbol {
        match severity {
            Severity::Critical => Symbol::new(&"critical"),
            Severity::High => Symbol::new(&"high"),
            Severity::Medium => Symbol::new(&"medium"),
            Severity::Low => Symbol::new(&"low"),
            Severity::Info => Symbol::new(&"info"),
        }
    }
}

#[contracttype]
pub struct SecurityStats {
    pub total_reports: UInt128,
    pub reports_by_status: Map<Symbol, UInt128>,
    pub reports_by_severity: Map<Symbol, UInt128>,
    pub total_bounty_paid: UInt128,
    pub average_resolution_time: UInt128,
    pub top_reporters: Vec<Address>,
}
