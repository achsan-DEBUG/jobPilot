@echo off
chcp 65001 >nul
title Installation JobPilot - Mode Autonome

:: Vérification Tampermonkey
echo [1/3] Vérification de Tampermonkey...
powershell -Command "Get-GPO | Select-Object" 2>nul || (
    echo Tampermonkey requis ! Installez-le depuis https://www.tampermonkey.net
    pause
    exit /b 1
)

:: Copie du script
echo.
echo [2/3] Installation du script JobPilot...
copy "extension\jobpilot.user.js" "%LOCALAPPDATA%\Google\Chrome\User Data\Default\user_scripts\*" 2>nul || (
    if exist "%LOCALAPPDATA%\Google\Chrome\User Data\" (
        for /d %%i in ("%LOCALAPPDATA%\Google\Chrome\User Data\"\Profile *") do (
            copy "extension\jobpilot.user.js" "%%i\user_scripts\jobpilot-user.js"
            echo Script installé dans : %%i\user_scripts\
        )
    ) else (
        echo Dossier Chrome non trouvé. Ouvrez Tampermonkey manuellement et importez le script depuis:
        echo   <projectFolder>\extension\jobpilot.user.js
    )
)

:: Affichage des fichiers disponibles
echo.
echo ========================================
echo  Fichiers de JobPilot disponibles :
echo ========================================
echo extension\jobpilot.user.js          -> Script principal
echo extension\offers-viewer.html        -> Visualiseur des offres
echo extension\import.html               -> Importer des offres
echo extension\offres\offres.json        -> Données de sauvegarde
echo ========================================

:: Documentation
echo.
echo [3/3] Ouvverture de la documentation...
start "" "INSTALL-AUTONOME.md"

echo.
echo ✅ Installation terminée !
echo.
echo Pour utiliser JobPilot :
echo   1. Ouvrez un navigateur (Chrome/Firefox/Edge)
echo   2. Allez sur un site de recrutement
echo   3. Le bouton "Enregistrer dans JobPilot" apparaît automatiquement
echo.
pause
