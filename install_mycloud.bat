@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================================
echo   MyCloud Media Player - Windows 원클릭 설치 / 업데이트
echo ============================================================
echo.

set "PY_CMD="
where python >nul 2>&1 && set "PY_CMD=python"
if not defined PY_CMD (
    where py >nul 2>&1 && set "PY_CMD=py -3"
)

if not defined PY_CMD (
    echo [오류] Python 3가 설치되어 있지 않습니다.
    echo https://www.python.org/downloads/ 에서 Python 3를 설치한 뒤 다시 실행해 주세요.
    echo (설치 시 "Add Python to PATH" 옵션을 체크하세요.)
    echo.
    pause
    exit /b 1
)

%PY_CMD% -c "import paramiko" >nul 2>&1
if errorlevel 1 (
    echo [준비] SSH 접속 모듈(paramiko)을 자동 설치하는 중...
    %PY_CMD% -m pip install --user paramiko
    if errorlevel 1 (
        echo [오류] paramiko 설치에 실패했습니다. 네트워크 상태를 확인해 주세요.
        pause
        exit /b 1
    )
    echo.
)

%PY_CMD% "%~dp0install_mycloud.py" %*

echo.
pause
endlocal
