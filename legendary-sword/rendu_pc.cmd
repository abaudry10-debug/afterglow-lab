@echo off
rem Calcule des niveaux entiers sur le PC Windows ; reprend ou il s'est arrete.   rendu_pc.cmd BLENDER SORTIE "12 11 10 9" 24
if not exist "%~2" mkdir "%~2"
for %%L in (%~3) do (
  "%~1" --factory-startup -b -P "%~dp0render.py" -- %%L "%~2" 1080 %~4 2>&1 | findstr /B /R /C:"IMG" /C:"GPU" /C:"niveau" /C:"rien" /C:".*rror" >> "%~2\journal.txt"
  echo FAIT niveau %%L>> "%~2\journal.txt"
)
echo FINI %~3>> "%~2\journal.txt"
