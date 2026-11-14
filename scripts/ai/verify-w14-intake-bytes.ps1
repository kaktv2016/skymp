# Byte verification only. Trust, provenance and W14 qualification are separate gates.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$IntakeRoot,
    [ValidatePattern('^[a-fA-F0-9]{64}$')][string]$ExpectedIndexSha256
)
$ErrorActionPreference = 'Stop'

function Assert-PlainPath([string]$Path, [bool]$Directory) {
    $item = Get-Item -LiteralPath $Path -Force
    if ($item.PSIsContainer -ne $Directory -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'Unsafe intake path'
    }
}

function Resolve-IntakeFile([string]$Reference) {
    $segments = $Reference -split '/'
    if (!$Reference -or $Reference.Length -gt 240 -or @($segments | Where-Object {
        $_ -cnotmatch '^[A-Za-z0-9_][A-Za-z0-9_.-]*$' -or $_.EndsWith('.') -or
        $_ -match '^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)'
    }).Count) {
        throw 'Unsafe intake reference'
    }
    $path = $root
    for ($index = 0; $index -lt $segments.Count; $index++) {
        $path = Join-Path $path $segments[$index]
        Assert-PlainPath $path ($index -lt ($segments.Count - 1))
    }
    $path
}

function Assert-VerifiedBytes([string]$Path, [string]$Role, [bool]$Installer, $Evidence) {
    $expectedHash = if ($role -ceq 'updater') { $Evidence.envelopeSha256 } else { $Evidence.sha256 }
    if ($expectedHash -isnot [string] -or $expectedHash -notmatch '^[a-f0-9]{64}$') {
        throw 'Missing SHA-256'
    }
    $stream = [IO.File]::Open($Path, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Read)
    try {
        if ($stream.Length -le 0 -or $stream.Length -gt $(if ($Installer) { 4GB } else { 8MB })) {
            throw 'Unexpected file length'
        }
        if ($Installer -and ($Evidence.bytes -isnot [long] -or $Evidence.bytes -ne $stream.Length)) {
            throw 'Installer length mismatch'
        }
        $actualHash = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($stream))
        if ($actualHash -ne $expectedHash) { throw 'SHA-256 mismatch' }
        if ($Installer) {
            $stream.Position = 0
            $hash512 = [Security.Cryptography.SHA512]::HashData($stream)
            if ($Evidence.sha512 -isnot [string] -or (
                $Evidence.sha512 -ne [Convert]::ToHexString($hash512) -and
                $Evidence.sha512 -cne [Convert]::ToBase64String($hash512)
            )) { throw 'SHA-512 mismatch' }
        }
    } finally {
        $stream.Dispose()
    }
}

if (![IO.Path]::IsPathFullyQualified($IntakeRoot) -or $IntakeRoot -notmatch '^[A-Za-z]:[\\/]') {
    throw 'An absolute local Windows intake root is required'
}
$root = [IO.Path]::GetFullPath($IntakeRoot)
for ($directory = [IO.DirectoryInfo]::new($root); $null -ne $directory; $directory = $directory.Parent) {
    Assert-PlainPath $directory.FullName $true
}
$report = [ordered]@{
    status = 'BLOCKED'
    qualification = 'NOT_RUN'
    candidateIndexSha256 = $null
    expectedIndexSha256Matched = $null
    reason = $null
    artifacts = @()
}
try {
    $indexPath = Resolve-IntakeFile 'candidate-index.json'
    $indexFile = [IO.File]::Open($indexPath, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Read)
    try {
        if ($indexFile.Length -gt 1MB) { throw 'Index exceeds intake limit' }
        $indexBytes = [byte[]]::new([int]$indexFile.Length)
        $indexFile.ReadExactly($indexBytes, 0, $indexBytes.Length)
    } finally {
        $indexFile.Dispose()
    }
    $report.candidateIndexSha256 = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($indexBytes))
    if ($ExpectedIndexSha256) {
        $report.expectedIndexSha256Matched = $report.candidateIndexSha256 -eq $ExpectedIndexSha256
        if (!$report.expectedIndexSha256Matched) {
            $report.reason = 'Candidate index SHA-256 differs from the supplied pin'
            $report | ConvertTo-Json -Depth 5
            return
        }
    }
    $index = [Text.UTF8Encoding]::new($false,$true).GetString($indexBytes).TrimStart([char]0xFEFF) |
        ConvertFrom-Json -AsHashtable
    if ($index.classification -cne 'SEALED_CANDIDATE' -or $index.candidate.platform -cne 'windows-x64' -or
        $index.candidate.id -isnot [string] -or $index.candidate.id -cnotmatch '^[A-Za-z0-9_-]{1,100}$' -or
        $index.candidate.version -isnot [string] -or $index.candidate.version -cnotmatch '^[0-9]+\.[0-9]+\.[0-9]+$' -or
        $index.candidate.producerGit -isnot [string] -or
        $index.candidate.producerGit -cnotmatch '^[a-f0-9]{40}$') {
        throw 'Missing sealed index identity'
    }
} catch {
    $report.reason = 'Missing or invalid sealed candidate index'
    $report | ConvertTo-Json -Depth 5
    return
}

$usedPaths = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
$report.artifacts = @(foreach ($role in 'installer','rollbackInstaller','updater','runtime','pack') {
    $result = [ordered]@{role = $role; status = 'UNVERIFIED'}
    try {
        $installer = $role -in 'installer','rollbackInstaller'
        $evidence = $index.artifacts[$role]
        $reference = if ($installer) { $evidence.ref } else { $evidence.signedEnvelopeRef }
        $path = Resolve-IntakeFile $reference
        if (!$usedPaths.Add($path)) { throw 'Repeated intake path' }
        Assert-VerifiedBytes $path $role $installer $evidence
        $result.status = 'MATCH'
    } catch {
        $result.status = 'MISSING_UNSAFE_OR_MISMATCHED'
    }
    $result
})
if (@($report.artifacts | Where-Object status -CNE 'MATCH').Count -eq 0) {
    $report.status = 'BYTES_MATCH'
} else {
    $report.reason = 'One or more required local artifact byte checks failed'
}
$report | ConvertTo-Json -Depth 5
