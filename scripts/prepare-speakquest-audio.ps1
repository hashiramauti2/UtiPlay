param(
    [string]$ApiPath = (Join-Path $PSScriptRoot '../../UtiPlay-API'),
    [string]$Voice = 'Microsoft Zira Desktop'
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
Get-Command ffmpeg -ErrorAction Stop | Out-Null
$taskPhp = @'
require 'app/Services/LanguageLabContent.php';
require 'app/Services/LanguageLabStarterContent.php';
echo json_encode((new App\Services\LanguageLabStarterContent)->audioTexts());
'@
Push-Location -LiteralPath $ApiPath
try {
    $taskTexts = (& php -r $taskPhp) | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0) { throw 'Gagal membaca sumber materi SpeakQuest.' }
} finally { Pop-Location }

$taskOutput = Join-Path $PSScriptRoot '../public/assets/language-lab'
$taskWave = Join-Path ([IO.Path]::GetTempPath()) ('speakquest-' + [Guid]::NewGuid().ToString('N') + '.wav')
$taskSpeaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
$taskHasher = [Security.Cryptography.SHA256]::Create()
try {
    $taskSpeaker.SelectVoice($Voice)
    $taskSpeaker.Rate = -1
    foreach ($taskText in $taskTexts) {
        $taskHash = [BitConverter]::ToString($taskHasher.ComputeHash([Text.Encoding]::UTF8.GetBytes($taskText))).Replace('-', '').ToLowerInvariant().Substring(0, 16)
        $taskTarget = Join-Path $taskOutput ('starter-' + $taskHash + '.mp3')
        $taskSpeaker.SetOutputToWaveFile($taskWave)
        $taskSpeaker.Speak($taskText)
        $taskSpeaker.SetOutputToNull()
        & ffmpeg -nostdin -hide_banner -loglevel error -y -i $taskWave -codec:a libmp3lame -b:a 64k $taskTarget
        if ($LASTEXITCODE -ne 0) { throw "Gagal membuat audio: $taskText" }
    }
    Write-Output ('Audio SpeakQuest siap: ' + $taskTexts.Count + ' klip.')
} finally {
    $taskSpeaker.Dispose()
    $taskHasher.Dispose()
    if (Test-Path -LiteralPath $taskWave) { Remove-Item -LiteralPath $taskWave }
}
