# Generates the neon "Electric Bolt" mouse cursors used by the site.
# Run from the repository root: powershell -ExecutionPolicy Bypass -File scripts/generate-cursors.ps1
Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = 'Stop'
$root = Join-Path (Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)) 'public/cursors'

$themes = @(
  @{
    Name = 'bolt-cyan'
    Start = [System.Drawing.Color]::FromArgb(255, 186, 255, 255)
    End = [System.Drawing.Color]::FromArgb(255, 6, 182, 212)
    Glow = [System.Drawing.Color]::FromArgb(255, 34, 211, 238)
  },
  @{
    Name = 'bolt-violet'
    Start = [System.Drawing.Color]::FromArgb(255, 245, 208, 254)
    End = [System.Drawing.Color]::FromArgb(255, 124, 58, 237)
    Glow = [System.Drawing.Color]::FromArgb(255, 167, 139, 250)
  }
)

# Lightning silhouette: sharp tip at (3,3) so the hotspot feels like a pointer.
$bolt = @(
  @(3, 3),
  @(14, 6),
  @(10, 13),
  @(24, 14),
  @(12, 30),
  @(14, 20),
  @(4, 19)
)

function New-BoltImage {
  param(
    [hashtable]$Theme,
    [bool]$Pointer,
    [string]$OutputPath
  )

  $scale = 4
  $size = 32 * $scale
  $bitmap = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bitmap)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)

  $points = New-Object System.Collections.Generic.List[System.Drawing.PointF]
  foreach ($p in $bolt) {
    $points.Add((New-Object System.Drawing.PointF(($p[0] * $scale), ($p[1] * $scale))))
  }
  $pointArray = $points.ToArray()

  $glow = $Theme.Glow
  $dark = [System.Drawing.Color]::FromArgb(255, 3, 7, 18)
  $white = [System.Drawing.Color]::FromArgb(255, 255, 255, 255)

  # Outer electric glow (widest first).
  foreach ($layer in @(@(22, 30), @(15, 55), @(9, 90))) {
    $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb($layer[1], $glow.R, $glow.G, $glow.B), $layer[0])
    $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $g.DrawPolygon($pen, $pointArray)
    $pen.Dispose()
  }

  # Dark border keeps the bolt readable on dark backgrounds.
  $outline = New-Object System.Drawing.Pen($dark, 11)
  $outline.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $g.DrawPolygon($outline, $pointArray)
  $outline.Dispose()

  # Neon gradient body.
  $gradientRect = New-Object System.Drawing.RectangleF(0, 0, $size, $size)
  $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($gradientRect, $Theme.Start, $Theme.End, 55.0)
  $g.FillPolygon($brush, $pointArray)
  $brush.Dispose()

  # Bright inner current line.
  $core = @(
    (New-Object System.Drawing.PointF((4 * $scale), (4.5 * $scale))),
    (New-Object System.Drawing.PointF((13 * $scale), (7 * $scale))),
    (New-Object System.Drawing.PointF((9.5 * $scale), (13 * $scale))),
    (New-Object System.Drawing.PointF((20.5 * $scale), (14.2 * $scale)))
  )
  $corePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(210, 255, 255, 255), (2.2 * $scale))
  $corePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $corePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $corePen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $g.DrawLines($corePen, $core)
  $corePen.Dispose()

  if ($Pointer) {
    # Small click sparks distinguish the pointer variant without moving the hotspot.
    $sparkPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(235, 255, 255, 255), (1.6 * $scale))
    $sparkPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $sparkPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $sparkPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $g.DrawLine($sparkPen, (23 * $scale), (23 * $scale), (27 * $scale), (27 * $scale))
    $g.DrawLine($sparkPen, (27 * $scale), (22.5 * $scale), (27 * $scale), (23.5 * $scale))
    $g.DrawLine($sparkPen, (22.5 * $scale), (27 * $scale), (23.5 * $scale), (27 * $scale))
    $sparkPen.Dispose()

    $sparkBrush = New-Object System.Drawing.SolidBrush($white)
    $g.FillEllipse($sparkBrush, (25 * $scale), (25 * $scale), (2.4 * $scale), (2.4 * $scale))
    $sparkBrush.Dispose()
  }

  $g.Dispose()

  # Downsample for crisp 32x32 cursor output.
  $final = New-Object System.Drawing.Bitmap(32, 32, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $fg = [System.Drawing.Graphics]::FromImage($final)
  $fg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $fg.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $fg.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $fg.Clear([System.Drawing.Color]::Transparent)
  $fg.DrawImage($bitmap, 0, 0, 32, 32)
  $fg.Dispose()
  $bitmap.Dispose()

  $final.Save($OutputPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $final.Dispose()
}

foreach ($theme in $themes) {
  New-BoltImage -Theme $theme -Pointer $false -OutputPath (Join-Path $root "$($theme.Name).png")
  New-BoltImage -Theme $theme -Pointer $true -OutputPath (Join-Path $root "$($theme.Name)-pointer.png")
}

Write-Output 'Generated bolt cursors in public/cursors.'
