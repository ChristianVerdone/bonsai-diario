# Disegna le icone dell'app (un bonsai stilizzato) in public/icone.
# Uso: powershell -NoProfile -File scripts/genera-icone.ps1
Add-Type -AssemblyName System.Drawing

$cartella = Join-Path $PSScriptRoot '..\public\icone'
New-Item -ItemType Directory -Force $cartella | Out-Null

function New-Icona([int]$lato, [string]$nome) {
  $bmp = New-Object System.Drawing.Bitmap $lato, $lato
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.Clear([System.Drawing.ColorTranslator]::FromHtml('#2f5d3a'))
  $s = $lato / 512.0
  $g.ScaleTransform($s, $s)

  $chiaro = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#f6f4ee'))
  $foglia = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#a9d3a0'))
  $tronco = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml('#f6f4ee')), 30
  $tronco.StartCap = 'Round'
  $tronco.EndCap = 'Round'

  # Tronco e ramo, dentro la zona sicura delle icone maskable
  $g.DrawBezier($tronco, 256, 372, 200, 310, 320, 260, 262, 180)
  $g.DrawBezier($tronco, 248, 290, 220, 270, 190, 275, 165, 262)

  # Chiome
  $g.FillEllipse($foglia, 188, 108, 170, 100)
  $g.FillEllipse($foglia, 98, 210, 130, 74)
  $g.FillEllipse($foglia, 280, 232, 124, 70)

  # Vaso
  $vaso = [System.Drawing.Point[]]@(
    (New-Object System.Drawing.Point 140, 368),
    (New-Object System.Drawing.Point 372, 368),
    (New-Object System.Drawing.Point 344, 420),
    (New-Object System.Drawing.Point 168, 420)
  )
  $g.FillPolygon($chiaro, $vaso)

  $bmp.Save((Join-Path $cartella $nome), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
}

New-Icona 180 'apple-touch-icon.png'
New-Icona 192 'icona-192.png'
New-Icona 512 'icona-512.png'
