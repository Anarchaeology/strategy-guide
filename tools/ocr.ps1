# Read the text of every page with Tesseract, from the original 300 DPI pictures.
#
#   powershell -File tools\ocr.ps1 -Originals C:\work\originals -Work C:\work\ocr
#   python tools\words.py C:\work\ocr
#
# -Originals is the folder tools\extract_pages.py wrote (page-001.jpg ...). -Work gets one cleaned picture and one
# Tesseract table (NNN.tsv: every word with its place on the page) per page; tools\words.py turns those into words\.
# Needs Tesseract 5 (winget install UB-Mannheim.TesseractOCR).
#
# Each page is cleaned first, because on the pages as scanned Tesseract takes the grey artwork behind the text and the
# shaded table rows for pictures and skips most of the words on them (47 of about 800 on a nano table page):
#   1. greyscale;
#   2. shrunk to two thirds and enlarged again, which blurs the print's halftone dots into flat grey;
#   3. levels: 70 and darker become black, 150 and lighter become white, so the artwork and the shading drop out.
param(
  [Parameter(Mandatory = $true)][string]$Originals,
  [Parameter(Mandatory = $true)][string]$Work,
  [string]$Tesseract = "C:\Program Files\Tesseract-OCR\tesseract.exe"
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationCore, WindowsBase
Add-Type -TypeDefinition 'public static class PageLevels { public static void Apply(byte[] p, int lo, int hi) { var t = new byte[256]; for (int i = 0; i < 256; i++) { int v = (i - lo) * 255 / (hi - lo); t[i] = (byte)(v < 0 ? 0 : v > 255 ? 255 : v); } for (int i = 0; i < p.Length; i++) p[i] = t[p[i]]; } }'
New-Item -ItemType Directory -Force $Work | Out-Null
$gray = [Windows.Media.PixelFormats]::Gray8
$files = Get-ChildItem $Originals -Filter page-*.jpg | Sort-Object Name
$clock = [Diagnostics.Stopwatch]::StartNew()
foreach ($f in $files) {
  $n = $f.BaseName -replace '^page-', ''
  $fs = [IO.File]::OpenRead($f.FullName)
  $img = ([Windows.Media.Imaging.BitmapDecoder]::Create($fs, 'PreservePixelFormat', 'OnLoad')).Frames[0]; $fs.Close()
  $g = New-Object Windows.Media.Imaging.FormatConvertedBitmap($img, $gray, $null, 0)
  $small = New-Object Windows.Media.Imaging.TransformedBitmap($g, (New-Object Windows.Media.ScaleTransform(0.67, 0.67)))
  $sb = New-Object byte[] ($small.PixelWidth * $small.PixelHeight); $small.CopyPixels($sb, $small.PixelWidth, 0)
  $flat = [Windows.Media.Imaging.BitmapSource]::Create($small.PixelWidth, $small.PixelHeight, 96, 96, $gray, $null, $sb, $small.PixelWidth)
  $back = New-Object Windows.Media.Imaging.TransformedBitmap($flat, (New-Object Windows.Media.ScaleTransform(($g.PixelWidth / $small.PixelWidth), ($g.PixelHeight / $small.PixelHeight))))
  $buf = New-Object byte[] ($back.PixelWidth * $back.PixelHeight); $back.CopyPixels($buf, $back.PixelWidth, 0)
  [PageLevels]::Apply($buf, 70, 150)
  $clean = [Windows.Media.Imaging.BitmapSource]::Create($back.PixelWidth, $back.PixelHeight, 300, 300, $gray, $null, $buf, $back.PixelWidth)
  $enc = New-Object Windows.Media.Imaging.PngBitmapEncoder; $enc.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($clean))
  $png = Join-Path $Work "$n.png"; $o = [IO.File]::Create($png); $enc.Save($o); $o.Close()
  $ErrorActionPreference = 'Continue'   # Tesseract writes its progress to stderr
  & $Tesseract $png (Join-Path $Work $n) --dpi 300 -l eng --psm 3 tsv 2>$null
  $ErrorActionPreference = 'Stop'
  if (-not (Test-Path (Join-Path $Work "$n.tsv"))) { throw "Tesseract wrote nothing for page $n" }
  Remove-Item $png
}
"read {0} pages in {1:n0} s into {2}" -f $files.Count, $clock.Elapsed.TotalSeconds, $Work
