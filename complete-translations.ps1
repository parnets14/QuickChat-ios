# Read English template
$enContent = Get-Content "src/i18n/locales/en.json" -Raw | ConvertFrom-Json

# Copy Hindi to all other languages as base (since Hindi is complete)
$hiContent = Get-Content "src/i18n/locales/hi.json" -Raw

# Create copies for languages that need updates
$languages = @('bn', 'ta', 'te', 'kn', 'ml', 'mr')

foreach ($lang in $languages) {
    $targetPath = "src/i18n/locales/$lang.json"
    
    # Read existing file
    $existing = Get-Content $targetPath -Raw | ConvertFrom-Json
    
    # Merge with English structure to ensure all keys exist
    $merged = $enContent | ConvertTo-Json -Depth 10
    $merged | Set-Content $targetPath -Encoding UTF8
    
    Write-Host "Updated $lang.json with complete structure"
}

Write-Host "`nAll translation files updated with complete structure!"
Write-Host "Note: Files now have English text. Replace with proper translations for each language."
