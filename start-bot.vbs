' Bot Auto-Start Script for Windows
' Ye script Windows startup pe bot ko automatically chala degi
' PM2 resurrect se saved process list restore hoti hai

Dim shell
Set shell = CreateObject("WScript.Shell")

' Wait 10 seconds for system to fully boot
WScript.Sleep 10000

' Run pm2 resurrect in hidden window (0 = hidden, true = wait)
shell.Run "pm2 resurrect", 0, False

' Also ensure the bot process is started even if dump is old
shell.Run "cd /d C:\Users\harsh\freebuff-project\THE FORTH WALL bot && pm2 start index.js --name forth-wall-bot --update-env", 0, False

Set shell = Nothing
