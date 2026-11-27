@echo off
chcp 65001 >nul
echo 正在打包桌面客户端（单文件 exe）...
pyinstaller --onefile --windowed --name CeCanteen --icon app.ico desktop.py
echo.
echo 若打包成功，产物在 dist\CeCanteen.exe
echo 若提示缺少 webview 相关模块，请改用：
echo   pyinstaller --onefile --windowed --name CeCanteen --icon app.ico --collect-all webview desktop.py
pause
