# Glass Machine • Selene 01

[Play Glass Machine · 在线体验](https://loaff123.github.io/glass-machine/)

**English** · Run `python3 build.py`, then open dist/glass-machine/index.html directly. The preview ZIP also has index.html at its root. No server, account, network fetch, graphics accelerator or package install is needed. Use a current browser with Canvas, Blob workers and JavaScript enabled. For a subpath test, run the local server below, then open http://127.0.0.1:8080/glass-machine/ . Stop it with Ctrl+C.

**30 seconds.** Click a red shard, choose Instruction and Comparator, then touch a gate or the clock label. The threshold of 48 is below the measured impact speed of 49. Choose “What if I fired earlier?” to search all one-key changes on A and replay the nearest successful edit. Switch back with A Original. Click the moon to see a different store. Use Play, Space, arrow keys or the scrubber. Focus the canvas and use WASD then Enter to inspect a pixel. Fly starts a fresh flight, ↑ or hold Burn for thrust. Pause during live flight seals its partial log. Reset clears fork history. A later run on the same page can choose earlier B logs from the history menu. Search always refers to A. A single edit is evaluated by replay, independent of the dependency slice.

## Rebuild and verify
Use Linux x86-64 little-endian with Node 24.24.0 and Python 3.12.16 on PATH. No npm or pip packages for the core. Start at the repository root. Quick and full runs generate a standalone case in experiments/case. The recorded SHA-256 list pins its inputs and outputs. Run in this order.

```bash
python3 tools.py quick
python3 tools.py replay
sha256sum -c experiments/case.sha256
python3 tools.py full
python3 build.py
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

If interrupted during the million-instruction test, use `RESUME=1 python3 tools.py full`. It resumes from the last completed 10,000-retirement random program or starts over if absent. Source fingerprint and seed must match. A clean full run costs about 15 seconds here. If the game changes, build and regenerate evidence with full before replay. For the local UI tests use `bash tests/webcheck.sh` with the optional environment in deps/runtime.lock. This fixture uses preinstalled Qt libraries from the Slicer distribution and /usr/bin/python3, on a private loopback port, only for these local files. See tests/qt.sh for paths. It is specific to this Linux image. The browser is not required for the CPU, simulation, full differential test or case replay.

## Evidence and limits
- Read ARCHITECTURE.md for the ISA, language, dependencies and digital simulation boundary. See experiments/diff-full.json (counts and timing), verify-full.json (rollback, oracle, results), browser-flow-*.json (local DOM tests, input log, elapsed time) and locally generated screenshots. The primary game is live, with generated original scenery and no external media. The preview contains only two self-contained pages and NOTICE.txt. Read REPORT.md for the paired baseline and a regression found in review.
- The failure control starts thrust too late. The tested search covers the contact update and up to 119 prior samples. No claim about multiple changes. Landing is a vertical-only demonstration with a flat pad. Signed Q6 values are raw units of 1/64 pixel per tick, tick rate nominally 30 per second. No timing claim about other devices. Search and provenance use disposable workers, cancellable by reselecting, resetting or stopping search.
- Verification includes equal and overwritten values, unwritten and retained pixels, repeated program counters, independently observed store IDs, compiler diagnostics, illegal words, trapping loops and a deliberately wrong comparator input. Passing finite samples is not formal equivalence. Host socket and locale warnings in the Qt harness were separate from page errors. The download check verifies the Blob bytes and filename, not a system file chooser. Width emulation does not test a physical touchscreen or screen reader.
- All app code, test cases, glyphs and pixel designs are original. No library code, fonts, ROMs from other sources or third-party assets are redistributed. Host dependencies are not bundled. Node is MIT with its bundled notices, Python is under the PSF license, PyQt5 uses GPLv3 or commercial terms, Qt uses applicable LGPL/GPL/commercial terms, QtWebEngine includes Chromium components under their respective licenses. All rights reserved unless a separate license is granted.

## 中文
解压预览包，直接打开根目录 index.html。源码包先执行 python3 build.py，入口在 dist/glass-machine/index.html。支持离线使用和相对路径，右上角切换简中。先点红色碎片，再点写入指令和比较器，点指令编号切换时钟。点击“如果早一点点火呢？”会枚举并重放 A 轨道的单键修改，自动选离触地最近的成功样本。点 A 原始可还原，点月球能看到另一条真实写入。点击驾驶，按住方向键 ↑ 或推进按钮。空格播放，左右键逐帧，画面聚焦后 WASD 和回车检查像素。驾驶中暂停会保存当前片段，重置会清除分叉历史。

### 安装、运行与验证
使用上方锁定版本的 Linux、Python 和 Node，无需另装核心依赖。在仓库根目录运行。快速测试会生成独立案例，随后核对重放和校验清单。
```bash
python3 tools.py quick
python3 tools.py replay
sha256sum -c experiments/case.sha256
python3 tools.py full
python3 build.py
bash tests/webcheck.sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```
最后两步分别是依赖当前镜像的可选浏览器验证和本机子路径预览，访问 http://127.0.0.1:8080/glass-machine/ 。中断后用 `RESUME=1 python3 tools.py full` 恢复分片。产出 dist/GlassMachine-Preview.zip。复核脚本比较案例源码重新编出的 ROM、双向映射、原始和分叉输入、所选像素、相关指令和两次时钟信号。实测数据见 experiments 下的 JSON。阈值 48，默认触地速度 49，提前一帧推进后为 31，单位均为每帧 1/64 像素。对照案例只验证单次翻转。此版只模拟竖直降落和数字逻辑。无障碍检查覆盖控件命名与基本键盘操作，手机测试使用窄视口，未实测手机硬件、读屏软件或系统保存对话框。源码与素材为本项目原创，保留权利。
