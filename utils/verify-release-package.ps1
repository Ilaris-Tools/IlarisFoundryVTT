param(
    [Parameter(Mandatory)][string] $Repository,
    [Parameter(Mandatory)][string] $Tag,
    [Parameter(Mandatory)][string] $Manifest,
    [Parameter(Mandatory)][string] $Archive
)

$ErrorActionPreference = 'Stop'
$package = Get-Content -Raw -LiteralPath $Manifest | ConvertFrom-Json -AsHashtable
$zipPath = (Resolve-Path -LiteralPath $Archive).Path
$releaseUrl = "https://github.com/$Repository/releases/download/$Tag"
$zipName = "$($package.id).zip"

if ([IO.Path]::GetFileName($zipPath) -cne $zipName) {
    throw "Expected a release archive named $zipName."
}
if ($package.manifest -cne "$releaseUrl/system.json" -or $package.download -cne "$releaseUrl/$zipName") {
    throw "Manifest and download must point to the release assets under $releaseUrl."
}
if (!$package.version -or ($Tag -cne $package.version -and !$Tag.StartsWith("$($package.version)-"))) {
    throw "Manifest version '$($package.version)' does not match release tag '$Tag'."
}
if (!$package.packs.Count) {
    throw 'The release manifest declares no compendiums.'
}

$zip = [IO.Compression.ZipFile]::OpenRead($zipPath)
try {
    $embedded = $zip.GetEntry("$($package.id)/system.json")
    if (!$embedded) {
        throw 'The archive is missing the embedded system.json.'
    }

    $embeddedStream = $embedded.Open()
    try {
        $embeddedHash = (Get-FileHash -InputStream $embeddedStream).Hash
    } finally {
        $embeddedStream.Dispose()
    }
    if ($embeddedHash -ne (Get-FileHash -LiteralPath $Manifest).Hash) {
        throw 'The archive manifest differs from the standalone manifest.'
    }

    foreach ($pack in $package.packs) {
        $prefix = "$($package.id)/$($pack.path -replace '^\./', '')/"
        $current = $zip.GetEntry("${prefix}CURRENT")
        if (!$current -or !$current.Length) {
            throw "Missing LevelDB CURRENT for compendium '$($pack.name)'."
        }

        $reader = [IO.StreamReader]::new($current.Open())
        try {
            $databaseManifest = $reader.ReadToEnd().Trim()
        } finally {
            $reader.Dispose()
        }
        if ($databaseManifest -cnotmatch '^MANIFEST-[0-9]+$' -or
            !$zip.GetEntry("${prefix}$databaseManifest").Length) {
            throw "Missing LevelDB manifest for compendium '$($pack.name)'."
        }

        $table = $zip.Entries | Where-Object {
            $_.FullName.StartsWith($prefix, [StringComparison]::Ordinal) -and $_.Length -gt 0 -and
            $_.FullName.Substring($prefix.Length) -cmatch '^[0-9]+\.(ldb|sst)$'
        } | Select-Object -First 1
        if (!$table) {
            throw "Missing nonempty LevelDB table for compendium '$($pack.name)'."
        }
        Write-Output "Verified compendium: $($pack.name)"
    }

    Write-Output "Verified manifest and all $($package.packs.Count) compendiums in $zipName."
} finally {
    $zip.Dispose()
}
