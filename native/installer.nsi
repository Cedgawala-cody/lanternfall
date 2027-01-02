; Installs Lanternfall for the current user, without administrator rights.
Unicode true
!include MUI2.nsh
Name "Lanternfall"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Lanternfall"
RequestExecutionLevel user
SetCompressor /SOLID lzma
VIProductVersion "${VERSION}.0"
VIAddVersionKey ProductName "Lanternfall"
VIAddVersionKey FileDescription "Lanternfall Setup"
VIAddVersionKey FileVersion "${VERSION}"
VIAddVersionKey LegalCopyright "Lanternfall"
!define MUI_ICON "window\icon.ico"
!define MUI_UNICON "window\icon.ico"
!define MUI_WELCOMEPAGE_TITLE "Install Lanternfall"
!define MUI_WELCOMEPAGE_TEXT "An idle RPG that climbs by itself.$\r$\n$\r$\nThis puts Lanternfall on your computer, with an icon on the desktop and in the Start menu. Your progress is kept online with your Google account, the same one as in the browser."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Lanternfall.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Play Lanternfall"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lanternfall"
Section
  nsExec::Exec 'taskkill /IM Lanternfall.exe'
  Sleep 2500
  nsExec::Exec 'taskkill /F /IM Lanternfall.exe'
  Sleep 500
  RMDir /r "$INSTDIR\engine"
  Delete "$INSTDIR\*.dll"
  Delete "$INSTDIR\*.config"
  SetOutPath "$INSTDIR"
  File /r "${DIR}\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\Lanternfall.lnk" "$INSTDIR\Lanternfall.exe"
  CreateShortcut "$SMPROGRAMS\Lanternfall.lnk" "$INSTDIR\Lanternfall.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "Lanternfall"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "Publisher" "Lanternfall"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Lanternfall.exe"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
SectionEnd
Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM Lanternfall.exe'
  Sleep 500
  Delete "$DESKTOP\Lanternfall.lnk"
  Delete "$SMPROGRAMS\Lanternfall.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${KEY}"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Lanternfall"
SectionEnd
