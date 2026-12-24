param([int]$BrowserId,[ValidateSet('F11','Escape')][string]$Key)
$ErrorActionPreference='Stop'
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class TestWindow {
 [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, int msg, IntPtr key, IntPtr flags);

}
"@
$browser=Get-Process -Id $BrowserId
$hwnd=$browser.MainWindowHandle
if($browser.ProcessName -ne 'chrome' -or !$hwnd){throw "Temporary browser has no valid Chrome handle"}
$vk=if($Key -eq 'F11'){122}else{27}
$scan=if($Key -eq 'F11'){87}else{1}
$flags=1+($scan -shl 16)
if(![TestWindow]::PostMessage($hwnd,256,[intptr]$vk,[intptr]$flags)){throw "key down failed"}
if(![TestWindow]::PostMessage($hwnd,257,[intptr]$vk,[intptr]($flags - 1073741824))){throw "key up failed"}
