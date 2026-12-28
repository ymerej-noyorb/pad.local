# electron-builder includes this file automatically.
#
# Up to 2.8.0, installed copies ran in portable mode by mistake and kept the user's canvases
# and sessions in $INSTDIR\padlocal-data. Installing a new version runs the previous
# uninstaller, which deletes $INSTDIR: the data must be moved out before that.
# customCheckAppRunning is the only hook called once the app is closed and before the
# previous version is uninstalled.

# Only included by electron-builder when customCheckAppRunning is not defined.
!include "getProcessInfo.nsh"
Var pid

!macro customCheckAppRunning
  !insertmacro IS_POWERSHELL_AVAILABLE
  !insertmacro _CHECK_APP_RUNNING
  !ifndef BUILD_UNINSTALLER
    !insertmacro moveDataOutOfInstallFolder
  !endif
!macroend

!macro moveDataOutOfInstallFolder
  # The previous version may be in another folder than $INSTDIR, which /D= can override.
  StrCpy $R7 $PerUserInstallationFolder
  ${if} $R7 == ""
    StrCpy $R7 $INSTDIR
  ${endIf}

  !define INSTALLED_DATA "$R7\padlocal-data"
  !define USER_DATA "$APPDATA\${APP_PACKAGE_NAME}"

  # "Local State" is created by Chromium on first launch: without it, the folder was never used.
  ${if} ${FileExists} "${INSTALLED_DATA}\Local State"
    ClearErrors
    CreateDirectory "$APPDATA"

    # Keep any older data already there under another name. RMDir only removes an empty folder.
    RMDir "${USER_DATA}"
    ${if} ${FileExists} "${USER_DATA}\*.*"
      StrCpy $R8 1
      ${while} ${FileExists} "${USER_DATA}-backup-$R8\*.*"
        IntOp $R8 $R8 + 1
      ${endWhile}
      ClearErrors
      Rename "${USER_DATA}" "${USER_DATA}-backup-$R8"
    ${endIf}

    ${ifNot} ${Errors}
      Rename "${INSTALLED_DATA}" "${USER_DATA}"
      ${if} ${Errors}
        # Rename cannot move a folder to another drive.
        ClearErrors
        CreateDirectory "${USER_DATA}"
        CopyFiles /SILENT "${INSTALLED_DATA}\*.*" "${USER_DATA}"
      ${endIf}
    ${endIf}

    ${if} ${Errors}
      MessageBox MB_OK|MB_ICONSTOP "Your pad.local data could not be moved to ${USER_DATA}. Nothing was installed or removed. Close pad.local and try again." /SD IDOK
      SetErrorLevel 2
      Quit
    ${endIf}
  ${endIf}
!macroend

# afterPack.js adds the portable markers for the zip, but the installer packs the same folder.
!macro customInstall
  Delete "$INSTDIR\.portable"
  RMDir "$INSTDIR\padlocal-data"
!macroend
