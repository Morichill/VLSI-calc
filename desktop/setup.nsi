Unicode true
!include "MUI2.nsh"
!include "LogicLib.nsh"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Morichill.VLSIStudio"
Var StagePath
Var BackupPath
Var TxnItem
Var TxnRecovery
Var PreviousVersion
Var TxnOutcome
Var InstalledVersion
Name "VLSI Studio ${VER} (${ARCH})"
OutFile "${OUT}"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\VLSI Studio"
InstallDirRegKey HKCU "${KEY}" "InstallLocation"
SetCompressor /SOLID zlib
VIProductVersion "${VER}.0"
VIAddVersionKey "ProductName" "VLSI Studio"
VIAddVersionKey "FileVersion" "${VER}"
VIAddVersionKey "FileDescription" "VLSI Studio Setup (${ARCH})"
VIAddVersionKey "LegalCopyright" "VLSI Studio contributors"
!define MUI_ICON "studio.ico"
!define MUI_UNICON "studio.ico"
!define MUI_ABORTWARNING
!define MUI_LANGDLL_ALLLANGUAGES
!define MUI_LANGDLL_REGISTRY_ROOT HKCU
!define MUI_LANGDLL_REGISTRY_KEY "${KEY}"
!define MUI_LANGDLL_REGISTRY_VALUENAME "Language"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\VLSIStudio.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Russian"
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "SimpChinese"
LangString shortcut ${LANG_RUSSIAN} "Ярлык на рабочем столе"
LangString shortcut ${LANG_ENGLISH} "Desktop shortcut"
LangString shortcut ${LANG_SIMPCHINESE} "桌面快捷方式"
LangString occupied ${LANG_RUSSIAN} "Выберите пустую папку или текущую папку VLSI Studio. Перед обновлением закройте программу."
LangString occupied ${LANG_ENGLISH} "Choose an empty directory or the existing VLSI Studio folder. Close VLSI Studio before updating."
LangString occupied ${LANG_SIMPCHINESE} "选择空目录或原安装目录，更新前请关闭 VLSI Studio。"
LangString updateFailed ${LANG_RUSSIAN} "Не удалось обновить приложение. Предыдущие файлы восстановлены."
LangString updateFailed ${LANG_ENGLISH} "The update failed. Previous files were restored."
LangString updateFailed ${LANG_SIMPCHINESE} "更新失败，已恢复原文件。"
LangString recoveryFailed ${LANG_RUSSIAN} "Не удалось восстановить все файлы. Закройте приложение и повторно запустите этот установщик."
LangString recoveryFailed ${LANG_ENGLISH} "Some files could not be restored. Close the application and rerun this installer."
LangString recoveryFailed ${LANG_SIMPCHINESE} "部分文件未恢复。请关闭应用并重新运行此安装程序。"
!macro LockVlsiInstaller
  System::Call 'kernel32::CreateMutexW(p0,i0,w "Local\Morichill.VLSIStudio.Update")p.r0 ?e'
  Pop $1
  ${If} $0 == 0
  ${OrIf} $1 == 183
    SetErrorLevel 2
    Abort
  ${EndIf}
!macroend
Function .onInit
  !insertmacro MUI_LANGDLL_DISPLAY
  !insertmacro LockVlsiInstaller
FunctionEnd
Function un.onInit
  !insertmacro MUI_UNGETLANGUAGE
  !insertmacro LockVlsiInstaller
FunctionEnd
Function TxnPromote
  Exch $TxnItem
  ClearErrors
  IfFileExists "$INSTDIR\$TxnItem" 0 promote
  Rename "$INSTDIR\$TxnItem" "$BackupPath\$TxnItem"
  IfErrors failure
promote:
  Rename "$StagePath\$TxnItem" "$INSTDIR\$TxnItem"
  IfErrors failure
  Pop $TxnItem
  Return
failure:
  FileOpen $1 "$BackupPath\promotion-failed.txt" a
  IfErrors +3
  FileWrite $1 "$TxnItem$\r$\n"
  FileClose $1
  Pop $TxnItem
  SetErrors
FunctionEnd
Function TxnRestore
  Exch $TxnItem
  ClearErrors
  IfFileExists "$BackupPath\$TxnItem" restore
  IfFileExists "$StagePath\$TxnItem" done
  ; A newly installed entry has neither an old copy nor a staged copy.
  IfFileExists "$INSTDIR\$TxnItem" 0 done
  Rename "$INSTDIR\$TxnItem" "$StagePath\$TxnItem"
  IfErrors failure
  Goto done
restore:
  IfFileExists "$INSTDIR\$TxnItem" 0 moveBackup
  ; Returning the replacement to staging makes a subsequent rollback safe.
  Rename "$INSTDIR\$TxnItem" "$StagePath\$TxnItem"
  IfErrors failure
moveBackup:
  Rename "$BackupPath\$TxnItem" "$INSTDIR\$TxnItem"
  IfErrors failure
  ; A move interrupted before promotion already has a staged replacement.
done:
  Pop $TxnItem
  Return
failure:
  StrCpy $TxnRecovery "failed"
  FileOpen $1 "$BackupPath\rollback-failed.txt" a
  IfErrors +3
  FileWrite $1 "$TxnItem$\r$\n"
  FileClose $1
  Pop $TxnItem
FunctionEnd
Function TxnRollback
  StrCpy $TxnRecovery "ok"
  !include "${ROLLBACK_LIST}"
FunctionEnd
Function TxnReceipt
  ClearErrors
  FileOpen $1 "$INSTDIR\.vlsi-update.json" w
  IfErrors done
  FileWrite $1 '{"format":"VLSI.installation-policy/1","source":"installer","platform":"windows","architecture":"${ARCH}","mode":"current-user","previous":"$PreviousVersion","requested":"${VER}","installed":"$InstalledVersion","outcome":"$TxnOutcome"}$\r$\n'
  FileClose $1
done:
FunctionEnd
Section "VLSI Studio" main
  SectionIn RO
  ReadRegStr $0 HKCU "${KEY}" "InstallLocation"
  ReadRegStr $PreviousVersion HKCU "${KEY}" "DisplayVersion"
  StrCmp $PreviousVersion "" 0 +2
  StrCpy $PreviousVersion "none"
  ${If} $0 != ""
  ${AndIf} $0 != "$INSTDIR"
    Goto blocked
  ${EndIf}
  StrCpy $StagePath "$INSTDIR\.vlsi-stage"
  StrCpy $BackupPath "$INSTDIR\.vlsi-backup"
  IfFileExists "$BackupPath\.vlsi-txn-version" 0 checkStaging
  ClearErrors
  FileOpen $1 "$BackupPath\.vlsi-txn-version" r
  IfErrors blocked
  FileRead $1 $2
  FileClose $1
  StrCmp $2 "${VER}" 0 blocked
  ClearErrors
  FileOpen $1 "$BackupPath\.vlsi-txn-previous" r
  IfErrors blocked
  FileRead $1 $PreviousVersion
  FileClose $1
  IfFileExists "$BackupPath\.vlsi-txn-committed" register 0
  IfFileExists "$StagePath\.vlsi-txn-version" 0 blocked
  Call TxnRollback
  StrCmp $TxnRecovery "ok" 0 recoveryBlocked
  RMDir /r "$BackupPath"
  RMDir /r "$StagePath"
  ; The active tree now contains the previous release, or no files for a fresh install.
  Goto checkStaging
checkStaging:
  IfFileExists "$BackupPath" blocked 0
  IfFileExists "$StagePath\.vlsi-txn-version" 0 vacantStage
  ClearErrors
  FileOpen $1 "$StagePath\.vlsi-txn-version" r
  IfErrors blocked
  FileRead $1 $2
  FileClose $1
  StrCmp $2 "${VER}" 0 blocked
  RMDir /r "$StagePath"
vacantStage:
  IfFileExists "$StagePath" blocked 0
  IfFileExists "$INSTDIR\*.*" 0 install
  IfFileExists "$INSTDIR\.vlsi-studio" 0 blocked
  StrCmp $0 "$INSTDIR" 0 blocked
  IfFileExists "$INSTDIR\VLSIStudio.exe" 0 install
  ClearErrors
  FileOpen $1 "$INSTDIR\VLSIStudio.exe" a
  IfErrors blocked
  FileClose $1
  Goto install
blocked:
  MessageBox MB_ICONSTOP|MB_OK "$(occupied)" /SD IDOK
  SetErrorLevel 2
  Abort
install:
  ClearErrors
  SetOutPath "$StagePath"
  IfErrors blocked
  FileOpen $1 "$StagePath\.vlsi-txn-version" w
  IfErrors stageFailed
  FileWrite $1 "${VER}"
  FileClose $1
  ClearErrors
  File /r "${STAGE}\*.*"
  IfErrors stageFailed
  WriteUninstaller "$StagePath\Uninstall.exe"
  IfErrors stageFailed
  SetOutPath "$INSTDIR"
  CreateDirectory "$BackupPath"
  IfErrors stageFailed
  ClearErrors
  FileOpen $1 "$BackupPath\.vlsi-txn-previous" w
  IfErrors stageFailed
  FileWrite $1 "$PreviousVersion"
  FileClose $1
  ClearErrors
  FileOpen $1 "$BackupPath\.vlsi-txn-version" w
  IfErrors stageFailed
  FileWrite $1 "${VER}"
  FileClose $1
  IfFileExists "$INSTDIR\VLSIStudio.exe" 0 promoteTree
  ClearErrors
  Rename "$INSTDIR\VLSIStudio.exe" "$BackupPath\VLSIStudio.exe"
  IfErrors txFailed
promoteTree:
  !include "${TXN_LIST}"
  ClearErrors
  FileOpen $1 "$BackupPath\.vlsi-txn-committed" w
  IfErrors txFailed
  FileClose $1
register:
  SetOutPath "$INSTDIR"
  CreateShortcut "$SMPROGRAMS\VLSI Studio.lnk" "$INSTDIR\VLSIStudio.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "VLSI Studio (${ARCH})"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${KEY}" "Architecture" "${ARCH}"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\VLSIStudio.exe"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${KEY}" "EstimatedSize" ${KIB}
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  WriteRegStr HKCU "Software\Classes\VLSIStudio.Project" "" "VLSI Studio"
  WriteRegStr HKCU "Software\Classes\VLSIStudio.Project\DefaultIcon" "" '"$INSTDIR\VLSIStudio.exe",0'
  WriteRegStr HKCU "Software\Classes\VLSIStudio.Project\shell\open\command" "" '"$INSTDIR\VLSIStudio.exe" "%1"'
  WriteRegStr HKCU "Software\Classes\.vlsi\OpenWithProgids" "VLSIStudio.Project" ""
  System::Call 'shell32::SHChangeNotify(i 0x08000000,i 0,p 0,p 0)'
  StrCpy $TxnOutcome "installed"
  StrCpy $InstalledVersion "${VER}"
  Call TxnReceipt
  RMDir /r "$StagePath"
  RMDir /r "$BackupPath"
  Goto txDone
txFailed:
  Call TxnRollback
  StrCmp $TxnRecovery "ok" 0 recoveryBlocked
stageFailed:
  SetOutPath "$INSTDIR"
  RMDir /r "$StagePath"
  RMDir /r "$BackupPath"
  StrCmp $PreviousVersion "none" +4
  StrCpy $TxnOutcome "rolled-back"
  StrCpy $InstalledVersion "$PreviousVersion"
  Call TxnReceipt
  MessageBox MB_ICONSTOP|MB_OK "$(updateFailed)" /SD IDOK
  SetErrorLevel 3
  Abort
recoveryBlocked:
  MessageBox MB_ICONSTOP|MB_OK "$(recoveryFailed)" /SD IDOK
  SetErrorLevel 4
  Abort
txDone:
SectionEnd
Section "$(shortcut)"
  CreateShortcut "$DESKTOP\VLSI Studio.lnk" "$INSTDIR\VLSIStudio.exe"
SectionEnd
Section "Uninstall"
  ReadRegStr $0 HKCU "${KEY}" "InstallLocation"
  StrCmp $0 "$INSTDIR" +2
  Abort
  IfFileExists "$INSTDIR\.vlsi-studio" +2
  Abort
  ClearErrors
  Delete "$INSTDIR\VLSIStudio.exe"
  ${If} ${Errors}
    MessageBox MB_OK|MB_ICONSTOP "$(occupied)" /SD IDOK
    SetErrorLevel 2
    Abort
  ${EndIf}
  !include "${REMOVE_LIST}"
  Delete "$INSTDIR\.vlsi-update.json"
  Delete "$DESKTOP\VLSI Studio.lnk"
  Delete "$SMPROGRAMS\VLSI Studio.lnk"
  DeleteRegValue HKCU "Software\Classes\.vlsi\OpenWithProgids" "VLSIStudio.Project"
  DeleteRegKey HKCU "Software\Classes\VLSIStudio.Project"
  DeleteRegKey HKCU "${KEY}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  System::Call 'shell32::SHChangeNotify(i 0x08000000,i 0,p 0,p 0)'
SectionEnd
