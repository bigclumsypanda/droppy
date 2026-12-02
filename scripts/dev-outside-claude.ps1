# Starts `pnpm dev` outside the calling process tree (through WMI), so a sandboxed parent does not hand the app a
# virtualized AppData. The log goes to ~/.tools/tauri-dev.log.
param(
  [string]$Pnpm = (Join-Path $env:USERPROFILE ".tools\node_modules\.bin\pnpm.cmd"),
  [string]$Log = (Join-Path $env:USERPROFILE ".tools\tauri-dev.log")
)

$repo = Split-Path -Parent $PSScriptRoot
$bin = Split-Path -Parent $Pnpm
# pnpm must be on PATH too: `tauri dev` runs `pnpm dev:web` as its before-dev command.
$command = "cmd.exe /c `"set PATH=$bin;%PATH%&& cd /d `"$repo`" && `"$Pnpm`" dev > `"$Log`" 2>&1`""
$result = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $command; CurrentDirectory = $repo }

if ($result.ReturnValue -ne 0) {
  throw "Could not start pnpm dev (WMI code $($result.ReturnValue))."
}

Write-Output "Started pnpm dev (PID $($result.ProcessId)); log: $Log"
