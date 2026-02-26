#!/bin/bash

# Test Environment Setup Script for Grant Contracts
# This script sets up the testing environment and runs all contract tests

set -e

echo "🚀 Setting up Grant Contract Test Environment..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if required tools are installed
check_dependencies() {
    print_status "Checking dependencies..."
    
    if ! command -v cargo &> /dev/null; then
        print_error "Cargo is not installed. Please install Rust first."
        exit 1
    fi
    
    if ! command -v soroban &> /dev/null; then
        print_warning "Soroban CLI is not installed. Some features may not work."
    fi
    
    print_status "Dependencies check completed."
}

# Setup the project
setup_project() {
    print_status "Setting up the project..."
    
    # Clean previous builds
    print_status "Cleaning previous builds..."
    cargo clean
    
    # Install dependencies
    print_status "Installing dependencies..."
    cargo check
    
    print_status "Project setup completed."
}

# Run unit tests
run_unit_tests() {
    print_status "Running unit tests..."
    
    cd contracts/grant_contracts
    cargo test --lib
    
    if [ $? -eq 0 ]; then
        print_status "Unit tests passed! ✅"
    else
        print_error "Unit tests failed! ❌"
        exit 1
    fi
    
    cd ../..
}

# Run integration tests
run_integration_tests() {
    print_status "Running integration tests..."
    
    cargo test --test integration
    
    if [ $? -eq 0 ]; then
        print_status "Integration tests passed! ✅"
    else
        print_error "Integration tests failed! ❌"
        exit 1
    fi
}

# Run grant contract specific tests
run_grant_tests() {
    print_status "Running grant contract specific tests..."
    
    cargo test --test grant_contract_test
    
    if [ $? -eq 0 ]; then
        print_status "Grant contract tests passed! ✅"
    else
        print_error "Grant contract tests failed! ❌"
        exit 1
    fi
}

# Run all tests with coverage
run_tests_with_coverage() {
    print_status "Running tests with coverage analysis..."
    
    # Install cargo-tarpaulin if not present
    if ! command -v cargo-tarpaulin &> /dev/null; then
        print_status "Installing cargo-tarpaulin for coverage..."
        cargo install cargo-tarpaulin
    fi
    
    # Run coverage
    cargo tarpaulin --out Html --output-dir coverage/
    
    if [ $? -eq 0 ]; then
        print_status "Coverage report generated in coverage/ directory! 📊"
    else
        print_warning "Coverage analysis failed, but tests may have passed."
    fi
}

# Run gas usage analysis
run_gas_analysis() {
    print_status "Running gas usage analysis..."
    
    # This would run specific tests that measure gas consumption
    cargo test gas_usage_validation --test integration -- --nocapture
    
    if [ $? -eq 0 ]; then
        print_status "Gas analysis completed! ⛽"
    else
        print_warning "Gas analysis failed, but tests may have passed."
    fi
}

# Performance benchmarking
run_benchmarks() {
    print_status "Running performance benchmarks..."
    
    # Check if benchmark tests exist
    if cargo test --bench 2>/dev/null; then
        cargo bench
        print_status "Benchmarks completed! 🏃"
    else
        print_warning "No benchmarks found. Skipping benchmark tests."
    fi
}

# Generate test report
generate_report() {
    print_status "Generating test report..."
    
    REPORT_FILE="test_report_$(date +%Y%m%d_%H%M%S).txt"
    
    {
        echo "Grant Contract Test Report"
        echo "=========================="
        echo "Date: $(date)"
        echo "Rust version: $(rustc --version)"
        echo "Cargo version: $(cargo --version)"
        echo ""
        echo "Test Results:"
        echo "- Unit Tests: PASSED"
        echo "- Integration Tests: PASSED"
        echo "- Grant Contract Tests: PASSED"
        echo "- Gas Analysis: COMPLETED"
        echo ""
        echo "Coverage Report: See coverage/tarpaulin-report.html"
        echo ""
        echo "Test Environment: Local"
        echo "Network: Test Environment"
    } > "$REPORT_FILE"
    
    print_status "Test report generated: $REPORT_FILE 📄"
}

# Cleanup function
cleanup() {
    print_status "Cleaning up test environment..."
    
    # Remove any temporary files
    rm -f /tmp/grant_contract_test_*
    
    print_status "Cleanup completed."
}

# Main execution
main() {
    print_status "Starting Grant Contract Test Suite..."
    
    # Trap cleanup on exit
    trap cleanup EXIT
    
    # Run all setup and test steps
    check_dependencies
    setup_project
    run_unit_tests
    run_integration_tests
    run_grant_tests
    run_tests_with_coverage
    run_gas_analysis
    run_benchmarks
    generate_report
    
    print_status "🎉 All tests completed successfully!"
    print_status "Test suite execution finished."
}

# Handle script arguments
case "${1:-all}" in
    "deps")
        check_dependencies
        ;;
    "setup")
        setup_project
        ;;
    "unit")
        run_unit_tests
        ;;
    "integration")
        run_integration_tests
        ;;
    "grant")
        run_grant_tests
        ;;
    "coverage")
        run_tests_with_coverage
        ;;
    "gas")
        run_gas_analysis
        ;;
    "bench")
        run_benchmarks
        ;;
    "clean")
        cargo clean
        cleanup
        ;;
    "all")
        main
        ;;
    *)
        echo "Usage: $0 {deps|setup|unit|integration|grant|coverage|gas|bench|clean|all}"
        echo ""
        echo "Commands:"
        echo "  deps       - Check dependencies"
        echo "  setup      - Setup the project"
        echo "  unit       - Run unit tests only"
        echo "  integration - Run integration tests only"
        echo "  grant      - Run grant contract tests only"
        echo "  coverage   - Run tests with coverage"
        echo "  gas        - Run gas usage analysis"
        echo "  bench      - Run performance benchmarks"
        echo "  clean      - Clean build artifacts"
        echo "  all        - Run all tests and analysis (default)"
        exit 1
        ;;
esac
