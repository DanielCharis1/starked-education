use soroban_sdk::{contract, contractimpl, contracttype, Address, Env, String, Vec, Map, Symbol, UInt128, IntoVal};

#[contracttype]
pub struct SecurityAlert {
    pub id: UInt128,
    pub alert_type: AlertType,
    pub severity: Severity,
    pub source_contract: Address,
    pub description: String,
    pub affected_addresses: Vec<Address>,
    pub transaction_hash: Option<String>,
    pub block_number: UInt128,
    pub timestamp: UInt128,
    pub acknowledged: bool,
    pub metadata: Map<Symbol, String>,
}

#[contracttype]
pub enum AlertType {
    SuspiciousActivity,
    VulnerabilityDetected,
    UnauthorizedAccess,
    ReentrancyAttempt,
    LargeTransfer,
    ContractUpgrade,
    ConfigurationChange,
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
pub struct AlertRule {
    pub id: UInt128,
    pub name: String,
    pub description: String,
    pub alert_type: AlertType,
    pub severity_threshold: Severity,
    pub conditions: Vec<AlertCondition>,
    pub enabled: bool,
    pub created_at: UInt128,
    pub last_triggered: Option<UInt128>,
}

#[contracttype]
pub struct AlertCondition {
    pub field: String,
    pub operator: ComparisonOperator,
    pub value: String,
}

#[contracttype]
pub enum ComparisonOperator {
    Equals,
    NotEquals,
    GreaterThan,
    LessThan,
    Contains,
    NotContains,
}

#[contracttype]
pub struct NotificationConfig {
    pub email_enabled: bool,
    pub webhook_enabled: bool,
    pub webhook_url: String,
    pub notification_channels: Vec<String>,
    pub escalation_rules: Vec<EscalationRule>,
}

#[contracttype]
pub struct EscalationRule {
    pub condition: String,
    pub delay: UInt128, // In seconds
    pub action: EscalationAction,
}

#[contracttype]
pub enum EscalationAction {
    SendEmail,
    CallWebhook,
    PauseContract,
    RequireManualReview,
}

const ALERT_COUNTER: Symbol = Symbol::new(&"ALERT_COUNTER");
const ALERTS: Symbol = Symbol::new(&"ALERTS");
const RULES: Symbol = Symbol::new(&"RULES");
const NOTIFICATION_CONFIG: Symbol = Symbol::new(&"NOTIFICATION_CONFIG");
const ACKNOWLEDGED_ALERTS: Symbol = Symbol::new(&"ACKNOWLEDGED_ALERTS");

#[contract]
pub struct ThreatDetectionContract;

#[contractimpl]
impl ThreatDetectionContract {
    /// Initialize threat detection system
    pub fn initialize(
        env: Env,
        admin: Address,
        email_enabled: bool,
        webhook_enabled: bool,
        webhook_url: String,
    ) {
        if env.storage().instance().has(&NOTIFICATION_CONFIG) {
            panic!("already initialized");
        }

        let notification_config = NotificationConfig {
            email_enabled,
            webhook_enabled,
            webhook_url,
            notification_channels: Vec::new(&env),
            escalation_rules: Vec::new(&env),
        };

        env.storage().instance().set(&NOTIFICATION_CONFIG, &notification_config);
        env.storage().instance().set(&ALERT_COUNTER, &UInt128::from(0u32));
        env.storage().instance().set(&ACKNOWLEDGED_ALERTS, &Vec::new(&env));
    }

    /// Create a security alert
    pub fn create_alert(
        env: Env,
        reporter: Address,
        alert_type: AlertType,
        severity: Severity,
        source_contract: Address,
        description: String,
        affected_addresses: Vec<Address>,
        transaction_hash: Option<String>,
        metadata: Map<Symbol, String>,
    ) -> UInt128 {
        let alert_id = env.storage().instance().get::<_, UInt128>(&ALERT_COUNTER)
            .unwrap_or(UInt128::from(0u32)) + UInt128::from(1u32);

        let alert = SecurityAlert {
            id: alert_id,
            alert_type,
            severity: severity.clone(),
            source_contract,
            description,
            affected_addresses,
            transaction_hash,
            block_number: env.ledger().sequence(),
            timestamp: env.ledger().timestamp(),
            acknowledged: false,
            metadata,
        };

        env.storage().instance().set(&ALERT_COUNTER, &alert_id);
        env.storage().instance().set(&Symbol::new(&format!("ALERT_{}", alert_id)), &alert);

        // Check against rules
        Self::check_alert_rules(env, &alert);

        // Send notifications
        Self::send_notifications(env, &alert);

        // Emit alert created event
        env.events().publish(
            (Symbol::new(&"ALERT_CREATED"), alert_id),
            (reporter, alert_type, severity),
        );

        alert_id
    }

    /// Acknowledge an alert
    pub fn acknowledge_alert(env: Env, user: Address, alert_id: UInt128, comment: String) {
        let alert_key = Symbol::new(&format!("ALERT_{}", alert_id));
        let mut alert: SecurityAlert = env.storage().instance().get(&alert_key)
            .unwrap_or_else(|| panic!("alert not found"));

        if alert.acknowledged {
            panic!("alert already acknowledged");
        }

        alert.acknowledged = true;
        alert.metadata.set(Symbol::new(&"acknowledged_by"), user.to_string());
        alert.metadata.set(Symbol::new(&"acknowledged_at"), env.ledger().timestamp().to_string());
        alert.metadata.set(Symbol::new(&"acknowledgment_comment"), comment);

        env.storage().instance().set(&alert_key, &alert);

        // Add to acknowledged alerts
        let mut acknowledged: Vec<UInt128> = env.storage().instance().get(&ACKNOWLEDGED_ALERTS).unwrap();
        acknowledged.push_back(alert_id);
        env.storage().instance().set(&ACKNOWLEDGED_ALERTS, &acknowledged);

        // Emit acknowledgment event
        env.events().publish(
            (Symbol::new(&"ALERT_ACKNOWLEDGED"), alert_id),
            (user, comment),
        );
    }

    /// Create an alert rule
    pub fn create_rule(
        env: Env,
        admin: Address,
        name: String,
        description: String,
        alert_type: AlertType,
        severity_threshold: Severity,
        conditions: Vec<AlertCondition>,
    ) -> UInt128 {
        let rule_id = env.storage().instance().get::<_, UInt128>(&ALERT_COUNTER)
            .unwrap_or(UInt128::from(0u32)) + UInt128::from(1u32);

        let rule = AlertRule {
            id: rule_id,
            name,
            description,
            alert_type,
            severity_threshold,
            conditions,
            enabled: true,
            created_at: env.ledger().timestamp(),
            last_triggered: None,
        };

        env.storage().instance().set(&RULES, &rule);

        // Emit rule created event
        env.events().publish(
            (Symbol::new(&"RULE_CREATED"), rule_id),
            (rule.name, rule.alert_type),
        );

        rule_id
    }

    /// Update alert rule
    pub fn update_rule(
        env: Env,
        admin: Address,
        rule_id: UInt128,
        enabled: Option<bool>,
        conditions: Option<Vec<AlertCondition>>,
    ) {
        let rule_key = Symbol::new(&format!("RULE_{}", rule_id));
        let mut rule: AlertRule = env.storage().instance().get(&rule_key)
            .unwrap_or_else(|| panic!("rule not found"));

        if let Some(is_enabled) = enabled {
            rule.enabled = is_enabled;
        }
        if let Some(new_conditions) = conditions {
            rule.conditions = new_conditions;
        }

        env.storage().instance().set(&rule_key, &rule);

        // Emit rule updated event
        env.events().publish(
            (Symbol::new(&"RULE_UPDATED"), rule_id),
            (rule.enabled, rule.conditions.len()),
        );
    }

    /// Delete alert rule
    pub fn delete_rule(env: Env, admin: Address, rule_id: UInt128) {
        let rule_key = Symbol::new(&format!("RULE_{}", rule_id));
        
        if !env.storage().instance().has(&rule_key) {
            panic!("rule not found");
        }

        env.storage().instance().remove(&rule_key);

        // Emit rule deleted event
        env.events().publish(
            (Symbol::new(&"RULE_DELETED"), rule_id),
            admin,
        );
    }

    /// Get alert details
    pub fn get_alert(env: Env, alert_id: UInt128) -> SecurityAlert {
        let alert_key = Symbol::new(&format!("ALERT_{}", alert_id));
        env.storage().instance().get(&alert_key)
            .unwrap_or_else(|| panic!("alert not found"))
    }

    /// Get alerts by severity
    pub fn get_alerts_by_severity(env: Env, severity: Severity) -> Vec<SecurityAlert> {
        let mut alerts = Vec::new(&env);
        let counter = env.storage().instance().get::<_, UInt128>(&ALERT_COUNTER)
            .unwrap_or(UInt128::from(0u32));

        for i in 1..=counter {
            let alert_key = Symbol::new(&format!("ALERT_{}", i));
            if let Some(alert) = env.storage().instance().get::<_, SecurityAlert>(&alert_key) {
                if matches!(alert.severity, severity) {
                    alerts.push_back(alert);
                }
            }
        }

        alerts
    }

    /// Get alerts by type
    pub fn get_alerts_by_type(env: Env, alert_type: AlertType) -> Vec<SecurityAlert> {
        let mut alerts = Vec::new(&env);
        let counter = env.storage().instance().get::<_, UInt128>(&ALERT_COUNTER)
            .unwrap_or(UInt128::from(0u32));

        for i in 1..=counter {
            let alert_key = Symbol::new(&format!("ALERT_{}", i));
            if let Some(alert) = env.storage().instance().get::<_, SecurityAlert>(&alert_key) {
                if matches!(&alert.alert_type, &alert_type) {
                    alerts.push_back(alert);
                }
            }
        }

        alerts
    }

    /// Get unacknowledged alerts
    pub fn get_unacknowledged_alerts(env: Env) -> Vec<SecurityAlert> {
        let mut alerts = Vec::new(&env);
        let counter = env.storage().instance().get::<_, UInt128>(&ALERT_COUNTER)
            .unwrap_or(UInt128::from(0u32));

        for i in 1..=counter {
            let alert_key = Symbol::new(&format!("ALERT_{}", i));
            if let Some(alert) = env.storage().instance().get::<_, SecurityAlert>(&alert_key) {
                if !alert.acknowledged {
                    alerts.push_back(alert);
                }
            }
        }

        alerts
    }

    /// Get alert rules
    pub fn get_alert_rules(env: Env) -> Vec<AlertRule> {
        let mut rules = Vec::new(&env);
        let counter = env.storage().instance().get::<_, UInt128>(&ALERT_COUNTER)
            .unwrap_or(UInt128::from(0u32));

        for i in 1..=counter {
            let rule_key = Symbol::new(&format!("RULE_{}", i));
            if let Some(rule) = env.storage().instance().get::<_, AlertRule>(&rule_key) {
                rules.push_back(rule);
            }
        }

        rules
    }

    /// Update notification configuration
    pub fn update_notification_config(
        env: Env,
        admin: Address,
        email_enabled: Option<bool>,
        webhook_enabled: Option<bool>,
        webhook_url: Option<String>,
        notification_channels: Option<Vec<String>>,
    ) {
        let mut config: NotificationConfig = env.storage().instance().get(&NOTIFICATION_CONFIG).unwrap();
        
        if let Some(enabled) = email_enabled {
            config.email_enabled = enabled;
        }
        if let Some(enabled) = webhook_enabled {
            config.webhook_enabled = enabled;
        }
        if let Some(url) = webhook_url {
            config.webhook_url = url;
        }
        if let Some(channels) = notification_channels {
            config.notification_channels = channels;
        }

        env.storage().instance().set(&NOTIFICATION_CONFIG, &config);

        // Emit config updated event
        env.events().publish(
            Symbol::new(&"NOTIFICATION_CONFIG_UPDATED"),
            admin,
        );
    }

    /// Get threat detection statistics
    pub fn get_threat_stats(env: Env) -> ThreatStats {
        let mut stats = ThreatStats {
            total_alerts: 0,
            alerts_by_severity: Map::new(&env),
            alerts_by_type: Map::new(&env),
            unacknowledged_alerts: 0,
            average_response_time: UInt128::from(0u32),
            most_active_sources: Vec::new(&env),
            recent_alerts: Vec::new(&env),
        };

        let counter = env.storage().instance().get::<_, UInt128>(&ALERT_COUNTER)
            .unwrap_or(UInt128::from(0u32));

        for i in 1..=counter {
            let alert_key = Symbol::new(&format!("ALERT_{}", i));
            if let Some(alert) = env.storage().instance().get::<_, SecurityAlert>(&alert_key) {
                stats.total_alerts += 1;

                // Count by severity
                let severity_count = stats.alerts_by_severity
                    .get(Self::severity_to_symbol(&alert.severity))
                    .unwrap_or(UInt128::from(0u32));
                stats.alerts_by_severity.set(
                    Self::severity_to_symbol(&alert.severity),
                    severity_count + UInt128::from(1u32),
                );

                // Count by type
                let type_count = stats.alerts_by_type
                    .get(Self::alert_type_to_symbol(&alert.alert_type))
                    .unwrap_or(UInt128::from(0u32));
                stats.alerts_by_type.set(
                    Self::alert_type_to_symbol(&alert.alert_type),
                    type_count + UInt128::from(1u32),
                );

                // Count unacknowledged
                if !alert.acknowledged {
                    stats.unacknowledged_alerts += 1;
                }

                // Track most active sources
                // This would require additional logic to count occurrences
            }
        }

        stats
    }

    /// Check alert against rules
    fn check_alert_rules(env: Env, alert: &SecurityAlert) {
        let rules = Self::get_alert_rules(env);
        
        for rule in rules.iter() {
            if !rule.enabled {
                continue;
            }

            if matches!(&alert.alert_type, &rule.alert_type) &&
               Self::severity_meets_threshold(&alert.severity, &rule.severity_threshold) {
                
                // Check conditions
                if Self::evaluate_conditions(&rule.conditions, alert) {
                    // Trigger rule
                    env.events().publish(
                        (Symbol::new(&"RULE_TRIGGERED"), rule.id),
                        (alert.id, rule.name),
                    );
                }
            }
        }
    }

    /// Send notifications for alert
    fn send_notifications(env: Env, alert: &SecurityAlert) {
        let config: NotificationConfig = env.storage().instance().get(&NOTIFICATION_CONFIG).unwrap();
        
        // Send webhook notification if enabled
        if config.webhook_enabled && !config.webhook_url.is_empty() {
            // This would implement actual webhook call
            // For now, we'll emit an event
            env.events().publish(
                (Symbol::new(&"WEBHOOK_NOTIFICATION_SENT"), alert.id),
                (config.webhook_url, alert.severity),
            );
        }

        // Send email notification if enabled
        if config.email_enabled {
            // This would implement email sending
            env.events().publish(
                (Symbol::new(&"EMAIL_NOTIFICATION_SENT"), alert.id),
                (alert.source_contract, alert.description),
            );
        }
    }

    /// Evaluate alert conditions
    fn evaluate_conditions(conditions: &Vec<AlertCondition>, alert: &SecurityAlert) -> bool {
        for condition in conditions.iter() {
            if !Self::evaluate_condition(condition, alert) {
                return false;
            }
        }
        true
    }

    /// Evaluate single condition
    fn evaluate_condition(condition: &AlertCondition, alert: &SecurityAlert) -> bool {
        // This would implement actual condition evaluation logic
        // For now, return true as placeholder
        true
    }

    /// Check if severity meets threshold
    fn severity_meets_threshold(severity: &Severity, threshold: &Severity) -> bool {
        match (severity, threshold) {
            (Severity::Critical, _) => true,
            (Severity::High, Severity::Critical | Severity::High) => true,
            (Severity::Medium, Severity::Critical | Severity::High | Severity::Medium) => true,
            (Severity::Low, Severity::Critical | Severity::High | Severity::Medium | Severity::Low) => true,
            (Severity::Info, _) => false,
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

    /// Helper function to convert alert type to symbol
    fn alert_type_to_symbol(alert_type: &AlertType) -> Symbol {
        match alert_type {
            AlertType::SuspiciousActivity => Symbol::new(&"suspicious_activity"),
            AlertType::VulnerabilityDetected => Symbol::new(&"vulnerability_detected"),
            AlertType::UnauthorizedAccess => Symbol::new(&"unauthorized_access"),
            AlertType::ReentrancyAttempt => Symbol::new(&"reentrancy_attempt"),
            AlertType::LargeTransfer => Symbol::new(&"large_transfer"),
            AlertType::ContractUpgrade => Symbol::new(&"contract_upgrade"),
            AlertType::ConfigurationChange => Symbol::new(&"configuration_change"),
            AlertType::Other(_) => Symbol::new(&"other"),
        }
    }
}

#[contracttype]
pub struct ThreatStats {
    pub total_alerts: UInt128,
    pub alerts_by_severity: Map<Symbol, UInt128>,
    pub alerts_by_type: Map<Symbol, UInt128>,
    pub unacknowledged_alerts: UInt128,
    pub average_response_time: UInt128,
    pub most_active_sources: Vec<Address>,
    pub recent_alerts: Vec<SecurityAlert>,
}
