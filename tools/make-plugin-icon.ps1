# Renders the plugin icon (Stream Deck "Plugins" list / store) as PNG:
# imgs/plugin.png (256 px) and imgs/plugin@2x.png (512 px).
#   powershell -NoProfile -File tools\make-plugin-icon.ps1

Add-Type -AssemblyName System.Drawing
$imgs = Join-Path $PSScriptRoot '..\io.github.dominikest.agentsroom-deck.sdPlugin\imgs'

function New-Icon([int]$size, [string]$file) {
    $bmp = New-Object System.Drawing.Bitmap $size, $size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'
    $g.TextRenderingHint = 'AntiAliasGridFit'
    $g.Clear([System.Drawing.Color]::Transparent)

    $s = $size / 256.0
    $bg = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 28, 29, 33))
    $accent = [System.Drawing.Color]::FromArgb(255, 255, 153, 102)

    # rounded square
    $r = 56 * $s
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $w = $size - 1
    $path.AddArc(0, 0, $r, $r, 180, 90)
    $path.AddArc($w - $r, 0, $r, $r, 270, 90)
    $path.AddArc($w - $r, $w - $r, $r, $r, 0, 90)
    $path.AddArc(0, $w - $r, $r, $r, 90, 90)
    $path.CloseFigure()
    $g.FillPath($bg, $path)

    # robot head
    $pen = New-Object System.Drawing.Pen $accent, (12 * $s)
    $pen.LineJoin = 'Round'
    $pen.StartCap = 'Round'
    $pen.EndCap = 'Round'
    $head = New-Object System.Drawing.Drawing2D.GraphicsPath
    $hx = 58 * $s; $hy = 82 * $s; $hw = 140 * $s; $hh = 112 * $s; $hr = 36 * $s
    $head.AddArc($hx, $hy, $hr, $hr, 180, 90)
    $head.AddArc($hx + $hw - $hr, $hy, $hr, $hr, 270, 90)
    $head.AddArc($hx + $hw - $hr, $hy + $hh - $hr, $hr, $hr, 0, 90)
    $head.AddArc($hx, $hy + $hh - $hr, $hr, $hr, 90, 90)
    $head.CloseFigure()
    $g.DrawPath($pen, $head)
    $g.DrawLine($pen, 128 * $s, 82 * $s, 128 * $s, 48 * $s)
    $dot = New-Object System.Drawing.SolidBrush $accent
    $g.FillEllipse($dot, 116 * $s, 30 * $s, 24 * $s, 24 * $s)
    $g.FillEllipse($dot, 88 * $s, 118 * $s, 26 * $s, 26 * $s)
    $g.FillEllipse($dot, 142 * $s, 118 * $s, 26 * $s, 26 * $s)
    $g.DrawLine($pen, 104 * $s, 166 * $s, 152 * $s, 166 * $s)

    # deck key grid hint under the head
    $grid = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 236, 236, 240))
    for ($i = 0; $i -lt 3; $i++) {
        $g.FillRectangle($grid, (78 + $i * 36) * $s, 212 * $s, 28 * $s, 14 * $s)
    }

    $bmp.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose(); $bmp.Dispose()
}

New-Icon 256 (Join-Path $imgs 'plugin.png')
New-Icon 512 (Join-Path $imgs 'plugin@2x.png')
Write-Output "plugin icon written to $imgs"
