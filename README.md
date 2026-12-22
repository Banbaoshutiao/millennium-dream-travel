# 梦维行 · 千禧年之梦

一款可在线游玩的像素风网页 RPG，支持电脑键盘与手机触屏。

## 在线游玩

**GitHub Pages**：<https://banbaoshutiao.github.io/millennium-dream-travel/>

**GitHub 仓库**：<https://github.com/Banbaoshutiao/millennium-dream-travel>

## 开始游戏

- 直接用浏览器打开 `index.html` 即可游玩。
- 也可以在项目根目录打开终端后运行：

  ```powershell
  python -m http.server 8765
  ```

  然后访问 `http://127.0.0.1:8765/`。

## 操作

- 电脑：`WASD` / 方向键移动，`Z` 调查与交谈，`X` 打开「塑梦」设置，`C` 按住疾行。
- 手机：左下虚拟摇杆移动，右侧 `Z` 调查、`X` 设置、`C` 疾行；对话时轻触对话框继续。
- 点击主菜单「塑梦」可调整音乐、音效、语音、动态效果和操作设备，设置与游戏进度会自动保存在当前浏览器。

## 目录

- `index.html`、`styles.css`、`game.js`：页面、样式与游戏逻辑。
- `assets/`：图片、音频、像素字体。
- `tools/`：美术资源生成脚本与参考图。
