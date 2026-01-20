# Mutual Rating System - Both Sides Can Rate Each Other

## Overview
Implemented a mutual rating system where both the caller (client) and receiver (provider) can rate each other after a call ends. Previously, only clients could rate providers.

## Changes Made

### 1. ConsultationRoomScreen.jsx - Updated Rating Navigation

#### handleRateConsultation Function
**Before:** Only passed provider information
```javascript
navigation.navigate('RatingScreen', {
  consultationId: activeConsultationId,
  providerName: route.params?.providerName,
  providerPhoto: route.params?.providerPhoto,
  consultationType: callMode,
});
```

**After:** Dynamically determines who is being rated based on user role
```javascript
// Determine who is being rated based on current user role
const participantName = isProvider 
  ? (clientName || currentConsultation?.client?.name || 'Client')
  : (providerName || currentConsultation?.provider?.name || 'Provider');

const participantPhoto = isProvider
  ? (currentConsultation?.client?.photo || route.params?.clientPhoto)
  : (currentConsultation?.provider?.photo || route.params?.providerPhoto);

const participantId = isProvider
  ? (currentConsultation?.client?._id || currentConsultation?.client?.id)
  : (currentConsultation?.provider?._id || currentConsultation?.provider?.id || providerId);

navigation.navigate('RatingScreen', {
  consultationId: activeConsultationId,
  participantName,
  participantPhoto,
  participantId,
  consultationType: callMode,
  isProvider, // Pass role so rating screen knows who is rating
});
```

#### handleEndConsultation Function
Updated the direct navigation to rating screen with the same logic to support both roles.

### 2. RatingScreen.jsx - Support Both Roles

#### Updated Route Parameters
**Before:**
```javascript
const { consultationId, providerName, providerPhoto, consultationType } = route.params;
```

**After:**
```javascript
const { 
  consultationId, 
  participantName, // Can be provider or client name
  participantPhoto, 
  participantId,
  consultationType,
  isProvider = false, // Who is doing the rating
} = route.params;
```

#### Updated Submit Rating
**Before:** Only sent basic rating data
```javascript
rating: {
  stars: rating,
  review: review.trim(),
  tags: selectedTags,
  isAnonymous,
}
```

**After:** Includes who is rating and who is being rated
```javascript
rating: {
  stars: rating,
  review: review.trim(),
  tags: selectedTags,
  isAnonymous,
  ratedBy: isProvider ? 'provider' : 'client', // Who is rating
  ratedUserId: participantId, // Who is being rated
}
```

#### Updated UI Display
**Before:** Always showed "Provider"
```javascript
<Text style={styles.providerName}>{providerName || 'Provider'}</Text>
<Text style={styles.providerService}>
  {consultationType || 'consultation'}
</Text>
```

**After:** Shows correct role label
```javascript
<Text style={styles.providerName}>{participantName || 'User'}</Text>
<Text style={styles.providerService}>
  {isProvider ? 'Client' : 'Provider'} • {consultationType || 'consultation'}
</Text>
```

## How It Works

### Scenario 1: Client Rates Provider
1. Client ends call or call is disconnected
2. Rating screen shows with provider's name
3. UI shows: "Provider • video call"
4. Rating submitted with:
   - `ratedBy: 'client'`
   - `ratedUserId: providerId`

### Scenario 2: Provider Rates Client
1. Provider ends call or call is disconnected
2. Rating screen shows with client's name
3. UI shows: "Client • video call"
4. Rating submitted with:
   - `ratedBy: 'provider'`
   - `ratedUserId: clientId`

## Data Flow

```
Call Ends
    ↓
Check if call was established (duration > 10 seconds)
    ↓
Show CallEndedModal with "Rate Consultation" button
    ↓
User clicks "Rate Consultation"
    ↓
Determine participant based on user role:
  - If isProvider = true → Show client info
  - If isProvider = false → Show provider info
    ↓
Navigate to RatingScreen with:
  - participantName
  - participantPhoto
  - participantId
  - isProvider
  - consultationId
    ↓
User submits rating
    ↓
Rating saved with:
  - ratedBy: 'provider' or 'client'
  - ratedUserId: ID of person being rated
  - stars, review, tags, isAnonymous
    ↓
Navigate to Search screen
```

## Backend Requirements

The backend should handle ratings with the following structure:

```javascript
{
  consultationId: "consultation_id",
  rating: {
    stars: 5,
    review: "Great experience!",
    tags: ["helpful", "professional"],
    isAnonymous: false,
    ratedBy: "client" | "provider",
    ratedUserId: "user_id_being_rated"
  }
}
```

The backend should:
1. Store ratings separately for each direction (client→provider and provider→client)
2. Associate ratings with the correct user being rated
3. Calculate average ratings for both clients and providers
4. Display ratings on user profiles appropriately

## Benefits

✅ **Mutual Accountability:** Both parties can provide feedback
✅ **Better Quality Control:** Providers can rate problematic clients
✅ **Fair System:** Equal opportunity for feedback from both sides
✅ **Improved Matching:** Better data for matching compatible users
✅ **Professional Standards:** Encourages professional behavior from both parties

## Testing Scenarios

### Test 1: Client Rates Provider
1. Client initiates call to provider
2. Provider accepts
3. Call lasts > 10 seconds
4. Either party ends call
5. ✅ Client sees rating screen with provider's name
6. ✅ Client submits rating
7. ✅ Rating saved with `ratedBy: 'client'` and provider's ID

### Test 2: Provider Rates Client
1. Client initiates call to provider
2. Provider accepts
3. Call lasts > 10 seconds
4. Either party ends call
5. ✅ Provider sees rating screen with client's name
6. ✅ Provider submits rating
7. ✅ Rating saved with `ratedBy: 'provider'` and client's ID

### Test 3: Both Rate Each Other
1. Call established and completed
2. ✅ Client sees rating screen for provider
3. ✅ Provider sees rating screen for client
4. ✅ Both can submit ratings independently
5. ✅ Both ratings saved correctly

### Test 4: Short Call (No Rating)
1. Call lasts < 10 seconds
2. ✅ Neither party sees rating screen
3. ✅ Both navigate directly to Search screen

## Files Modified

1. **QuickChatApp/src/screens/consultation/ConsultationRoomScreen.jsx**
   - Updated `handleRateConsultation()` function
   - Updated `handleEndConsultation()` function
   - Added logic to determine participant based on user role

2. **QuickChatApp/src/screens/consultation/RatingScreen.jsx**
   - Updated route parameters to accept `participantName`, `participantId`, `isProvider`
   - Updated submit rating to include `ratedBy` and `ratedUserId`
   - Updated UI to show correct role label

## Backward Compatibility

The changes are backward compatible:
- Old navigation calls without `isProvider` will default to `false` (client rating provider)
- Old backend that doesn't use `ratedBy` and `ratedUserId` will still work
- UI gracefully handles missing participant information with fallbacks

## Future Enhancements

1. **Separate Rating Categories:** Different rating criteria for clients vs providers
2. **Rating History:** View past ratings given and received
3. **Rating Analytics:** Dashboard showing rating trends
4. **Rating Filters:** Filter search results by rating
5. **Rating Badges:** Special badges for highly-rated users
6. **Rating Disputes:** System for handling disputed ratings
