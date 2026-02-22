# Grant Contract - Enhanced Features

This implementation addresses 4 key issues to enhance the Grant Stream contract with new functionality for categorization, access control, security, and governance.

## Issues Implemented

### Issue #14: Grant Categories/Tags ✅
**Priority:** Low  
**Labels:** metadata, frontend-support

#### Changes:
- Added `category_id: u32` to Grant struct
- Updated `create_grant` function to accept `category_id` parameter
- Added `GrantCreated` event struct with category information
- Event emission includes category data for frontend filtering

#### Usage:
```rust
// Create grant with category (0=Dev, 1=Marketing, 2=Events)
create_grant(
    admin,
    grantee,
    deposit,
    flow_rate,
    token_address,
    1u32, // Marketing category
    daily_cap,
    deadline
)
```

---

### Issue #15: Whitelisted Grantees Only ✅
**Priority:** Low  
**Labels:** compliance, access-control

#### Changes:
- Added `Whitelist(Address)` to DataKey enum for whitelist storage
- Added `add_to_whitelist(address, whitelisted)` function (admin only)
- Grant creation verifies grantee is whitelisted when whitelist exists
- Whitelist check is optional - only enforced when addresses are added to whitelist

#### Usage:
```rust
// Add address to whitelist
add_to_whitelist(admin_address, grantee_address, true);

// Remove from whitelist  
add_to_whitelist(admin_address, grantee_address, false);
```

---

### Issue #12: Withdrawal Rate Limiting ✅
**Priority:** Medium  
**Labels:** security, risk

#### Changes:
- Added `daily_cap: Option<i128>` to Grant struct
- Added `withdrawn_today: i128` and `last_withdrawal_day: u64` for tracking
- Daily tracking resets automatically every 24 hours
- Withdraw function reverts if amount would exceed daily cap
- Daily cap is optional - grants can have no cap (None)

#### Security Features:
- Prevents compromised grantee keys from draining funds instantly
- Automatic daily reset at midnight UTC
- Granular control over withdrawal limits per grant

#### Usage:
```rust
// Create grant with daily cap
create_grant(
    admin,
    grantee,
    deposit,
    flow_rate,
    token_address,
    category_id,
    Some(1000i128), // 1000 tokens per day max
    deadline
);

// Create grant without daily cap
create_grant(
    admin,
    grantee,
    deposit,
    flow_rate,
    token_address,
    category_id,
    None, // No daily cap
    deadline
)
```

---

### Issue #13: Grant Expiration/Deadline ✅
**Priority:** High  
**Labels:** governance, logic

#### Changes:
- Added `deadline: u64` to Grant struct
- Withdraw function requires `current_time < deadline`
- Added `recover_funds(grant_id)` function for admin
- Admin can recover all remaining funds after deadline passes
- Grants become non-withdrawable after deadline

#### Governance Features:
- Prevents grants from lasting indefinitely
- Enables DAO to recover unused funds
- Clear expiration timeline for grant programs

#### Usage:
```rust
// Create grant with 30-day deadline
let deadline = current_timestamp + (86400 * 30); // 30 days
create_grant(
    admin,
    grantee,
    deposit,
    flow_rate,
    token_address,
    category_id,
    daily_cap,
    deadline
);

// Recover funds after deadline (admin only)
recover_funds(grant_id);
```

## Updated Grant Struct

```rust
pub struct Grant {
    pub admin: Address,              // Grant administrator
    pub grantee: Address,            // Fund recipient
    pub flow_rate: i128,             // Tokens per second
    pub balance: i128,               // Remaining balance
    pub last_claim_time: u64,        // Last withdrawal timestamp
    pub is_paused: bool,             // Pause status
    pub token: Address,              // Token contract address
    pub category_id: u32,             // Grant category (NEW)
    pub daily_cap: Option<i128>,     // Daily withdrawal limit (NEW)
    pub withdrawn_today: i128,        // Today's withdrawals (NEW)
    pub last_withdrawal_day: u64,    // Last withdrawal day (NEW)
    pub deadline: u64,               // Grant expiration (NEW)
}
```

## New Functions

### `add_to_whitelist(env, address, whitelisted)`
- **Access:** Contract deployer only
- **Purpose:** Manage whitelist for private grant rounds
- **Parameters:**
  - `address: Address` - Address to whitelist/remove
  - `whitelisted: bool` - True to add, false to remove

### `recover_funds(env, grant_id)`
- **Access:** Grant admin only
- **Purpose:** Recover remaining funds after deadline
- **Requirements:** Current time must be > grant deadline
- **Effect:** Transfers all remaining balance back to admin

## Enhanced Functions

### `create_grant` (Updated)
**New Parameters:**
- `category_id: u32` - Grant category for frontend filtering
- `daily_cap: Option<i128>` - Optional daily withdrawal limit
- `deadline: u64` - Grant expiration timestamp

**New Behavior:**
- Verifies grantee is whitelisted (if whitelist exists)
- Emits GrantCreated event with all metadata
- Initializes daily tracking fields

### `withdraw` (Enhanced)
**New Security Checks:**
- Verifies current time < deadline
- Enforces daily cap if specified
- Resets daily tracking every 24 hours
- Maintains existing pause and auth checks

## Event System

### GrantCreated Event
```rust
pub struct GrantCreated {
    pub grant_id: u64,
    pub admin: Address,
    pub grantee: Address,
    pub category_id: u32,
    pub deadline: u64,
}
```

Logged on grant creation for frontend indexing and filtering.

## Security Considerations

1. **Daily Caps:** Prevents rapid fund drainage from compromised keys
2. **Deadlines:** Ensures grants don't last indefinitely
3. **Whitelist:** Enables private grant rounds with pre-approved grantees
4. **Admin Controls:** Maintains admin oversight and fund recovery

## Frontend Integration

The new features provide rich metadata for frontend applications:

- **Category Filtering:** Filter grants by category_id (Dev=0, Marketing=1, Events=2)
- **Deadline Display:** Show remaining time for each grant
- **Whitelist Status:** Display private vs public grant rounds
- **Daily Progress:** Track daily withdrawal limits

## Backward Compatibility

All changes are additive and maintain backward compatibility:
- Existing grants without new features will continue to work
- Daily caps and deadlines are optional
- Whitelist is opt-in (only enforced when addresses are added)

## Testing

The contract compiles successfully with all new features. The implementation follows Soroban best practices and maintains the original contract's security model while adding the requested functionality.
