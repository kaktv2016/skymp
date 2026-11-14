[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$verifier = Join-Path $PSScriptRoot 'verify-w14-intake-bytes.ps1'
$fixture = Join-Path ([IO.Path]::GetTempPath()) ('w14-intake-test-' + [guid]::NewGuid().ToString('N'))
[IO.Directory]::CreateDirectory($fixture) | Out-Null
try {
    $root = Join-Path $fixture 'intake'
    [IO.Directory]::CreateDirectory($root) | Out-Null
    $artifacts = [ordered]@{}
    foreach ($role in 'installer','rollbackInstaller','updater','runtime','pack') {
        $name = "$role.fixture"
        $fullPath = Join-Path $root $name
        [IO.File]::WriteAllText($fullPath, "Inert $role")
        $identity = @{ ref = $name; sha256 = (Get-FileHash -LiteralPath $fullPath).Hash }
        if ($role -in 'installer','rollbackInstaller') {
            $identity.bytes = (Get-Item -LiteralPath $fullPath).Length
            $identity.sha512 = (Get-FileHash -LiteralPath $fullPath -Algorithm SHA512).Hash
        } else {
            $identity.signedEnvelopeRef = $identity.ref
            $identity.Remove('ref')
            if ($role -eq 'updater') {
                $identity.envelopeSha256 = $identity.sha256
                $identity.Remove('sha256')
            }
        }
        $artifacts[$role] = $identity
    }
    $index = [ordered]@{
        classification = 'SEALED_CANDIDATE'
        candidate = @{ id = 'fixture-w14'; version = '0.2.0'; producerGit = ('a' * 40); platform = 'windows-x64' }
        artifacts = $artifacts
    }
    $indexPath = Join-Path $root 'candidate-index.json'
    function Invoke-Fixture([string]$Expected, [string]$Artifact) {
        [IO.File]::WriteAllText($indexPath, ($index | ConvertTo-Json -Depth 8))
        $result = & $verifier -IntakeRoot $root | ConvertFrom-Json
        if ($result.status -cne $Expected -or $result.qualification -cne 'NOT_RUN') {
            throw "Unexpected byte verification status $($result.status)"
        }
        if ($Artifact) {
            $failures = @($result.artifacts | Where-Object status -CNE 'MATCH')
            if ($result.artifacts.Count -ne 5 -or $failures.Count -ne 1 -or
                $failures[0].role -cne $Artifact -or $failures[0].status -cne 'MISSING_UNSAFE_OR_MISMATCHED') {
                throw "Expected only $Artifact to fail byte verification"
            }
        }
    }
    Invoke-Fixture 'BYTES_MATCH' ''
    $digest = (Get-FileHash -LiteralPath $indexPath).Hash
    $matching = & $verifier -IntakeRoot $root -ExpectedIndexSha256 $digest | ConvertFrom-Json
    $mismatching = & $verifier -IntakeRoot $root -ExpectedIndexSha256 ('0' * 64) | ConvertFrom-Json
    if (!$matching.expectedIndexSha256Matched -or $matching.status -cne 'BYTES_MATCH' -or
        $mismatching.expectedIndexSha256Matched -ne $false -or $mismatching.status -cne 'BLOCKED' -or
        $mismatching.artifacts.Count) {
        throw 'External index pin failed'
    }
    $index.classification = 'DRAFT_TEMPLATE'
    Invoke-Fixture 'BLOCKED' ''
    $index.classification = 'SEALED_CANDIDATE'
    $artifacts.updater.signedEnvelopeRef = '../outside.fixture'
    [IO.File]::WriteAllText((Join-Path $fixture 'outside.fixture'), 'Inert updater')
    Invoke-Fixture 'BLOCKED' 'updater'
    $artifacts.updater.signedEnvelopeRef = 'updater.fixture'
    $packHash = $artifacts.pack.sha256
    $artifacts.pack.signedEnvelopeRef = 'runtime.fixture'
    $artifacts.pack.sha256 = $artifacts.runtime.sha256
    Invoke-Fixture 'BLOCKED' 'pack'
    $artifacts.pack.signedEnvelopeRef = 'pack.fixture'
    $artifacts.pack.sha256 = $packHash
    $artifacts.runtime.signedEnvelopeRef = 'runtime-missing.fixture'
    Invoke-Fixture 'BLOCKED' 'runtime'
    $artifacts.runtime.signedEnvelopeRef = 'runtime.fixture'
    $artifacts.installer.bytes++
    Invoke-Fixture 'BLOCKED' 'installer'
    $artifacts.installer.bytes--
    $artifacts.rollbackInstaller.sha512 = ('0' * 128)
    Invoke-Fixture 'BLOCKED' 'rollbackInstaller'
    $artifacts.rollbackInstaller.sha512 = (Get-FileHash -LiteralPath (Join-Path $root 'rollbackInstaller.fixture') -Algorithm SHA512).Hash
    [IO.File]::WriteAllText((Join-Path $root 'pack.fixture'), 'evil! pack')
    Invoke-Fixture 'BLOCKED' 'pack'
    [IO.File]::WriteAllText((Join-Path $root 'pack.fixture'), 'Inert pack')
    $junctionPath = Join-Path $root 'junction'
    New-Item -ItemType Junction -Path $junctionPath -Target $fixture | Out-Null
    try {
        $artifacts.updater.signedEnvelopeRef = 'junction/outside.fixture'
        Invoke-Fixture 'BLOCKED' 'updater'
    } finally {
        [IO.Directory]::Delete($junctionPath)
    }
    'W14 intake byte fixtures passed (11 checks)'
} finally {
    $target = [IO.Path]::GetFullPath($fixture)
    if ([IO.Path]::GetDirectoryName($target) -eq [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\','/')) {
        Remove-Item -LiteralPath $target -Recurse -Force
    }
}
