# -*- coding: utf-8 -*-
"""
食遇食堂测评系统 —— 桌面客户端（Windows）

用系统原生窗口（pywebview / Edge WebView2）打开云端应用地址。
首次启动会弹窗让你填写云端地址，并保存到同目录 app_config.json，之后无需再填。

地址优先级：
  1. 环境变量 APP_URL
  2. 同目录 app_config.json 里的 {"url": "..."}
  3. 首次启动弹窗填写（自动保存）

打包：pyinstaller --onefile --windowed --name CeCanteen --icon app.ico --collect-all webview desktop.py
"""
import json
import os
import sys
import tkinter as tk
from tkinter import simpledialog
import webview

WINDOW_TITLE = '食遇食堂测评系统'
CONFIG_FILENAME = 'app_config.json'


def _base_dir():
    # 打包成 exe 后取 exe 所在目录；开发时取脚本所在目录
    if getattr(sys, 'frozen', False):
        return os.path.dirname(sys.executable)
    return os.path.dirname(os.path.abspath(__file__))


def _config_path():
    return os.path.join(_base_dir(), CONFIG_FILENAME)


def _load_config():
    try:
        with open(_config_path(), 'r', encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return {}


def _save_config(cfg):
    try:
        with open(_config_path(), 'w', encoding='utf-8') as f:
            json.dump(cfg, f, ensure_ascii=False, indent=2)
    except Exception:
        pass


def _normalize_url(url):
    url = (url or '').strip()
    if url and not url.startswith(('http://', 'https://')):
        url = 'https://' + url
    return url


def _ask_url():
    root = tk.Tk()
    root.withdraw()
    root.attributes('-topmost', True)
    url = ''
    while True:
        val = simpledialog.askstring(
            WINDOW_TITLE,
            '请输入云端应用地址（首次使用）：\n例如 https://ce-canteen.onrender.com',
            parent=root,
        )
        if val is None:  # 点取消
            break
        url = _normalize_url(val)
        if url:
            break
    root.destroy()
    return url


def app_url():
    # 1) 环境变量
    url = _normalize_url(os.environ.get('APP_URL'))
    if url:
        return url
    # 2) 已保存的配置
    cfg = _load_config()
    if cfg.get('url'):
        return _normalize_url(cfg['url'])
    # 3) 首次启动：弹窗填写并保存
    url = _ask_url()
    if url:
        cfg['url'] = url
        _save_config(cfg)
    return url


def main():
    url = app_url()
    if not url:
        return  # 用户取消填写
    webview.create_window(
        WINDOW_TITLE, url,
        width=1200, height=800, min_size=(800, 600),
    )
    webview.start()


if __name__ == '__main__':
    main()
