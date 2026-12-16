Unicode True
Target amd64-unicode
RequestExecutionLevel user
SetCompressor /SOLID lzma
Name "Mind Lite"
OutFile "${OUTFILE}"
InstallDir "$LOCALAPPDATA\Programs\Mind Lite"
Icon "icon.ico"
UninstallIcon "icon.ico"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Mind Lite"
VIAddVersionKey "FileDescription" "Mind Lite Setup"
VIAddVersionKey "LegalCopyright" "Mind Lite"
VIAddVersionKey "FileVersion" "${VERSION}"

!include MUI2.nsh
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Mind Lite.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"
!insertmacro MUI_LANGUAGE "English"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\MindLite"

Section
  SetOutPath "$INSTDIR"
  File /r "${APPDIR}\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Mind Lite.lnk" "$INSTDIR\Mind Lite.exe"
  CreateShortcut "$DESKTOP\Mind Lite.lnk" "$INSTDIR\Mind Lite.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "Mind Lite"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Mind Lite.exe"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd

Section "Uninstall"
  Delete "$SMPROGRAMS\Mind Lite.lnk"
  Delete "$DESKTOP\Mind Lite.lnk"
  !include "${FILELIST}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${KEY}"
SectionEnd
