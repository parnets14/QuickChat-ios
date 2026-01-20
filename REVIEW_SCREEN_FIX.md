# Review Screen Fix - Show Rating After Call Ends

## Problem
When a call was cut/ended in any way (cancelled, rejected, disconnected, billing terminated, or connection failed), the review/rating screen was not showing even if the call was established and lasted more than 10 seconds.

## Solution
Added logic to check if the call was established before deciding whether to show the rating screen or just navigate away.

## Changes Made

### 1. `consultation:cancelled` Event Handler
**File:** `ConsultationRoomScreen.jsx`

**Before:** Always showed CallCutModal and navigated away after 3 seconds

**After:** 
- Checks if call was established (duration > 10 seconds)
- If established: Shows CallEndedModal with rating button
- If not established: Shows CallCutModal and navigates away

```javascript
// Check if call was established and should show rating
const callDuration = callStartTime ? Date.now() - callStartTime : 0;
const callWasEstablished = (clientAccepted || providerAccepted) && callDuration > 10000;

if (callWasEstablished && activeConsultationId) {
  // Show call ended modal with rating option
  setCallEndedData({
    title: 'Call Ended',
    message: 'The call was ended by the other party',
    showRatingButton: true,
  });
  setShowCallEndedModal(true);
} else {
  // Show call cut modal for short/unanswered calls
  // ... navigate away after 3 seconds
}
```

### 2. `consultation:call-rejected` Event Handler
**File:** `ConsultationRoomScreen.jsx`

**Before:** Always showed CallCutModal and navigated away after 3 seconds

**After:**
- Checks if call was established (duration > 10 seconds)
- If established: Shows CallEndedModal with rating button
- If not established: Shows CallCutModal and navigates away

### 3. `billing:terminated` Event Handler
**File:** `ConsultationRoomScreen.jsx`

**Before:** Always showed CallEndedModal without rating button

**After:**
- Checks if call was established (duration > 10 seconds)
- Shows CallEndedModal with rating button if call was established
- Shows CallEndedModal without rating button if call was not established

```javascript
const callWasEstablished = (clientAccepted || providerAccepted) && callDuration > 10000;

setCallEndedData({
  title: 'Consultation Ended',
  message: 'Your consultation has been terminated due to insufficient balance',
  showRatingButton: callWasEstablished && activeConsultationId,
});
```

### 4. Connection State 'disconnected' Handler
**File:** `ConsultationRoomScreen.jsx`

**Before:** Only showed notification, no rating screen

**After:**
- Checks if call was established (duration > 10 seconds)
- If established: Shows CallEndedModal with rating button after 2 seconds delay
- Delay allows for potential reconnection attempts

```javascript
if (callWasEstablished && activeConsultationId) {
  setTimeout(() => {
    setCallEndedData({
      title: 'Call Disconnected',
      message: 'The call was disconnected',
      showRatingButton: true,
    });
    setShowCallEndedModal(true);
  }, 2000); // Wait 2 seconds to see if it reconnects
}
```

### 5. Connection State 'failed' Handler
**File:** `ConsultationRoomScreen.jsx`

**Before:** Only showed notification, no rating screen

**After:**
- Checks if call was established (duration > 10 seconds)
- If established: Shows CallEndedModal with rating button after 1 second delay

## Call Establishment Criteria

A call is considered "established" if:
1. **Either party accepted the call:** `clientAccepted || providerAccepted`
2. **Call duration > 10 seconds:** `callDuration > 10000` (milliseconds)
3. **Consultation ID exists:** `activeConsultationId` is not null

## Rating Flow

When a call ends and meets the establishment criteria:

1. **CallEndedModal appears** with:
   - Title: "Call Ended" / "Call Disconnected" / "Call Failed" / "Consultation Ended"
   - Message: Reason for call ending
   - "Rate Consultation" button (green)
   - "Close" button (gray)

2. **User clicks "Rate Consultation":**
   - Navigates to `RatingScreen`
   - Shows full rating interface with:
     - 5-star rating
     - Predefined tags (Helpful, Professional, etc.)
     - Optional text review
     - Anonymous submission option

3. **User submits rating:**
   - Rating saved to backend
   - Success message shown
   - Navigates to Search screen

4. **User clicks "Close":**
   - Navigates to Search screen without rating

## All Call End Scenarios Now Covered

✅ **Normal End:** User clicks end call button → Rating shown if established
✅ **Other Party Ends:** `consultation:ended` event → Rating shown if established
✅ **Call Cancelled:** `consultation:cancelled` event → Rating shown if established
✅ **Call Rejected:** `consultation:call-rejected` event → Rating shown if established
✅ **Billing Terminated:** `billing:terminated` event → Rating shown if established
✅ **Connection Disconnected:** WebRTC state 'disconnected' → Rating shown if established
✅ **Connection Failed:** WebRTC state 'failed' → Rating shown if established
✅ **Call Timeout:** `consultation:call-timeout` event → No rating (call never connected)

## Testing Scenarios

### Scenario 1: Normal Call End (Should Show Rating)
1. Start a video/audio call
2. Accept the call
3. Talk for more than 10 seconds
4. End the call
5. ✅ Rating screen should appear

### Scenario 2: Other Party Ends (Should Show Rating)
1. Start a call
2. Accept the call
3. Talk for more than 10 seconds
4. Other party ends the call
5. ✅ Rating screen should appear

### Scenario 3: Network Disconnection (Should Show Rating)
1. Start a call
2. Accept the call
3. Talk for more than 10 seconds
4. Disconnect network/WiFi
5. ✅ Rating screen should appear after 2 seconds

### Scenario 4: Short Call (Should NOT Show Rating)
1. Start a call
2. Accept the call
3. End immediately (< 10 seconds)
4. ✅ Should navigate to Search screen without rating

### Scenario 5: Unanswered Call (Should NOT Show Rating)
1. Start a call
2. Cancel before other party answers
3. ✅ Should show CallCutModal and navigate away

### Scenario 6: Rejected Call (Should NOT Show Rating)
1. Start a call
2. Other party rejects
3. ✅ Should show CallCutModal and navigate away

### Scenario 7: Billing Terminated After Long Call (Should Show Rating)
1. Start a call with low balance
2. Accept the call
3. Talk for more than 10 seconds
4. Balance runs out
5. ✅ Rating screen should appear

## Code Quality

- ✅ No syntax errors
- ✅ Consistent logic across all event handlers
- ✅ Proper logging for debugging
- ✅ Maintains existing functionality
- ✅ Follows existing code patterns

## Files Modified

- `QuickChatApp/src/screens/consultation/ConsultationRoomScreen.jsx`

## Related Files (No Changes Needed)

- `QuickChatApp/src/components/CallEndedModal.jsx` - Already has rating button support
- `QuickChatApp/src/screens/consultation/RatingScreen.jsx` - Already fully functional
- `QuickChatApp/src/components/call/CallReviewModal.jsx` - Alternative modal (newly created)
