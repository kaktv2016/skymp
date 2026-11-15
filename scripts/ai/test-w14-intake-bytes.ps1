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
    $artifacts.updater.signedEnvelopeRef = 'updater.fixture'
    $signedFixture = Join-Path $PSHOME 'pwsh.exe'
    $signature = Get-AuthenticodeSignature -LiteralPath $signedFixture
    if ($signature.Status -ne 'Valid' -or $signature.SignatureType -ne 'Authenticode' -or !$signature.TimeStamperCertificate) {
        throw 'The read-only PowerShell signed positive-control binary is unavailable'
    }
    foreach ($role in 'installer','rollbackInstaller') {
        $path = Join-Path $root "$role.exe"
        if ($role -eq 'installer') {
            [IO.File]::Copy($signedFixture, $path)
        } else {
            [IO.File]::WriteAllText($path, 'Unsigned negative control')
        }
        $artifacts[$role].ref = "$role.exe"
        $artifacts[$role].bytes = (Get-Item -LiteralPath $path).Length
        $artifacts[$role].sha256 = (Get-FileHash -LiteralPath $path).Hash
        $artifacts[$role].sha512 = (Get-FileHash -LiteralPath $path -Algorithm SHA512).Hash
    }
    Invoke-Fixture 'BYTES_MATCH' ''
    $digest = (Get-FileHash -LiteralPath $indexPath).Hash
    $trustedParams = @{
        IntakeRoot = $root
        ExpectedIndexSha256 = $digest
        ExpectedInstallerPublisher = $signature.SignerCertificate.Subject
        ExpectedRollbackPublisher = $signature.SignerCertificate.Subject
    }
    $trust = & $verifier @trustedParams | ConvertFrom-Json
    if ($trust.status -cne 'BLOCKED' -or $trust.qualification -cne 'NOT_RUN' -or
        $trust.authenticode.status -cne 'BLOCKED' -or
        $trust.authenticode.installers[0].status -cne 'MATCH' -or
        $trust.authenticode.installers[1].status -cne 'WINDOWS_TRUST_REFUSED') {
        throw "Expected signed installer match and unsigned rollback refusal. Observed $($trust.authenticode | ConvertTo-Json -Depth 4 -Compress)"
    }
    $trustedParams.ExpectedInstallerPublisher = 'Fixture wrong publisher'
    $trust = & $verifier @trustedParams | ConvertFrom-Json
    if ($trust.authenticode.installers[0].status -cne 'PUBLISHER_MISMATCH') {
        throw 'Expected publisher mismatch'
    }
    $trustedParams.ExpectedInstallerPublisher = $signature.SignerCertificate.Subject
    $rollbackPath = Join-Path $root 'rollbackInstaller.exe'
    [IO.File]::Copy($signedFixture, $rollbackPath, $true)
    $artifacts.rollbackInstaller.bytes = (Get-Item -LiteralPath $rollbackPath).Length
    $artifacts.rollbackInstaller.sha256 = (Get-FileHash -LiteralPath $rollbackPath).Hash
    $artifacts.rollbackInstaller.sha512 = (Get-FileHash -LiteralPath $rollbackPath -Algorithm SHA512).Hash
    Invoke-Fixture 'BYTES_MATCH' ''
    $trustedParams.ExpectedIndexSha256 = (Get-FileHash -LiteralPath $indexPath).Hash
    $trust = & $verifier @trustedParams | ConvertFrom-Json
    if ($trust.status -cne 'BYTES_AND_INSTALLER_SIGNATURES_MATCH' -or
        $trust.authenticode.status -cne 'MATCH' -or $trust.qualification -cne 'NOT_RUN') {
        throw 'Expected both installed-file signature controls to match'
    }
    $trustedParams.Remove('ExpectedRollbackPublisher')
    $trust = & $verifier @trustedParams | ConvertFrom-Json
    if ($trust.status -cne 'BLOCKED' -or $trust.authenticode.status -cne 'BLOCKED' -or $trust.artifacts.Count) {
        throw 'Expected refusal before reads for an incomplete publisher pin set'
    }

    # Strip the certificate directory from a disposable PE copy, then change a DOS stub byte.
    $unsigned = [IO.File]::ReadAllBytes($signedFixture)
    $optionalHeader = [BitConverter]::ToInt32($unsigned, 0x3c) + 24
    $dataDirectory = if ([BitConverter]::ToUInt16($unsigned, $optionalHeader) -eq 0x20b) { 112 } else { 96 }
    [array]::Clear($unsigned, ($optionalHeader + $dataDirectory + 4 * 8), 8)
    $unsigned[0x40] = $unsigned[0x40] -bxor 1
    [IO.File]::WriteAllBytes($rollbackPath, $unsigned)
    if ((Get-AuthenticodeSignature -LiteralPath $rollbackPath).Status -ne 'NotSigned') {
        throw 'Unsigned PE control must report Windows NotSigned'
    }
    $artifacts.rollbackInstaller.bytes = (Get-Item -LiteralPath $rollbackPath).Length
    $artifacts.rollbackInstaller.sha256 = (Get-FileHash -LiteralPath $rollbackPath).Hash
    $artifacts.rollbackInstaller.sha512 = (Get-FileHash -LiteralPath $rollbackPath -Algorithm SHA512).Hash
    $artifacts.installer.authenticode = 'Signed'
    $artifacts.rollbackInstaller.authenticode = 'NotSigned'
    function Invoke-Pilot([string]$Expected, [string]$Installer, [string]$Rollback, [string]$Publisher) {
        [IO.File]::WriteAllText($indexPath, ($index | ConvertTo-Json -Depth 8))
        $params = @{
            IntakeRoot = $root
            ExpectedIndexSha256 = (Get-FileHash -LiteralPath $indexPath).Hash
            W14Pilot = $true
        }
        if ($Publisher) { $params.ExpectedInstallerPublisher = $Publisher }
        $result = & $verifier @params | ConvertFrom-Json
        if ($result.status -cne $Expected -or $result.qualification -cne 'NOT_RUN' -or
            $result.ed25519 -cne 'NOT_RUN' -or
            $result.authenticode.installers[0].status -cne $Installer -or
            $result.authenticode.installers[1].status -cne $Rollback -or
            $result.artifacts[0].sha256 -cne $artifacts.installer.sha256.ToLowerInvariant() -or
            $result.artifacts[1].sha256 -cne $artifacts.rollbackInstaller.sha256.ToLowerInvariant() -or
            $result.artifacts[0].bytes -ne $artifacts.installer.bytes -or
            $result.artifacts[1].bytes -ne $artifacts.rollbackInstaller.bytes) {
            throw "Unexpected Pilot Windows result $($result | ConvertTo-Json -Depth 5 -Compress)"
        }
    }
    $publisher = $signature.SignerCertificate.Subject
    Invoke-Pilot 'BYTES_AND_WINDOWS_POLICY_MATCH' 'MATCH' 'MATCH_NOT_SIGNED' $publisher
    Invoke-Pilot 'BLOCKED' 'PUBLISHER_PIN_REQUIRED' 'MATCH_NOT_SIGNED' ''
    $artifacts.rollbackInstaller.authenticode = 'Signed'
    Invoke-Pilot 'BLOCKED' 'MATCH' 'NOT_SIGNED' $publisher
    $artifacts.rollbackInstaller.authenticode = 'NotSigned'
    $artifacts.installer.authenticode = 'NotSigned'
    Invoke-Pilot 'BLOCKED' 'SIGNATURE_CLAIM_MISMATCH' 'MATCH_NOT_SIGNED' ''
    $artifacts.installer.authenticode = 'Signed'
    $result = & $verifier -W14Pilot -IntakeRoot $root | ConvertFrom-Json
    if ($result.status -cne 'BLOCKED' -or $result.artifacts.Count) {
        throw 'Pilot verification requires the independently confirmed index pin before reads'
    }
    'W14 intake fixtures passed (22 checks)'
} finally {
    $target = [IO.Path]::GetFullPath($fixture)
    if ([IO.Path]::GetDirectoryName($target) -eq [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\','/')) {
        Remove-Item -LiteralPath $target -Recurse -Force
    }
}
