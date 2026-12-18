Unicode true
!include "MUI2.nsh"
!include "LogicLib.nsh"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Morichill.VLSIStudio"
Name "VLSI Studio ${VER} (${ARCH})"
OutFile "${OUT}"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\VLSI Studio"
InstallDirRegKey HKCU "${KEY}" "InstallLocation"
SetCompressor /SOLID lzma
SetCompressorDictSize 32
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
Function .onInit
  !insertmacro MUI_LANGDLL_DISPLAY
FunctionEnd
Function un.onInit
  !insertmacro MUI_UNGETLANGUAGE
FunctionEnd
Section "VLSI Studio" main
  SectionIn RO
  ReadRegStr $0 HKCU "${KEY}" "InstallLocation"
  ${If} $0 != ""
  ${AndIf} $0 != "$INSTDIR"
    Goto blocked
  ${EndIf}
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
  SetOutPath "$INSTDIR"
  File /r "${STAGE}\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\VLSI Studio.lnk" "$INSTDIR\VLSIStudio.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "VLSI Studio (${ARCH})"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VER}"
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
  Delete "$DESKTOP\VLSI Studio.lnk"
  Delete "$SMPROGRAMS\VLSI Studio.lnk"
  DeleteRegValue HKCU "Software\Classes\.vlsi\OpenWithProgids" "VLSIStudio.Project"
  DeleteRegKey HKCU "Software\Classes\VLSIStudio.Project"
  DeleteRegKey HKCU "${KEY}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  System::Call 'shell32::SHChangeNotify(i 0x08000000,i 0,p 0,p 0)'
SectionEnd
