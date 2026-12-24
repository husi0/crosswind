; Crosswind for Windows: one-click installer, per user (no admin prompt).
Unicode true
SetCompressor /SOLID lzma
!define NAME "Crosswind"
!define VERSION "1.11.0"
!define REGKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Crosswind"
Name "${NAME}"
OutFile "dist\Crosswind-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Crosswind"
RequestExecutionLevel user
Icon "build\icon.ico"
UninstallIcon "build\icon.ico"
BrandingText "Crosswind ${VERSION}"
VIProductVersion "1.11.0.0"
VIAddVersionKey "ProductName" "Crosswind"
VIAddVersionKey "FileDescription" "Crosswind installer"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "CompanyName" "Crosswind"
VIAddVersionKey "LegalCopyright" "Crosswind"
ShowInstDetails nevershow
AutoCloseWindow true

!include "MUI2.nsh"
!define MUI_ICON "build\icon.ico"
!define MUI_UNICON "build\icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Crosswind.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open Crosswind now"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Section "Install"
  ; close a running copy first so its files can be replaced
  nsExec::Exec 'taskkill /F /IM Crosswind.exe'
  SetOutPath "$INSTDIR"
  File /r "dist\win-unpacked\*.*"
  WriteUninstaller "$INSTDIR\Uninstall Crosswind.exe"
  CreateShortcut "$SMPROGRAMS\Crosswind.lnk" "$INSTDIR\Crosswind.exe" "" "$INSTDIR\Crosswind.exe" 0
  CreateShortcut "$DESKTOP\Crosswind.lnk" "$INSTDIR\Crosswind.exe" "" "$INSTDIR\Crosswind.exe" 0
  WriteRegStr HKCU "${REGKEY}" "DisplayName" "Crosswind"
  WriteRegStr HKCU "${REGKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${REGKEY}" "Publisher" "Crosswind"
  WriteRegStr HKCU "${REGKEY}" "DisplayIcon" "$INSTDIR\Crosswind.exe"
  WriteRegStr HKCU "${REGKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${REGKEY}" "UninstallString" '"$INSTDIR\Uninstall Crosswind.exe"'
  WriteRegDWORD HKCU "${REGKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${REGKEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM Crosswind.exe'
  Delete "$SMPROGRAMS\Crosswind.lnk"
  Delete "$DESKTOP\Crosswind.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${REGKEY}"
SectionEnd
