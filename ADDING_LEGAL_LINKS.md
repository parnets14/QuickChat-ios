# Adding Legal Links to Profile Screen

## Quick Integration

Add these action cards to your Profile Screen's actions grid to provide easy access to Terms of Service and Privacy Policy.

### Option 1: Add to Actions Grid (Recommended)

Add these two cards to the `actionsGrid` in `ProfileScreen.jsx`:

```jsx
{/* Terms of Service */}
<TouchableOpacity
  style={[styles.actionCard, { backgroundColor: '#6366F1' }]}
  onPress={() => navigation.navigate('TermsOfService')}
>
  <VectorIcon name="document-text" size={24} color="#FFFFFF" />
  <Text style={styles.actionText}>Terms</Text>
</TouchableOpacity>

{/* Privacy Policy */}
<TouchableOpacity
  style={[styles.actionCard, { backgroundColor: '#8B5CF6' }]}
  onPress={() => navigation.navigate('PrivacyPolicy')}
>
  <VectorIcon name="shield-checkmark" size={24} color="#FFFFFF" />
  <Text style={styles.actionText}>Privacy</Text>
</TouchableOpacity>
```

### Option 2: Add as a Separate Section

Add this section before the button container:

```jsx
{/* Legal Links */}
<View style={styles.legalSection}>
  <Text style={styles.sectionTitle}>Legal</Text>
  
  <TouchableOpacity
    style={styles.legalItem}
    onPress={() => navigation.navigate('TermsOfService')}
  >
    <VectorIcon name="document-text" size={20} color={COLORS.primary} />
    <Text style={styles.legalText}>Terms of Service</Text>
    <VectorIcon name="chevron-forward" size={20} color="#9CA3AF" />
  </TouchableOpacity>

  <TouchableOpacity
    style={styles.legalItem}
    onPress={() => navigation.navigate('PrivacyPolicy')}
  >
    <VectorIcon name="shield-checkmark" size={20} color={COLORS.primary} />
    <Text style={styles.legalText}>Privacy Policy</Text>
    <VectorIcon name="chevron-forward" size={20} color="#9CA3AF" />
  </TouchableOpacity>
</View>
```

Add these styles:

```jsx
legalSection: {
  paddingHorizontal: SPACING.lg,
  marginBottom: SPACING.xl,
},
legalItem: {
  flexDirection: 'row',
  alignItems: 'center',
  backgroundColor: '#FFFFFF',
  padding: SPACING.md,
  borderRadius: BORDER_RADIUS.md,
  marginBottom: SPACING.sm,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.05,
  shadowRadius: 2,
  elevation: 2,
},
legalText: {
  flex: 1,
  fontSize: 15,
  fontWeight: '500',
  color: '#1A202C',
  marginLeft: SPACING.md,
},
```

### Option 3: Add to Settings Screen

If you prefer to add legal links to a settings screen, create a similar structure there.

## Translation Keys

Add these to your translation files (`i18n/locales/*.json`):

```json
{
  "legal": {
    "terms": "Terms of Service",
    "privacy": "Privacy Policy",
    "legal": "Legal"
  }
}
```

## Testing

1. Navigate to Profile screen
2. Tap on "Terms" or "Privacy" button
3. Verify the web content loads
4. Verify the header is hidden
5. Test on both iOS and Android

## Notes

- The WebView loads content from `https://quickchatindia.com/legal/terms-of-service`
- Header elements are automatically hidden using CSS injection
- Content updates automatically when you update your website
- No app rebuild needed for content changes
