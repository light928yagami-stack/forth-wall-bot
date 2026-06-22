' ============================================================
'  THE FORTH WALL Bot — Windows Auto-Start Script (VBScript)
'  Ye script Windows startup pe bot ko automatically chala degi
'  Works on ANY machine — no hardcoded paths needed!
' ============================================================
' Yeh VBScript Windows Task Scheduler ya Startup folder mein
' rakh sakte ho. Bot automatically start ho jayega.

Dim shell, fso, currentDir, parentDir

Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

' Get the directory where THIS script is located
currentDir = fso.GetParentFolderName(WScript.ScriptFullName)
' Go one level up (project root)
parentDir = fso.GetParentFolderName(currentDir)

' Wait 10 seconds for system to fully boot
WScript.Sleep 10000

' Change to project directory and start bot
shell.CurrentDirectory = parentDir

' Check if PM2 is available, otherwise use node directly
Dim pm2Check
On Error Resume Next
pm2Check = shell.Run("cmd /c where pm2 >nul 2>&1", 0, True)
On Error GoTo 0

If Err.Number = 0 Then
    ' PM2 available
    shell.Run "cmd /c pm2 resurrect", 0, False
    shell.Run "cmd /c pm2 start index.js --name forth-wall-bot --update-env", 0, False
Else
    ' Fallback to node
    shell.Run "cmd /c start /B node index.js", 0, False
End If

Set shell = Nothing
Set fso = Nothing
