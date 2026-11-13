# Builds docs/wordpress/ams-frontend-api.zip for wp-admin -> Plugins -> Upload.
#
# LAYOUT MATTERS. "Replace current with uploaded" only replaces when the
# extracted folder name matches the installed one (`plugins/ams-frontend-api/`).
#
# Until 2026-11-11 this zip held `ams-frontend-api.php` at its ROOT, so
# WordPress named the folder after the UPLOADED FILE. That broke on 2026-11-11:
# WordPress saves the upload under a unique name first, and with an old
# `ams-frontend-api.zip` still on the server the upload became
# `ams-frontend-api-1.zip` -> folder `ams-frontend-api-1/` -> a second copy
# beside the live plugin (the phantom `ams-frontend-api-1.7.5/` of an earlier
# year came about the same way). So the file now sits INSIDE an
# `ams-frontend-api/` folder in the zip, the standard plugin layout: the folder
# name comes from the zip's contents, whatever the uploaded file is called.
# (ams-fast-api's zip always worked like this, which is why it replaced fine.)
#
# Compress-Archive is NOT usable: on Windows it writes backslash entry names,
# which WordPress's installer rejects.
#
# THIS PLUGIN IS LOAD-BEARING for the whole public site, and the live copy has
# historically been hand-edited on the server (the /hero-embed frame-ancestors
# allow-list). Confirm the live file matches this source before uploading —
# see the pre-flight check in the session notes.

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem

$root    = Split-Path -Parent $MyInvocation.MyCommand.Path
$src     = Join-Path $root 'ams-frontend-api.php'
$zipPath = Join-Path $root 'ams-frontend-api.zip'

if (-not (Test-Path $src)) { throw "missing source file: $src" }

# A syntax error reaching the live site would take the whole frontend down.
& php -l $src | Out-Null
if ($LASTEXITCODE -ne 0) { throw "php -l failed" }

$version = (Select-String -Path $src -Pattern '^\s*\*\s*Version:\s*(.+)$').Matches[0].Groups[1].Value.Trim()

if (Test-Path $zipPath) { Remove-Item $zipPath }

$zip = [System.IO.Compression.ZipFile]::Open($zipPath, 'Create')
try {
    $entry  = $zip.CreateEntry('ams-frontend-api/ams-frontend-api.php', [System.IO.Compression.CompressionLevel]::Optimal)
    $stream = $entry.Open()
    $bytes  = [System.IO.File]::ReadAllBytes($src)
    $stream.Write($bytes, 0, $bytes.Length)
    $stream.Dispose()
} finally {
    $zip.Dispose()
}

$verify = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
Write-Host "built $zipPath  (plugin version $version)"
$verify.Entries | ForEach-Object { Write-Host ("  {0}  ({1} bytes)" -f $_.FullName, $_.Length) }
$verify.Dispose()
