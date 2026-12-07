@echo off
setlocal
set "godot_bin="
for %%G in (godot.exe godot4.exe) do if not defined godot_bin (
  for /f "delims=" %%P in ('where %%G 2^>nul') do if not defined godot_bin set "godot_bin=%%P"
)
if not defined godot_bin (
  for /d %%D in ("%LOCALAPPDATA%\Microsoft\WinGet\Packages\GodotEngine.GodotEngine_*") do (
    for %%G in ("%%~fD\Godot_v4.7*-stable_win64.exe") do if exist "%%~fG" set "godot_bin=%%~fG"
  )
)
if not defined godot_bin (
  echo Open project.godot with Godot 4.7 and press F5.
  pause
  exit /b 1
)
"%godot_bin%" --headless --path "%~dp0." --import
if errorlevel 1 (
  pause
  exit /b 1
)
start "" "%godot_bin%" --path "%~dp0."
