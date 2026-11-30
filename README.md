<div align="center">

<img src="docs/images/logo.png" width="120" height="120" alt="Bluetooth Music Canvas Logo" style="border-radius: 26px;" />

# Bluetooth Music Canvas (蓝牙音乐看板)

> **极简、高颜值的 Android 蓝牙音频大屏看板 & 桌面黑胶悬浮球**  
> 手机蓝牙连上大屏设备放歌，电视 / 车机 / 智慧屏秒变现代拟物黑胶唱机与双语流光歌词幕布。

[![Release](https://img.shields.io/badge/Release-v1.3.0-3b82f6.svg)](https://github.com/Arrow36/Bluetooth-Music-Canvas/releases/latest)
[![Platform](https://img.shields.io/badge/Platform-Android%205.0%2B%20(API%2021%2B)-22c55e.svg)](https://developer.android.com)
[![APK Size](https://img.shields.io/badge/APK%20Size-~512%20KiB-06b6d4.svg)](https://github.com/Arrow36/Bluetooth-Music-Canvas/releases/latest/download/BluetoothMusicCanvas.apk)
[![License](https://img.shields.io/badge/License-MIT-f59e0b.svg)](LICENSE)

[🌐 在线宣传页](https://arrow36.github.io/Bluetooth-Music-Canvas/) · [⬇️ 下载最新版 APK](https://github.com/Arrow36/Bluetooth-Music-Canvas/releases/latest/download/BluetoothMusicCanvas.apk) · [📦 Releases](https://github.com/Arrow36/Bluetooth-Music-Canvas/releases) · [📝 更新记录](CHANGELOG.md)

</div>

---

## 🌟 v1.3.0 更新亮点

- **新版频谱律动**采用 `apple-like-waves` 的 Web 音频分析与 Canvas 弹簧渲染，适配 Android 设备的 1024 或 2048 点采样窗口。横屏的胶囊柱置于竖线右侧区域中央。
- **随封面变化的律动颜色**将模糊的封面纹理映入胶囊柱。无封面时，每首歌生成一组渐变色。
- **沉浸播放排版**将黑胶、歌名和歌手放在左栏中间偏上。进度条、播放按钮和专辑名随四角控件一起淡入淡出，浮层在歌手行与底部控件之间自动居中。
- **支持从正式版覆盖升级**。完整版记录见 [CHANGELOG.md](CHANGELOG.md)。

---

## ✨ 核心特性

### 1. 💿 拟物毛玻璃黑胶唱机与零着色器预烘焙背景
- **真实物理循迹**：3D 白透磨砂唱针随播放进度从外圈向内圈游走，暂停自动复位并内置 `1.5s` 防抖锁；专辑封面与旋转黑胶采用分层合成架构（`isolation: isolate`），转动丝滑。
- **全局毛玻璃 + `<canvas>` 离屏预烘焙**：全局默认开启 `backdrop-filter` 磨砂玻璃（隐藏态与沉浸模式自动卸载）；切歌时一次性完成 `16×16 ➔ 64×64` 流体背景模糊预烘焙（`< 0.5ms`），播放期背景模糊 GPU 负载降为 0。

### 2. 🎤 四源双语同步歌词 & 智能分句排版
- **多源一键切换 & 双语翻译开关**：支持「自动推荐」、「网易云音乐」、「QQ音乐」、「酷狗音乐」、「LRCLIB 全球库」、「蓝牙实时歌词」与「律动氛围」，切歌保持用户偏好；菜单内可一键开关 **「双语翻译」**。
- **长句均分与中文译文协同**：平衡计算各行视觉宽度避开单词截断与孤立标点，支持中文多子句按权重拆分高亮、单句译文整块居中对照以及超长译文自动换行。
- **车载蓝牙歌词流 + 双层时间窗口校准**：原生解析网易云 / QQ 音乐蓝牙滚动歌词而不触发假切歌；$\pm 15\text{s}$ 优先窗口防副歌跨段跳转，过滤片头演职员行并内置 `2.5s` 防倒跳锁。

### 3. 📊 胶囊频谱与智能视频分流

- **9 频段实时律动**读取 Android `Visualizer` 的音频波形，在 WebView 中执行 Hann 加窗、FFT 与频段分析，通过 Canvas 绘制弹簧胶囊柱。
- **按需采样**在频谱可见时采样并推送有效波形。自动模式识别视频音轨和无同步歌词的纯音乐，切到律动氛围。

### 4. 🎧 真硬件蓝牙 A2DP 编码透视
- 底层探测设备真实蓝牙音频编码（`SBC` / `AAC` / `aptX` / `aptX HD` / `LDAC`）、采样率（`44.1kHz` / `48.0kHz`）、位深与声道状态；`MediaMonitorService` 对无 `DUMP` 权限设备实施一次探测门控与超时保护，杜绝重复拉起 `dumpsys` 子进程。

### 5. 🎮 电视遥控器与触控双栖交互 & 桌面悬浮球
- 完整支持红外 / 蓝牙遥控器方向键、确认键、菜单键与返回键导航，并可拖拽预览歌词及 14px~52px 逐像素微调字号。
- 退回后台常驻可拖拽迷你旋转黑胶悬浮球（位置记忆 + 封面 Bitmap 懒加载），同时调用 `WebView.onPause()` 将后台渲染 CPU 降至 `0%`。

### 6. 📺 跨设备广谱硬件适配
- 自动适配紧凑型带屏音箱（`800×480` / `1024×600`）、`720p/1080p/4K` 智慧屏电视、车机横屏以及竖屏副屏（`max-aspect-ratio: 6/5`），兼容主流厂商定制蓝牙协议栈。

---

## 📸 实机预览

<div align="center">
  <img src="docs/images/screen_player_v1.3.0.png" width="90%" alt="左侧黑胶唱机与唤起的播放控件，右侧双语滚动歌词" style="border-radius: 12px;" />
</div>

---

## 📦 安装与快速开始

从 [GitHub Releases](https://github.com/Arrow36/Bluetooth-Music-Canvas/releases/latest) 下载最新版 **`BluetoothMusicCanvas.apk`**（仓库根目录亦同步保留 [`BluetoothMusicCanvas.apk`](BluetoothMusicCanvas.apk)）。

已安装 GitHub 正式版的设备可直接覆盖安装，现有应用数据和设置会保留。

### 方式一：常规安装（推荐）
1. 通过 U 盘、本地文件管理器或 `adb install -r BluetoothMusicCanvas.apk` 安装到 Android 5.0+ 大屏/电视设备。
2. 启动后按顶部引导卡片授予 **「通知使用权」**（用于接收蓝牙 `MediaSession` 歌名与进度）；如需频谱律动或桌面悬浮球，在界面提示时授权录音与悬浮窗权限即可。
3. 手机蓝牙连接设备并开始播放音乐，大屏看板即刻同步黑胶与双语歌词。

### 方式二：ADB 一键安装与完整授权
```bash
# 安装最新构建 APK
adb install -r BluetoothMusicCanvas.apk

# 1. 媒体会话监听权限（必需）
adb shell cmd notification allow_listener com.bluetoothmusiccanvas/com.bluetoothmusiccanvas.MediaMonitorService

# 2. 音频频谱采样权限（律动音浪需要）
adb shell pm grant com.bluetoothmusiccanvas android.permission.RECORD_AUDIO

# 3. 悬浮窗权限（桌面迷你黑胶球需要）
adb shell appops set com.bluetoothmusiccanvas SYSTEM_ALERT_WINDOW allow

# 4. 电池优化白名单（防止息屏/后台被系统回收）
adb shell cmd deviceidle whitelist +com.bluetoothmusiccanvas
adb shell appops set com.bluetoothmusiccanvas RUN_IN_BACKGROUND allow
```

<details>
<summary>可选高级授权：ADB 授予 <code>DUMP</code> 权限（底层编码探测增强 & 实验性蓝牙音量回跳修正）</summary>

在需要读取系统 `bluetooth_manager` / `audio` 服务详情，或启用**实验性蓝牙音量回跳修正**的设备上，可通过 ADB 额外授予：

```bash
adb shell pm grant com.bluetoothmusiccanvas android.permission.DUMP
```

授予后需重启应用生效（`build.py --install` 会自动尝试授予）。未授权时应用会自动跳过相关 `dumpsys` 调用，不影响常规音乐展示与播放控制。蓝牙音量回跳修正依赖厂商 AudioService 日志格式，目前主要在小米/创维部分 Android 9 电视实机验证。

</details>

---

## 🎮 遥控器与触控操作速查

| 状态 | 遥控器按键 | 触控 / 鼠标操作 | 功能说明 |
| :--- | :--- | :--- | :--- |
| **常规播放** | `确定 / OK` | 点击画面中央 / 播控按钮 | 沉浸态先唤醒四周控件；亮屏态控制播放/暂停 |
| **常规播放** | `上 / 下方向键` | 歌词区域上下拖拽 | 浏览上下文歌词，停止操作 3 秒后平滑回滚 |
| **常规播放** | `左 / 右方向键` | 点击上一曲 / 下一曲按钮 | 切换上一首 / 下一首曲目 |
| **任意状态** | `菜单键 (Menu)` / 键盘 `M` | 点击右下角来源状态胶囊 | 展开 / 收起「歌词源切换 + 双语翻译 + 字号调节」菜单 |
| **菜单展开** | `上 / 下` + `确定` | 直接点击菜单条目 | 切换 6 大词源 / 律动模式或开关「双语翻译」 |
| **菜单展开** | `左 / 右方向键` | 点击字体大小 `-` / `+` 按钮 | 按 1px 步进微调歌词字号（`14px ~ 52px`） |
| **退出/重启** | `返回键 (Back)` | 点击 / 长按右上角 `×` 按钮 | 优先关闭二级菜单；短按退至桌面悬浮球，长按 `×` 3 秒重启应用 |

---

## 🛠️ 自主构建、测试与部署

内置纯 Python 跨平台构建器 [`build.py`](build.py) 与自动化测试套件 [`tests/run_all.py`](tests/run_all.py)，无需 Android Studio，仅需 JDK（8 / 11 / 17）与轻量 CLI 工具（`aapt2`、`android.jar`、`d8/r8`）：

```bash
# 1. 仅重新打包模块化前端 -> assets/index.html
python build.py --bundle-only

# 2. 编译、签名与 4 字节对齐输出 BluetoothMusicCanvas.apk（约 3~5 秒）
python build.py

# 3. 运行全量 JS (JSDOM) + Java 回归测试，全部通过后构建 APK
python build.py --test

# 4. 测试通过后构建、通过 ADB 覆盖安装到实机、授权并拉起主界面
python build.py --test --install 192.168.5.18:5555 --launch

# 5. 单独执行前后端自动化测试
python tests/run_all.py
```

---

## 🏗️ 项目架构与数据来源

```text
Bluetooth-Music-Canvas/
├── frontend/                   # 模块化前端源码（template.html / styles/*.css / js/*.js）
├── assets/index.html           # 由 build.py 自动打包生成的运行时 WebView 页面
├── src/com/bluetoothmusiccanvas/
│   ├── MediaMonitorService.java    # 蓝牙 MediaSession 监听、硬件音频探测与桌面悬浮窗
│   ├── MediaStateStore.java        # PlaybackGeneration 代次与切歌竞态隔离状态机
│   ├── MetadataNormalizer.java     # 歌名/歌手规范化、括弧斜杠保护与车载歌词流剥离
│   ├── MediaClassifier.java        # 视频与正规音乐单一权威分类器
│   ├── MetadataFetcher.java        # 四源双语歌词 + iTunes 封面 + 120s 熔断 + 50 首 LRU/负缓存
│   ├── AudioVisualizerHelper.java  # Visualizer 波形采样与按需跨桥推送
│   ├── CoverAccent.java            # 提取封面配色并缩小纹理图
│   ├── BluetoothVolumeSync.java    # 实验性蓝牙音量回跳检测与恢复
│   ├── WebAppInterface.java        # JS <-> Java 跨桥接口
│   └── MainActivity.java           # 全屏硬件加速 WebView 与遥控器按键分发
├── tests/                      # Node.js (Phase 1 & 2) + Java 状态/分类/缓存/KRC 测试套件
├── docs/                       # GitHub Pages 宣传网站源码（docs/index.html & docs/images/）
└── build.py                    # 模块化前端打包 + aapt2 + javac + D8 + 签名 + zipalign 流水线
```

<details>
<summary>歌词与封面接口合规说明</summary>

- **公开标准接口**：`LRCLIB`（同步/纯文本歌词检索）、`Apple iTunes Search API`（仅专辑封面兜底，Apple 未提供免鉴权的官方歌词正文接口）以及 Android 系统 `MediaSession / AVRCP`（蓝牙实时歌词与播放状态）。
- **公开网页/客户端接口**：`网易云音乐`、`QQ音乐`（`musicu.fcg` / `fcg_query_lyric_new.fcg`）、`酷狗音乐`（`mobilecdn` / `krcs.kugou.com`）用于个人开源展示与歌词对齐学习研究；代码中内置单曲查询次数上限、负缓存与 120s 限流冷却机制，遇风控自动优雅降级。

</details>

---

## 📜 项目背景与开源协议

- 项目早期探索源于 [tianyi-c10h-skyworth-SK-L1001-mod](https://github.com/Arrow36/tianyi-c10h-skyworth-SK-L1001-mod)，现已演进为独立的通用 Android 大屏蓝牙音乐看板开源项目。
- 本项目基于 [MIT License](LICENSE) 开源，欢迎提交 Issue 与 Pull Request。

## 用到的开源项目

- Web 频谱分析与 Canvas 胶囊渲染移植自 `@alwave/core` 和 `@alwave/canvas`，原 MIT 许可随源码和 APK 保留。[apple-like-waves](https://github.com/kmgcc/apple-like-waves)
- 同步与纯文本歌词通过其公开 API 检索。[LRCLIB](https://github.com/tranxuanthang/lrclib)
- 前端回归测试使用其 DOM 实现。[jsdom](https://github.com/jsdom/jsdom)
- 引入的频谱代码使用 TypeScript 转译，并用 esbuild 打包。[TypeScript](https://github.com/microsoft/TypeScript) · [esbuild](https://github.com/evanw/esbuild)
