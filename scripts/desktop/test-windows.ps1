# Exercise NSIS on a fresh hosted Windows runner. Requires the actual release installer.
$ErrorActionPreference = 'Stop'
$setup = (Resolve-Path '.\Mind-Lite-Windows-x64-Setup.exe').Path
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\MindLite'
if ($env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or (Test-Path $key)) {
  throw 'This test only runs on a clean GitHub-hosted Windows machine.'
}
$default = Join-Path $env:LOCALAPPDATA 'Programs\Mind Lite'
$dir = Join-Path $env:RUNNER_TEMP '应用程序\Mind Lite'
if ($dir.StartsWith($env:SystemDrive, [StringComparison]::OrdinalIgnoreCase)) {
  subst R: $env:RUNNER_TEMP
  $dir = 'R:\应用程序\Mind Lite'
}

# Use the standard dialog control IDs so that the test works in any UI language.
Add-Type @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class Wizard {
  delegate bool Visit(IntPtr hwnd, IntPtr value);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr h, Visit fn, IntPtr value);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr h);
  [DllImport("user32.dll")] static extern int GetDlgCtrlID(IntPtr h);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr SendMessage(IntPtr h, int msg, IntPtr w, StringBuilder s);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern bool PostMessage(IntPtr h, int msg, IntPtr w, IntPtr l);
  public static IntPtr Find(IntPtr parent, int id) {
    if (parent==IntPtr.Zero) return IntPtr.Zero;
    IntPtr result = IntPtr.Zero;
    EnumChildWindows(parent,(h,v) => {
      if (GetDlgCtrlID(h)==id && IsWindowVisible(h)) result=h;
      return result==IntPtr.Zero;
    }, IntPtr.Zero);
    return result;
  }
  public static string Text(IntPtr h) {
    var s = new StringBuilder(1024);
    SendMessage(h,13,(IntPtr)s.Capacity,s);
    return s.ToString();
  }
  public static void SetText(IntPtr h, string s) {
    SendMessage(h,12,IntPtr.Zero,new StringBuilder(s));
  }
  public static void Next(IntPtr h) {
    var button = Find(h,1);
    if (!IsWindowEnabled(button) || !PostMessage(button,0xf5,IntPtr.Zero,IntPtr.Zero))
      throw new Exception("Wizard button is not enabled");
  }
}
'@
function Wait-ForCondition($description, [scriptblock]$check) {
  $deadline = (Get-Date).AddSeconds(75)
  while (-not (& $check)) {
    if ((Get-Date) -gt $deadline) { throw "Timed out waiting for $description" }
    Start-Sleep -Milliseconds 300
  }
  Write-Host "Verified $description"
}

foreach ($expected in @($default, $dir)) {
  $process = Start-Process -FilePath $setup -PassThru
  Wait-ForCondition 'welcome page' {
    $process.Refresh()
    [Wizard]::IsWindowEnabled([Wizard]::Find($process.MainWindowHandle, 1))
  }
  $window = $process.MainWindowHandle
  [Wizard]::Next($window)
  Wait-ForCondition 'destination path and Browse button' {
    [Wizard]::Find($window,1019) -ne [IntPtr]::Zero -and [Wizard]::IsWindowEnabled([Wizard]::Find($window,1001))
  }
  $edit = [Wizard]::Find($window, 1019)
  Start-Sleep -Milliseconds 600
  $actual = [Wizard]::Text($edit)
  Write-Host "::notice::Suggested directory = $actual"
  if ([IO.Path]::TrimEndingDirectorySeparator($actual) -ne $expected) { throw "Expected [$expected] but got [$actual], registered [$((Get-ItemProperty $key -ErrorAction SilentlyContinue).InstallLocation)]" }
  if ($expected -eq $default) { [Wizard]::SetText($edit, $dir) }
  Wait-ForCondition "selected path $dir" {
    [IO.Path]::TrimEndingDirectorySeparator([Wizard]::Text($edit)) -eq $dir -and [Wizard]::IsWindowEnabled([Wizard]::Find($window,1))
  }
  [Wizard]::Next($window)
  Wait-ForCondition 'install and finish page' {
    (Test-Path "$dir\Uninstall.exe") -and [Wizard]::Find($window,1019) -eq [IntPtr]::Zero -and
      [Wizard]::IsWindowEnabled([Wizard]::Find($window,1))
  }
  $registration = Get-ItemProperty $key
  if ($registration.InstallLocation -ne $dir -or $registration.UninstallString -ne ('"' + $dir + '\Uninstall.exe"')) {
    throw 'Invalid uninstall registration'
  }
  if (Test-Path "$default\Mind Lite.exe") { throw 'An unexpected copy was installed on the system drive' }
  $explorer = New-Object -ComObject Shell.Application
  foreach ($folder in @('Programs','Desktop')) {
    $link = Join-Path ([Environment]::GetFolderPath($folder)) 'Mind Lite.lnk'
    if (!(Test-Path $link)) {
      Write-Host "::notice::Available shortcuts: $((Get-ChildItem (Split-Path $link) -Filter '*Mind*').Name)"
      throw "Missing shortcut $link"
    }
    $item = $explorer.NameSpace((Split-Path $link)).ParseName('Mind Lite.lnk')
    $target = $item.GetLink.Path
    Write-Host "::notice::$folder shortcut (Explorer) $target"
    if ($target -ne "$dir\Mind Lite.exe") {
      throw "Invalid shortcut $link"
    }
  }
  [Wizard]::Next($window)
  Wait-ForCondition 'installer exit' { $process.HasExited }
  if ($process.ExitCode -ne 0) { throw "Setup failed with exit code $($process.ExitCode)" }
  Wait-ForCondition 'Mind Lite launch from selected folder' {
    Get-Process -Name 'Mind Lite' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero }
  }
  $app = Get-Process -Name 'Mind Lite' | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } | Select-Object -First 1
  Write-Host "::notice::Opened $($app.Path) with title $($app.MainWindowTitle)"
  Start-Sleep -Seconds 2
  $app.CloseMainWindow() | Out-Null
  Wait-ForCondition 'Mind Lite exit' { !(Get-Process -Name 'Mind Lite' -ErrorAction SilentlyContinue) }
}
Start-Process $link
Wait-ForCondition 'launch via shortcut' {
  Get-Process -Name 'Mind Lite' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero }
}
$app = Get-Process -Name 'Mind Lite' | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } | Select-Object -First 1
if ($app.Path -ne "$dir\Mind Lite.exe") { throw "Unexpected app location $($app.Path)" }
Write-Host "::notice::Shortcut launched $($app.Path)"
Start-Sleep -Seconds 2
$app.CloseMainWindow() | Out-Null
Wait-ForCondition 'app exit' { !(Get-Process -Name 'Mind Lite' -ErrorAction SilentlyContinue) }
Set-Content "$dir\keep.txt" 'user file'
Start-Process -FilePath "$dir\Uninstall.exe" -ArgumentList '/S' -Wait
Wait-ForCondition 'uninstaller cleanup' {
  !(Test-Path $key) -and !(Test-Path "$dir\Mind Lite.exe") -and !(Test-Path "$dir\resources\app.asar")
}
if (!(Test-Path "$dir\keep.txt")) { throw 'Uninstaller removed an unrelated file' }
Write-Host 'Custom installation, repeat installation, launch and uninstall all passed.'
