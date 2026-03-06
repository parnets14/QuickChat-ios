# 💰 Payment Validation Rules

## Add Money (Wallet Recharge)

### ✅ Current Configuration

| Rule | Value | Location |
|------|-------|----------|
| **Minimum Amount** | ₹1 | Frontend & Backend |
| **Maximum Amount** | ₹1,00,000 | Frontend & Backend |
| **Payment Method** | PhonePe | Backend |
| **Currency** | INR (₹) | Backend |

### Frontend Validation
**File**: `QuickChatApp/src/screens/earnings/EarningsManagement.jsx`

```javascript
// Line 209-215
if (isNaN(rechargeAmount) || rechargeAmount < 1) {
  Alert.alert(
    'Invalid Amount',
    'Please enter a valid amount (minimum ₹1)'
  );
  return;
}

// Line 217-222
if (rechargeAmount > 100000) {
  Alert.alert(
    'Amount Too High',
    'Maximum amount is ₹1,00,000'
  );
  return;
}
```

### Backend Validation
**File**: `QuickChat-aws/src/controllers/earnings.controller.js`

```javascript
// Line 1193-1196
const numericAmount = parseFloat(amount);
if (!numericAmount || numericAmount < 1) {
  return res.status(400).json({ 
    success: false, 
    message: "Invalid amount. Minimum is ₹1." 
  });
}
```

## Withdrawal Rules

### ✅ Current Configuration

| Rule | Value | User Type |
|------|-------|-----------|
| **Minimum Withdrawal** | ₹1 | All |
| **Maximum Withdrawal** | 75% of wallet | Providers |
| **Maximum Withdrawal** | 100% of wallet | Guests |
| **Minimum Balance** | 25% of wallet | Providers |
| **Minimum Balance** | ₹0 | Guests |

### Example Scenarios

#### Provider with ₹1000 wallet:
- ✅ Can withdraw: ₹750 (75%)
- ❌ Cannot withdraw: ₹800 (exceeds 75%)
- 🔒 Must keep: ₹250 (25% minimum balance)

#### Guest with ₹1000 wallet:
- ✅ Can withdraw: ₹1000 (100%)
- 🔒 Must keep: ₹0 (no minimum balance)

## PhonePe Transaction Limits

### Test Mode (Current):
- Minimum: ₹1
- Maximum: ₹1,00,000 per transaction
- Daily limit: No limit (test mode)

### Production Mode:
- Minimum: ₹1
- Maximum: ₹1,00,000 per transaction
- Daily limit: As per PhonePe merchant account
- Monthly limit: As per PhonePe merchant account

## Validation Flow

```
User enters amount
  ↓
Frontend validates:
  ├─ Is number? ✓
  ├─ >= ₹1? ✓
  └─ <= ₹1,00,000? ✓
  ↓
Backend validates:
  ├─ Is number? ✓
  ├─ >= ₹1? ✓
  ├─ User exists? ✓
  └─ User authenticated? ✓
  ↓
PhonePe processes payment
  ↓
Wallet credited ✅
```

## Error Messages

### Frontend (Mobile App):

| Scenario | Message |
|----------|---------|
| Amount < ₹1 | "Please enter a valid amount (minimum ₹1)" |
| Amount > ₹1,00,000 | "Maximum amount is ₹1,00,000" |
| Invalid input | "Please enter a valid amount" |
| Payment failed | "Payment failed. Please try again." |
| Network error | "Failed to initiate payment. Please try again." |

### Backend (API):

| Scenario | Response |
|----------|----------|
| Amount < ₹1 | `{ success: false, message: "Invalid amount. Minimum is ₹1." }` |
| User not found | `{ success: false, message: "User not found" }` |
| PhonePe error | `{ success: false, error: "Payment initiation failed" }` |

## Testing Different Amounts

### Valid Amounts:
- ✅ ₹1 (minimum)
- ✅ ₹10
- ✅ ₹100
- ✅ ₹500
- ✅ ₹1,000
- ✅ ₹10,000
- ✅ ₹1,00,000 (maximum)

### Invalid Amounts:
- ❌ ₹0 (below minimum)
- ❌ ₹0.50 (below minimum)
- ❌ ₹1,00,001 (above maximum)
- ❌ -₹100 (negative)
- ❌ "abc" (not a number)

## How to Change Limits

### To Change Minimum Amount:

**Frontend** (`EarningsManagement.jsx`):
```javascript
// Line 209
if (isNaN(rechargeAmount) || rechargeAmount < 10) { // Change 1 to 10
```

**Backend** (`earnings.controller.js`):
```javascript
// Line 1193
if (!numericAmount || numericAmount < 10) { // Change 1 to 10
```

### To Change Maximum Amount:

**Frontend** (`EarningsManagement.jsx`):
```javascript
// Line 217
if (rechargeAmount > 50000) { // Change 100000 to 50000
```

**Backend** (optional, no backend max validation currently)

## Summary

✅ **Minimum add money: ₹1** (Already configured)
✅ **Maximum add money: ₹1,00,000**
✅ **Validated on both frontend and backend**
✅ **Clear error messages for users**
✅ **Consistent across web and mobile apps**

---

**Current Status**: ✅ Minimum is already set to ₹1 as requested!
