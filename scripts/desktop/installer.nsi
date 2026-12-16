Unicode True
Target amd64-unicode
RequestExecutionLevel user
SetCompressor /SOLID lzma
Name "Mind Lite"
OutFile "${OUTFILE}"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\MindLite"
InstallDir "$LOCALAPPDATA\Programs\Mind Lite"
InstallDirRegKey HKCU "${KEY}" "InstallLocation"
Icon "icon.ico"
UninstallIcon "icon.ico"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Mind Lite"
VIAddVersionKey "FileDescription" "Mind Lite Setup"
VIAddVersionKey "LegalCopyright" "Mind Lite"
VIAddVersionKey "FileVersion" "${VERSION}"

!include MUI2.nsh
!include LogicLib.nsh
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_WELCOME
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE CheckDirectory
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Mind Lite.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"
!insertmacro MUI_LANGUAGE "English"

LangString Occupied ${LANG_SIMPCHINESE} "该文件夹已有其他文件，请选择空文件夹或原来的 Mind Lite 安装目录。"
LangString Occupied ${LANG_ENGLISH} "Choose an empty folder or your existing Mind Lite installation folder."

; Electron ships shared names such as resources and Uninstall.exe. Avoid
; overwriting another program if the user types an existing folder.
Function CheckDirectory
  ${If} ${FileExists} "$INSTDIR\Mind Lite.exe"
  ${AndIf} ${FileExists} "$INSTDIR\resources\app.asar"
    Return
  ${EndIf}
  FindFirst $0 $1 "$INSTDIR\*"
  ${DoWhile} $1 != ""
    ${If} $1 != "."
    ${AndIf} $1 != ".."
      FindClose $0
      MessageBox MB_ICONEXCLAMATION|MB_OK "$(Occupied)"
      Abort
    ${EndIf}
    FindNext $0 $1
  ${Loop}
  FindClose $0
FunctionEnd

Section
  SetOutPath "$INSTDIR"
  File /r "${APPDIR}\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Mind Lite.lnk" "$INSTDIR\Mind Lite.exe"
  CreateShortcut "$DESKTOP\Mind Lite.lnk" "$INSTDIR\Mind Lite.exe"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "DisplayName" "Mind Lite"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Mind Lite.exe"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd

Section "Uninstall"
  ; A newer installation may have taken ownership of the shortcuts.
  ReadRegStr $0 HKCU "${KEY}" "InstallLocation"
  ${If} $0 == $INSTDIR
    Delete "$SMPROGRAMS\Mind Lite.lnk"
    Delete "$DESKTOP\Mind Lite.lnk"
    DeleteRegKey HKCU "${KEY}"
  ${EndIf}
  !include "${FILELIST}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
