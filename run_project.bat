@echo off
echo ==========================================
echo    RBike Official Project Starter
echo ==========================================
echo.

:: Check for node_modules
IF NOT EXIST "node_modules\" (
    echo [INFO] node_modules not found. Installing dependencies...
    call npm install
)

:: Start Backend in a new window
echo Starting Backend Server (nodemon)...
start cmd /k "npm run dev"

echo.
echo ==========================================
echo Backend is starting up in a separate window.
echo The application will be available at http://localhost:5000
echo ==========================================
echo.

:: Wait a moment for server to initialize
timeout /t 3 /nobreak > nul

:: Open the browser
echo [INFO] Opening browser...
start http://localhost:5000

pause
