# 1. Use Windows Server Core as the base image
FROM mcr.microsoft.com/windows/servercore:ltsc2022

# 2. Use classic Windows PowerShell as the shell for early steps
SHELL ["powershell", "-NoProfile", "-Command", "$ErrorActionPreference = 'Stop';"]

# 3. Install PowerShell 7 (pwsh)
ARG PS_VERSION="7.3.3"
RUN Write-Host 'Installing PowerShell...' ; \
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 ; \
    Invoke-WebRequest -Uri "https://github.com/PowerShell/PowerShell/releases/download/v$env:PS_VERSION/PowerShell-$env:PS_VERSION-win-x64.msi" -OutFile 'pwsh.msi' ; \
    Start-Process msiexec.exe -Wait -ArgumentList '/i', 'pwsh.msi', '/quiet', '/norestart' ; \
    Remove-Item -Force 'pwsh.msi'

# 4. Switch to PowerShell 7 for subsequent RUN commands
SHELL ["C:\\Program Files\\PowerShell\\7\\pwsh.exe", "-NoLogo", "-NoProfile", "-Command", "$ErrorActionPreference = 'Stop';"]

# 5. Install Node.js (example: 20.x)
ARG NODE_VERSION="20.3.1"
RUN Write-Host 'Installing Node.js...' ; \
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 ; \
    Invoke-WebRequest -Uri "https://nodejs.org/dist/v$env:NODE_VERSION/node-v$env:NODE_VERSION-x64.msi" -OutFile 'node.msi' ; \
    Start-Process msiexec.exe -Wait -ArgumentList '/i', 'node.msi', '/quiet', '/norestart' ; \
    Remove-Item -Force 'node.msi'

# 6. Create the build directory
RUN New-Item -ItemType Directory -Force -Path 'C:\builds\rapidflight\software-maintenance-tool'

# 7. Set permissions on the build directory using icacls with the stop-parsing operator
RUN "C:\Windows\System32\icacls.exe" --% C:\builds\rapidflight\software-maintenance-tool /grant Everyone:(OI)(CI)F

# No ENTRYPOINT or CMD is specified here.
