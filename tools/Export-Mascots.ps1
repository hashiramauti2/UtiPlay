param(
    [string]$AuroraSource = "art/source/aurora-cosmic-guardian-master.png",
    [string]$SolarSource = "art/source/solar-cosmic-guardian-master.png",
    [string]$OutputDirectory = "public/assets/mascots",
    [int]$OutputHeight = 640
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

function Export-TransparentPng {
    param(
        [Parameter(Mandatory)] [string]$Source,
        [Parameter(Mandatory)] [string]$Destination
    )

    $sourcePath = (Resolve-Path -LiteralPath $Source).Path
    $sourceImage = [System.Drawing.Image]::FromFile($sourcePath)

    try {
        $outputWidth = [int][Math]::Round($sourceImage.Width * ($OutputHeight / $sourceImage.Height))
        $outputImage = New-Object System.Drawing.Bitmap($outputWidth, $OutputHeight, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $outputImage.SetResolution(96, 96)

        try {
            $graphics = [System.Drawing.Graphics]::FromImage($outputImage)
            try {
                $graphics.Clear([System.Drawing.Color]::Transparent)
                $graphics.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
                $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
                $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
                $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
                $graphics.DrawImage($sourceImage, 0, 0, $outputWidth, $OutputHeight)
            }
            finally {
                $graphics.Dispose()
            }

            $destinationPath = Join-Path (Resolve-Path -LiteralPath $OutputDirectory).Path $Destination
            $outputImage.Save($destinationPath, [System.Drawing.Imaging.ImageFormat]::Png)
        }
        finally {
            $outputImage.Dispose()
        }
    }
    finally {
        $sourceImage.Dispose()
    }
}

New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
Export-TransparentPng -Source $AuroraSource -Destination "aurora-cosmic-guardian-v1.png"
Export-TransparentPng -Source $SolarSource -Destination "solar-cosmic-guardian-v1.png"

