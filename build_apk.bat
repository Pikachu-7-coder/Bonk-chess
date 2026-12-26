@echo off
setlocal enabledelayedexpansion

set "PROJECT_DIR=%~dp0"
if "%PROJECT_DIR:~-1%"=="\" set "PROJECT_DIR=%PROJECT_DIR:~0,-1%"
set "SDK=C:\Users\ABC\.gemini\antigravity\scratch\android-sdk"
set "BT=%SDK%\build-tools\35.0.0"
set "ANDROID_JAR=%SDK%\platforms\android-35\android.jar"
set "BUILD=%PROJECT_DIR%\build"
set "KEYSTORE=%PROJECT_DIR%\bonkchess-release.jks"
set "APK_OUT=%PROJECT_DIR%\BONK-Chess-2.5D-Offline.apk"

echo [1/6] Cleaning build directory...
if exist "%BUILD%" rmdir /s /q "%BUILD%"
mkdir "%BUILD%\gen"
mkdir "%BUILD%\obj"
mkdir "%BUILD%\compiled_res"
mkdir "%BUILD%\dex"

echo [2/6] Compiling Android resources with aapt2...
"%BT%\aapt2.exe" compile --dir "%PROJECT_DIR%\res" -o "%BUILD%\compiled_res\res.zip"
if errorlevel 1 exit /b 1

echo [3/6] Linking resources and assets with aapt2...
"%BT%\aapt2.exe" link ^
  -o "%BUILD%\unsigned.apk" ^
  -I "%ANDROID_JAR%" ^
  --manifest "%PROJECT_DIR%\AndroidManifest.xml" ^
  -A "%PROJECT_DIR%\assets" ^
  --java "%BUILD%\gen" ^
  --auto-add-overlay ^
  "%BUILD%\compiled_res\res.zip"
if errorlevel 1 exit /b 1

echo [4/6] Compiling Java sources with javac...
javac -encoding UTF-8 --release 17 ^
  -cp "%ANDROID_JAR%" ^
  -d "%BUILD%\obj" ^
  "%BUILD%\gen\com\bonkchess\comedy25d\R.java" ^
  "%PROJECT_DIR%\src\com\bonkchess\comedy25d\MainActivity.java"
if errorlevel 1 exit /b 1

echo [5/6] Converting bytecode to classes.dex with d8...
set "CLASSES="
for /r "%BUILD%\obj" %%f in (*.class) do set "CLASSES=!CLASSES! "%%f""
call "%BT%\d8.bat" --release --min-api 24 --lib "%ANDROID_JAR%" --output "%BUILD%\dex" !CLASSES!
if errorlevel 1 exit /b 1

echo Adding classes.dex into APK...
python -c "import zipfile; z=zipfile.ZipFile(r'%BUILD%\unsigned.apk','a',zipfile.ZIP_DEFLATED); z.write(r'%BUILD%\dex\classes.dex','classes.dex'); z.close()"
if errorlevel 1 exit /b 1

echo [6/6] Aligning and signing APK...
"%BT%\zipalign.exe" -f -p 4 "%BUILD%\unsigned.apk" "%BUILD%\aligned.apk"
if errorlevel 1 exit /b 1

if "%BONKCHESS_KEYSTORE_PASS%"=="" (
  echo ERROR: Set BONKCHESS_KEYSTORE_PASS to the keystore password before building.
  exit /b 1
)
set "KEYPASS=%BONKCHESS_KEYSTORE_PASS%"

if not exist "%KEYSTORE%" (
  keytool -genkeypair -v -keystore "%KEYSTORE%" -alias bonkchess -keyalg RSA -keysize 2048 -validity 10000 -storepass "%KEYPASS%" -keypass "%KEYPASS%" -dname "CN=BONK Chess, OU=Games, O=BONK Studio, L=World, ST=Play, C=US"
  if errorlevel 1 exit /b 1
)

call "%BT%\apksigner.bat" sign ^
  --ks "%KEYSTORE%" ^
  --ks-key-alias bonkchess ^
  --ks-pass pass:%KEYPASS% ^
  --key-pass pass:%KEYPASS% ^
  --v1-signing-enabled true ^
  --v2-signing-enabled true ^
  --v3-signing-enabled true ^
  --out "%APK_OUT%" ^
  "%BUILD%\aligned.apk"
if errorlevel 1 exit /b 1

echo Verifying signed APK...
call "%BT%\apksigner.bat" verify --verbose "%APK_OUT%"
if errorlevel 1 exit /b 1

echo SUCCESS: %APK_OUT%
