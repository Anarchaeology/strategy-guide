# Make the page pictures the section shows (pages\001.jpg ...) from the original 300 DPI pictures.
#
#   powershell -File tools\pages.ps1 -Originals C:\work\originals
#   python tools\build.py
#
# -Originals is the folder tools\extract_pages.py wrote (page-001.jpg ...). Each page is scaled to two thirds (200 DPI)
# and saved as a JPEG at quality 60: greyscale, since the book is printed in black and white, except the pictures
# named in -Colour (the two covers), which keep their colour. The owner compared 150 and 200 DPI and chose 200 as the
# more readable (11 Dec 2026).
param(
  [Parameter(Mandatory = $true)][string]$Originals,
  [string[]]$Colour = @('001', '258'),
  [double]$Scale = 2 / 3,
  [int]$Quality = 60
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationCore, WindowsBase
$out = Join-Path (Split-Path $PSScriptRoot -Parent) 'pages'
New-Item -ItemType Directory -Force $out | Out-Null
$files = Get-ChildItem $Originals -Filter page-*.jpg | Sort-Object Name
foreach ($f in $files) {
  $n = $f.BaseName -replace '^page-', ''
  $fs = [IO.File]::OpenRead($f.FullName)
  $img = ([Windows.Media.Imaging.BitmapDecoder]::Create($fs, 'PreservePixelFormat', 'OnLoad')).Frames[0]; $fs.Close()
  if ($Colour -notcontains $n) { $img = New-Object Windows.Media.Imaging.FormatConvertedBitmap($img, [Windows.Media.PixelFormats]::Gray8, $null, 0) }
  $small = New-Object Windows.Media.Imaging.TransformedBitmap($img, (New-Object Windows.Media.ScaleTransform($Scale, $Scale)))
  $enc = New-Object Windows.Media.Imaging.JpegBitmapEncoder; $enc.QualityLevel = $Quality
  $enc.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($small))
  $o = [IO.File]::Create((Join-Path $out "$n.jpg")); $enc.Save($o); $o.Close()
}
$m = Get-ChildItem $out -Filter *.jpg | Measure-Object Length -Sum
"pages\: {0} pictures, {1:n1} MB" -f $m.Count, ($m.Sum / 1MB)
