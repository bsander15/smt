@echo off
setlocal

REM ============================
REM 1. Define Variables
REM ============================
set "logfile=%TEMP%\install_log.txt"
set "gitInstallerUrl=https://github.com/git-for-windows/git/releases/download/v2.40.0.windows.1/Git-2.40.0-64-bit.exe"
set "gitInstallerPath=%TEMP%\Git-2.40.0-64-bit.exe"
set "scriptDir=%~dp0"
set "gitInstallDir=C:\Program Files\Git\cmd"

REM For ST-Link driver
set "driverZip=%scriptDir%stlink-driver.zip"
set "driverTemp=%TEMP%\stlink-driver"
set "stlinkDriverBatch=stlink_winusb_install_quiet.bat"
set "stlinkDriverInstaller=%driverTemp%\%stlinkDriverBatch%"

echo Starting installation script...
echo Script directory: %scriptDir%
echo Git installer URL: %gitInstallerUrl%
echo Git installer path: %gitInstallerPath%

REM ============================
REM 2. Check/Install Git
REM ============================
if not exist "%gitInstallDir%\git.exe" (
    echo Git is not installed. Downloading Git installer...
    
    if exist "%SystemRoot%\System32\curl.exe" (
        echo Using curl to download Git installer...
        curl -L -o "%gitInstallerPath%" "%gitInstallerUrl%"
    ) else (
        echo Using PowerShell to download Git installer...
        powershell -Command "Invoke-WebRequest -Uri '%gitInstallerUrl%' -OutFile '%gitInstallerPath%'"
    )

    if exist "%gitInstallerPath%" (
        echo Git installer downloaded successfully. Installing Git...
        start /wait "" "%gitInstallerPath%" /VERYSILENT /NORESTART
        del "%gitInstallerPath%"
        
        if exist "%gitInstallDir%\git.exe" (
            echo Git installed successfully at %gitInstallDir%.
        ) else (
            echo Git installation failed or git.exe not found in the expected location.
            exit /b 1
        )
    ) else (
        echo Failed to download Git installer.
        exit /b 1
    )
) else (
    echo Git is already installed at %gitInstallDir%.
)

REM ============================
REM 3. Unzip & Install ST-Link Driver (Batch File)
REM ============================
if exist "%driverZip%" (
    echo Unzipping ST-Link driver package: %driverZip%
    
    REM Create a temp folder if it doesn't exist
    if not exist "%driverTemp%" mkdir "%driverTemp%"

    powershell -Command "Expand-Archive -Force '%driverZip%' '%driverTemp%'"
    
    echo Listing the unzipped folder contents in %driverTemp%:
    dir /s "%driverTemp%"
    echo.
    
    if exist "%stlinkDriverInstaller%" (
        echo Running ST-Link driver batch file: %stlinkDriverInstaller%...
        
        REM Call the batch file so it runs in this same window
        call "%stlinkDriverInstaller%"
        
        if %ERRORLEVEL% equ 0 (
            echo ST-Link driver installation batch completed successfully.
        ) else (
            echo ST-Link driver batch failed with error code %ERRORLEVEL%.
        )
    ) else (
        echo ERROR: Could not find "%stlinkDriverBatch%" in the unzipped folder.
    )

    echo Cleaning up ST-Link temp folder...
    rmdir /s /q "%driverTemp%"
) else (
    echo ST-Link driver ZIP not found: %driverZip%
)

pause

REM ============================
REM 4. Install Your Application
REM ============================
set "appInstallerPath="
for %%f in ("%scriptDir%rapid-smt-*.exe") do (
    set "appInstallerPath=%%f"
    echo Found application installer: %%f
)

if not defined appInstallerPath (
    echo Application installer not found in the script directory.
    exit /b 1
)

echo Installing your application from %appInstallerPath%...
start /wait "" "%appInstallerPath%" /silent

if %ERRORLEVEL% equ 0 (
    echo Your application installed successfully.
) else (
    echo Application installation failed with error code %ERRORLEVEL%.
)

echo Script completed.

endlocal
exit /b 0
