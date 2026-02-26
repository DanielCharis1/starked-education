# Grant Contract Integration Tests Guide

## Overview

This document describes the comprehensive integration test suite created for the Grant Contract smart contract system. The test suite covers all contract functions, error conditions, cross-contract interactions, and gas usage validation.

## Test Structure

### Files Created

1. **`tests/integration.rs`** - Main integration test suite
2. **`tests/grant_contract_test.rs`** - Grant contract specific tests
3. **`tests/utils/test_helpers.rs`** - Test utility functions and helpers
4. **`scripts/test_setup.sh`** - Test environment setup script
5. **`.github/workflows/contract-tests.yml`** - CI pipeline for contract tests

## Test Coverage

### 1. Full Grant Lifecycle Tests (`test_full_grant_lifecycle`)
- Grant creation with all parameters
- Withdrawal functionality
- Pause/resume operations
- Grant cancellation
- Fund recovery

### 2. Grant Creation with Categories (`test_grant_creation_with_categories`)
- Tests all grant categories (Dev=0, Marketing=1, Events=2)
- Verifies sequential grant ID generation
- Validates category parameter handling

### 3. Whitelist Functionality (`test_whitelist_functionality`)
- Add addresses to whitelist
- Grant creation with whitelisted grantees
- Whitelist removal and enforcement
- Access control validation

### 4. Deadline Enforcement (`test_deadline_enforcement`)
- Grant creation with deadlines
- Withdrawal before deadline (allowed)
- Withdrawal after deadline (blocked)
- Fund recovery after deadline

### 5. Error Conditions (`test_error_conditions`)
- Unauthorized grant creation
- Unauthorized withdrawals
- Unauthorized pause operations
- Unauthorized fund recovery
- Permission validation

### 6. Gas Usage Validation (`test_gas_usage_validation`)
- Gas measurement for grant creation
- Gas measurement for pause/resume operations
- Performance benchmarking
- Resource usage optimization

## Grant Contract Features Tested

### Core Functions
- ✅ `create_grant()` - Grant creation with all parameters
- ✅ `withdraw()` - Fund withdrawal with daily caps and deadlines
- ✅ `set_pause()` - Grant pause/resume functionality
- ✅ `add_to_whitelist()` - Whitelist management
- ✅ `recover_funds()` - Fund recovery by admin
- ✅ `cancel_grant()` - Grant cancellation

### Enhanced Features
- ✅ **Grant Categories** - Support for Dev, Marketing, Events categories
- ✅ **Daily Caps** - Withdrawal rate limiting with daily tracking
- ✅ **Deadlines** - Grant expiration with automatic fund recovery
- ✅ **Whitelist** - Access control for private grant rounds
- ✅ **Event Logging** - Comprehensive event emission for all operations

### Security Features
- ✅ **Authorization Checks** - All operations require proper authentication
- ✅ **Access Control** - Admin-only operations properly secured
- ✅ **Input Validation** - Parameter validation and edge case handling
- ✅ **State Management** - Proper storage and state transitions

## Running Tests

### Prerequisites
```bash
# Install Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# Install Soroban CLI (optional for advanced features)
cargo install soroban-cli
```

### Local Testing

#### Run All Tests
```bash
# Using the setup script
chmod +x scripts/test_setup.sh
./scripts/test_setup.sh all

# Or directly with cargo
cargo test
```

#### Run Specific Test Suites
```bash
# Integration tests only
cargo test --test integration

# Grant contract tests only
cargo test --test grant_contract_test

# Test utilities
cargo test --test test_helpers
```

#### Run with Coverage
```bash
# Install coverage tool
cargo install cargo-tarpaulin

# Run coverage analysis
cargo tarpaulin --out Html --output-dir coverage/
```

### Test Environment Setup Script

The `scripts/test_setup.sh` script provides comprehensive test automation:

```bash
# Check dependencies
./scripts/test_setup.sh deps

# Setup project
./scripts/test_setup.sh setup

# Run specific test types
./scripts/test_setup.sh unit
./scripts/test_setup.sh integration
./scripts/test_setup.sh grant
./scripts/test_setup.sh coverage
./scripts/test_setup.sh gas
./scripts/test_setup.sh bench

# Clean build artifacts
./scripts/test_setup.sh clean
```

## CI/CD Pipeline

### GitHub Actions Workflow

The `.github/workflows/contract-tests.yml` provides:

- **Multi-version Testing** - Tests on stable and beta Rust versions
- **Security Auditing** - Automated security vulnerability scanning
- **Coverage Analysis** - Code coverage reporting with Codecov integration
- **Performance Benchmarks** - Gas usage and performance measurements
- **Build Verification** - Contract compilation and WASM generation
- **Soroban Integration** - Local network testing

### CI Features
- ✅ Automated testing on push/PR
- ✅ Parallel test execution
- ✅ Artifact collection (coverage, benchmarks, WASM)
- ✅ Security vulnerability scanning
- ✅ Code coverage reporting
- ✅ Performance regression detection

## Test Utilities

### Helper Functions

The `tests/utils/test_helpers.rs` provides:

- **`setup_contract_with_token()`** - Contract deployment setup
- **`create_test_addresses()`** - Generate test addresses
- **`advance_time()`** - Time manipulation for time-based tests
- **`calculate_expected_withdrawal()`** - Withdrawal calculation helpers
- **`setup_whitelist()`** - Whitelist configuration helpers

### Mock Token Implementation

```rust
pub struct MockToken {
    pub address: Address,
    pub env: Env,
}

impl MockToken {
    pub fn new(env: &Env) -> Self
    pub fn mint(&self, to: &Address, amount: &i128)
    pub fn balance(&self, account: &Address) -> i128
}
```

## Gas Usage Analysis

### Measured Operations
- Grant creation gas usage
- Withdrawal operation gas usage
- Pause/resume operation gas usage
- State modification gas usage

### Gas Optimization Targets
- Grant creation: < 1M CPU instructions
- Withdrawal: < 500K CPU instructions
- Pause/Resume: < 300K CPU instructions each

## Error Scenarios Tested

### Authorization Errors
- Unauthorized grant creation
- Unauthorized withdrawals
- Unauthorized admin operations
- Invalid signature scenarios

### Business Logic Errors
- Withdrawal after deadline
- Exceeding daily caps
- Non-whitelisted grantee attempts
- Invalid grant operations

### Edge Cases
- Zero flow rate grants
- Zero daily cap grants
- Immediate deadline grants
- Empty balance scenarios

## Cross-Contract Interactions

### Tested Scenarios
- Multiple simultaneous grants
- Different flow rates and caps
- Cross-grantee interactions
- Token contract integration

## Event System Testing

### Events Verified
- `GrantCreated` - Grant creation events
- `GrantPaused` - Pause events with reasons
- `GrantResumed` - Resume events
- `GrantCancelled` - Cancellation events
- `FundsRecovered` - Fund recovery events

## Performance Benchmarks

### Metrics Tracked
- CPU instruction count
- Memory usage
- Execution time
- Storage operations

## Troubleshooting

### Common Issues

1. **Compilation Errors**: Ensure Soroban SDK version compatibility
2. **Test Failures**: Check token contract setup and mock implementations
3. **Gas Variations**: Gas usage may vary slightly between runs
4. **CI Failures**: Verify GitHub Actions secrets and permissions

### Debug Mode
```bash
# Run tests with detailed output
RUST_LOG=debug cargo test -- --nocapture

# Run specific failing test
cargo test test_name -- --exact --nocapture
```

## Future Enhancements

### Planned Additions
- [ ] Fuzz testing for security validation
- [ ] Property-based testing
- [ ] Load testing for high-volume scenarios
- [ ] Cross-chain interaction tests
- [ ] Formal verification integration

### Test Coverage Goals
- [ ] 100% function coverage
- [ ] 95% branch coverage
- [ ] Comprehensive edge case coverage
- [ ] Performance regression testing

## Contributing

### Adding New Tests
1. Add test functions to appropriate test files
2. Use helper functions from `test_helpers.rs`
3. Follow naming conventions: `test_<feature>_<scenario>`
4. Include gas usage measurements where applicable
5. Update this documentation

### Test Standards
- All tests should be deterministic
- Use descriptive assertion messages
- Include both positive and negative test cases
- Measure gas usage for state-changing operations
- Test authorization and access control

## Conclusion

This comprehensive integration test suite provides thorough validation of the Grant Contract system, ensuring reliability, security, and performance. The tests cover all contract functions, error conditions, and edge cases while providing detailed gas usage analysis and performance benchmarking.

The modular test structure allows for easy maintenance and extension, while the CI/CD pipeline ensures continuous validation of contract functionality and security.
