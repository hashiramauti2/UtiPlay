param(
    [string]$SourceDirectory = 'G:\My Drive\00. PENTING WEB\LOGO CONCEPT\UtiPlay'
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$brandOutput = Join-Path $PSScriptRoot '..\public\assets\brand'
New-Item -ItemType Directory -Path $brandOutput -Force | Out-Null

function Export-BrandImage([string]$SourceName, [string]$OutputName, [int]$Width, [int]$SquareSize = 0) {
    $sourceImage = [System.Drawing.Image]::FromFile((Join-Path $SourceDirectory $SourceName))
    try {
        $height = [int][Math]::Round($Width * $sourceImage.Height / $sourceImage.Width)
        $canvasWidth = $Width
        $canvasHeight = $height
        if ($SquareSize -gt 0) {
            $canvasWidth = $SquareSize
            $canvasHeight = $SquareSize
            $ratio = [Math]::Min($SquareSize / $sourceImage.Width, $SquareSize / $sourceImage.Height)
            $Width = [int][Math]::Round($sourceImage.Width * $ratio)
            $height = [int][Math]::Round($sourceImage.Height * $ratio)
        }
        $bitmap = [System.Drawing.Bitmap]::new($canvasWidth, $canvasHeight, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
        try {
            $graphics.Clear([System.Drawing.Color]::Transparent)
            $graphics.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
            $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
            $targetRect = [System.Drawing.Rectangle]::new([int](($canvasWidth - $Width) / 2), [int](($canvasHeight - $height) / 2), $Width, $height)
            $graphics.DrawImage($sourceImage, $targetRect)
            $bitmap.Save((Join-Path $brandOutput $OutputName), [System.Drawing.Imaging.ImageFormat]::Png)
        } finally {
            $graphics.Dispose()
            $bitmap.Dispose()
        }
    } finally {
        $sourceImage.Dispose()
    }
}

Export-BrandImage '02. LANDSCAPE LOGO.png' 'utiplay-landscape.png' 640
Export-BrandImage '01. STACKED LOGO.png' 'utiplay-stacked.png' 384
Export-BrandImage '04. LOGO ONLY.png' 'utiplay-mark.png' 256 256
Export-BrandImage '03. FAVICO LOGO.png' 'utiplay-icon.png' 192 192
Export-BrandImage '03. FAVICO LOGO.png' 'favicon.png' 64 64
Export-BrandImage '03. FAVICO LOGO.png' 'apple-touch-icon.png' 180 180
