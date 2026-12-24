@echo off
rem Calcule des plans entiers sur le PC Windows ; reprend ou il s'est arrete.   rendu_pc.cmd BLENDER SORTIE ECHANTILLONS "0-16 16-18.5" [--ids]
rem Le dernier plan (20.5-24) raccorde a la premiere image : le calculer sur la meme machine que le premier.
if not exist "%~2" mkdir "%~2"
for %%P in (%~4) do (
  for /f "tokens=1,2 delims=-" %%A in ("%%P") do (
    "%~1" --factory-startup -b -P "%~dp0shots5.py" -- "%~2" %%A %%B 100 %~3 1 0 %~5 2>&1 | findstr /B /R /C:">>" /C:"GPU" /C:".*rror" >> "%~2\journal.txt"
    echo FAIT plan %%P>> "%~2\journal.txt"
  )
)
echo FINI %~4>> "%~2\journal.txt"
