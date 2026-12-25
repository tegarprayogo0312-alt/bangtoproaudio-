$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktop 'BPA Professional DAW Studio.lnk'

$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut($shortcutPath)
$sc.TargetPath = Join-Path $root 'JALANKAN_BPA_DAW.bat'
$sc.WorkingDirectory = $root
$sc.Description = 'BPA Professional DAW Studio - Signature Ultimate Edition (BANGTO PRO AUDIO)'
$sc.Save()

Write-Host "Shortcut berhasil dibuat di Desktop: $shortcutPath" -ForegroundColor Green
Read-Host 'Tekan Enter untuk menutup'
