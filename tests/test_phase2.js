/**
 * Phase 2 Regression Test Suite:
 * Clock extrapolation, playback speed, LRC parser robustness,
 * double-layer window lyric sync, and spectrum baseline honesty.
 */

const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

let passedTests = 0;
let totalTests = 0;

function assert(condition, message) {
    totalTests++;
    if (!condition) {
        console.error(`  FAIL [${totalTests}]: ${message}`);
        throw new Error(message);
    }
    passedTests++;
    console.log(`  PASS [${totalTests}]: ${message}`);
}

async function runTests() {
    console.log("==================================================");
    console.log("Starting Phase 2 Regression Test Suite");
    console.log("==================================================");

    const htmlPath = path.resolve(__dirname, '../assets/index.html');
    const htmlContent = fs.readFileSync(htmlPath, 'utf8');

    const dom = new JSDOM(htmlContent, {
        runScripts: "dangerously",
        resources: "usable",
        url: "http://localhost/index.html",
        beforeParse(window) {
            window.requestAnimationFrame = (cb) => setTimeout(cb, 16);
            window.cancelAnimationFrame = (id) => clearTimeout(id);
        }
    });

    const window = dom.window;
    const document = window.document;

    await new Promise(resolve => setTimeout(resolve, 500));

    console.log("\n--- Group 1: Robust LRC Parser (Decimals, Missing Decimals & Offset) ---");
    {
        const parseLRC = window.parseLRC;

        // 1.1 Standard decimals [mm:ss.xx]
        const lrc1 = "[01:23.45]Standard Line";
        const r1 = parseLRC(lrc1);
        assert(r1.length === 1 && r1[0].time === 83450 && r1[0].text === "Standard Line", "Parses [01:23.45] as 83450ms");

        // 1.2 Missing decimals [mm:ss] (critical review requirement)
        const lrc2 = "[00:10]Missing Decimals Line\n[01:05]Second Missing Decimals Line";
        const r2 = parseLRC(lrc2);
        assert(r2.length === 2, "Parses timestamps without decimals [00:10]");
        assert(r2[0].time === 10000 && r2[0].text === "Missing Decimals Line", "[00:10] is exactly 10000ms");
        assert(r2[1].time === 65000 && r2[1].text === "Second Missing Decimals Line", "[01:05] is exactly 65000ms");

        // 1.3 Variable 1-digit and 3-digit decimals
        const lrc3 = "[00:05.1]One Digit Frac\n[00:05.123]Three Digit Frac";
        const r3 = parseLRC(lrc3);
        assert(r3.length === 2, "Parses 1-digit and 3-digit fractions");
        assert(r3[0].time === 5100, "[00:05.1] is 5100ms");
        assert(r3[1].time === 5123, "[00:05.123] is 5123ms");

        // 1.4 Offset tag [offset:+500] and [offset:-200]
        const lrc4 = "[ti:Test Title]\n[ar:Test Artist]\n[offset:+500]\n[00:10.00]Shifted Line";
        const r4 = parseLRC(lrc4);
        assert(r4.length === 1 && r4[0].time === 10500, "[offset:+500] shifts 10000ms to 10500ms");

        const lrc5 = "[offset:-200]\n[00:01.00]Negative Shift Line\n[00:00.10]Clamped Line";
        const r5 = parseLRC(lrc5);
        assert(r5[0].time === 0, "Negative offset clamped at 0 for early timestamps");
        assert(r5[1].time === 800, "[00:01.00] shifted by -200ms becomes 800ms");
    }

    console.log("\n--- Group 2: Playback Speed & Clock Extrapolation ---");
    {
        // Set track duration 200,000ms
        window.onMetadataChanged({
            title: "Speed Test Track",
            artist: "Speed Artist",
            album: "Speed Album",
            duration: 200000,
            generation: 1
        });

        // 2.1 speed = 1.0x
        window.onPlaybackStateChanged({ isPlaying: true, position: 10000, speed: 1.0 });
        assert(window.playbackSpeed === 1.0, "playbackSpeed is 1.0");

        // 2.2 speed = 1.5x
        window.onPlaybackStateChanged({ isPlaying: true, position: 10000, speed: 1.5 });
        assert(window.playbackSpeed === 1.5, "playbackSpeed updated to 1.5");

        // 2.3 speed = 2.0x
        window.onPlaybackStateChanged({ isPlaying: true, position: 10000, speed: 2.0 });
        assert(window.playbackSpeed === 2.0, "playbackSpeed updated to 2.0");

        // 2.4 Invalid speed (NaN, 0, -1, Infinity) falls back safely
        window.onPlaybackStateChanged({ isPlaying: true, position: 10000, speed: NaN });
        assert(window.playbackSpeed === 1.0, "NaN speed falls back to 1.0");

        window.onPlaybackStateChanged({ isPlaying: true, position: 10000, speed: -1.0 });
        assert(window.playbackSpeed === 1.0, "Negative speed falls back to 1.0");

        // 2.5 Paused state
        window.onPlaybackStateChanged({ isPlaying: false, position: 15000, speed: 1.0 });
        assert(!window.isPlaying, "isPlaying is false when paused");
    }

    console.log("\n--- Group 3: Double-Layer Window Lyric Synchronization ---");
    {
        const chorusLyrics = [
            { time: 10000, text: "Was there something else before we met" },
            { time: 42000, text: "My emptiness is full of you," },
            { time: 48000, text: "You're everywhere no matter what I do" },
            { time: 80000, text: "Bridge section line" },
            { time: 94000, text: "My emptiness is full of you," },
            { time: 100000, text: "You're everywhere no matter what I do" }
        ];

        window.renderLyrics(chorusLyrics);
        window.hasOfficialLyrics = true;
        window.lyrics = chorusLyrics;

        // 3.1 When estimated position is at 92,000ms (~01:32)
        window.lastPositionMs = 92000;
        window.lastSyncTime = window.performance.now();
        window.isPlaying = true;
        window.activeLyricIndex = 2; // Was previously on bridge

        // Phone broadcasts dynamic lyric for second chorus: "My emptiness is full of you,"
        window.crossCheckLyrics("My emptiness is full of you,");

        // Must match line index 4 (94,000ms), NOT line index 1 (42,000ms)!
        assert(window.activeLyricIndex === 4, "Priority ±15s window matches second chorus at 94000ms, not first chorus at 42000ms");

        // 3.2 When position jumped / drifted
        window.lastPositionMs = 12000;
        window.lastSyncTime = window.performance.now();
        window.activeLyricIndex = 0;

        window.crossCheckLyrics("My emptiness is full of you,");
        assert(window.activeLyricIndex === 1, "Priority window matches first chorus at 42000ms when near 12000ms-40000ms");

        // 3.3 Repeated dense lines & contraction differences (Sign of the Times regression)
        const signLyrics = [
            { time: 48760, text: "We never learn, we been here before" },
            { time: 52480, text: "Why are we always stuck and running from" },
            { time: 56350, text: "The bullets?" },
            { time: 59910, text: "The bullets" },
            { time: 64680, text: "We never learn, we been here before" },
            { time: 68510, text: "Why are we always stuck and running from" },
            { time: 71980, text: "The bullets?" },
            { time: 75820, text: "The bullets" },
            { time: 260870, text: "We've been here before" }
        ];
        window.renderLyrics(signLyrics);
        window.hasOfficialLyrics = true;
        window.lyrics = signLyrics;

        // At 01:04.67 (64,672ms), phone sends "We never learn, we've been here before" (with 've)
        window.onPlaybackStateChanged({ isPlaying: true, position: 64672, speed: 1.0 });
        window.activeLyricIndex = 3;
        window.crossCheckLyrics("We never learn, we've been here before");
        assert(window.activeLyricIndex === 4, "Matches [01:04.68] 'We never learn, we been here before' (index 4), NOT [04:20.87] 'We've been here before' (index 8)");

        // At 01:12.79 (72,790ms), phone sends "The bullets?" -> must match index 6 (71,980ms), NOT index 3 (59,910ms)
        window.onPlaybackStateChanged({ isPlaying: true, position: 72790, speed: 1.0 });
        window.activeLyricIndex = 5;
        window.crossCheckLyrics("The bullets?");
        assert(window.activeLyricIndex === 6, "Closest match in ±15s window selects [01:11.98] 'The bullets?' (index 6), NOT [00:59.91] (index 3)");

        // At 01:16.79 (76,797ms), phone sends "The bullets" -> must match index 7 (75,820ms), NOT index 6 (71,980ms)
        window.onPlaybackStateChanged({ isPlaying: true, position: 76797, speed: 1.0 });
        window.activeLyricIndex = 6;
        window.crossCheckLyrics("The bullets");
        assert(window.activeLyricIndex === 7, "Closest match in ±15s window selects [01:15.82] 'The bullets' (index 7), NOT [01:11.98] (index 6)");
    }

    console.log("\n--- Group 4: Spectrum Baseline & No Fake Sine Wave on Silence ---");
    {
        // When paused or silent, bars must remain at resting baseline 0.08
        window.onAudioWaveform('', 0);
        const bars = window.getEqualizerBars();
        for (let i = 0; i < 5; i++) {
            assert(bars[i].style.height === '8%', `Bar ${i} is at resting baseline 0.08 on silence`);
        }

        for (const windowSize of [1024, 2048]) {
            const sampleRate = 44100;
            const analyzer = window.Alwave.createSpectrumAnalyzer({ bandCount: 9, sampleRate, windowSize });
            const samples = Float32Array.from({ length: windowSize }, (_, index) =>
                0.15 * Math.sin(2 * Math.PI * 220 * index / sampleRate));
            for (let frame = 0; frame < 5; frame++) {
                analyzer.pushSamples(samples);
                analyzer.step(0.046);
            }
            const bands = analyzer.step(0.046);
            assert(analyzer.windowSize === windowSize && bands.length === 9, `Uses a ${windowSize}-point window and returns nine bands`);
            assert(bands[2] > 0.4 && bands[2] === Math.max(...bands), `${windowSize}-point frequency mapping places 220 Hz in the expected band`);
            analyzer.reset();
            assert(analyzer.step(0.046).every(value => value === 0), `${windowSize}-point analyzer resets to silence`);
        }
    }

    console.log("\n--- Group 5: Credit Filtering, Clock Anti-Jump & Spectrum Visibility Gating ---");
    {
        let lastBridgeSpectrumVisible = null;
        window.lastSyncedSpectrumVisible = null;
        window.AndroidApp = {
            setSpectrumVisible(v) {
                lastBridgeSpectrumVisible = v;
            },
            openNotificationListenerSettings: () => {},
            skipPrevious: () => {},
            skipNext: () => {},
            playPause: () => {},
            fetchLyricFromSpecificSource: () => {}
        };

        const teaLyrics = [
            { time: 1000, text: "演唱：陈佳" },
            { time: 2000, text: "录音师：廖志茂" },
            { time: 3000, text: "录音棚：广州乐喜录音棚" },
            { time: 4000, text: "潮语指导：林欢欢" },
            { time: 18000, text: "月下煮茶香满院" },
            { time: 24000, text: "微风轻拂夜色静" }
        ];

        window.renderLyrics(teaLyrics);
        window.hasOfficialLyrics = true;
        window.lyrics = teaLyrics;
        window.onPlaybackStateChanged({ isPlaying: true, position: 6100, speed: 1.0 });
        window.activeLyricIndex = 4;

        // 5.1 Credit lines in streamLyric must be ignored and never pull activeLyricIndex or lastPositionMs back
        window.crossCheckLyrics("录音棚：广州乐喜录音棚");
        assert(window.activeLyricIndex === 4, "Credit line '录音棚：...' is ignored by crossCheckLyrics");
        assert(window.lastPositionMs === 6100, "lastPositionMs remains at 6100ms (no backward jump to 3000ms)");

        window.crossCheckLyrics("潮语指导：林欢欢");
        assert(window.activeLyricIndex === 4, "Credit line '潮语指导：...' is ignored by crossCheckLyrics");
        assert(window.lastPositionMs === 6100, "lastPositionMs remains at 6100ms (no backward jump to 4000ms)");

        // 5.2 Small drift (<2.5s) updates lyric highlight without jumping progress clock backward
        window.onPlaybackStateChanged({ isPlaying: true, position: 19200, speed: 1.0 });
        window.crossCheckLyrics("月下煮茶香满院");
        assert(window.activeLyricIndex === 4, "Singing line matched at 18000ms");
        assert(window.lastPositionMs === 19200, "Small 1.2s delta does not jump lastPositionMs backward from 19200ms to 18000ms");

        // 5.3 Spectrum visibility bridge notifies false after official lyrics hide emptyBox, and true on visualizer mode
        await new Promise(resolve => setTimeout(resolve, 300));
        assert(lastBridgeSpectrumVisible === false, "AndroidApp.setSpectrumVisible(false) called when official scrolling lyrics are active");

        window.selectLyricSource('visualizer');
        assert(lastBridgeSpectrumVisible === true, "AndroidApp.setSpectrumVisible(true) called when switching to visualizer mode");
        window.selectLyricSource('auto');
    }

    // =========================================================================
    // Group 6: TV Remote Navigation, Permission Banner & Pre-Baked Canvas
    // =========================================================================
    console.log("\n--- Group 6: TV Remote Navigation, Permission Banner & Pre-Baked Canvas ---");
    {
        let permSettingsOpened = false;
        window.AndroidApp.openNotificationListenerSettings = function() {
            permSettingsOpened = true;
        };
        const permBtn = document.getElementById('permGuideBtn');
        window.onPermissionStatusChanged(false);
        assert(permBtn && permBtn.classList.contains('show'), "Permission guide modal shown when notification listener permission is missing");
        window.handleRemoteKey(23); // KEYCODE_DPAD_CENTER while modal is shown
        assert(permSettingsOpened === true, "Pressing OK (23) on TV remote when permission modal is shown opens notification listener settings");
        window.onPermissionStatusChanged(true);
        assert(permBtn && !permBtn.classList.contains('show'), "Permission guide modal hidden when permission is granted");

        window.onPermissionStatusChanged(false);
        window.handleRemoteKey(22);
        window.handleRemoteKey(23);
        window.onPermissionStatusChanged(false);
        assert(!permBtn.classList.contains('show'), "Choosing Later suppresses repeated notification guides this session");
        let manualRequests = 0;
        window.AndroidApp.updateMusicPermission = (visible, manual) => {
            if (visible && manual) manualRequests++;
        };
        window.selectLyricSource('visualizer');
        window.applyLyricSourceForCurrentTrack('visualizer', false);
        assert(manualRequests === 1, "Only explicit selection requests another music permission prompt");
        window.selectLyricSource('auto');

        // Menu key (82) toggles lyric source menu, adds lyric-menu-open (hiding volume bar), and focuses first item (auto)
        window.closeAllSecondaryMenus();
        assert(window.isAnySecondaryMenuOpen() === false, "All secondary menus closed initially");
        window.handleRemoteKey(82); // KEYCODE_MENU
        assert(window.isAnySecondaryMenuOpen() === true, "KEYCODE_MENU (82) opens lyric source menu");
        assert(document.body.classList.contains('lyric-menu-open'), "body.lyric-menu-open set when lyric menu opens to prevent volume widget overlap");
        const firstMenuEl = document.getElementById('menuItem-auto');
        assert(firstMenuEl && firstMenuEl.classList.contains('remote-focus'), "First menu item (menuItem-auto) receives remote-focus highlight");

        // D-Pad Down (20) moves focus to second item (netease)
        window.handleRemoteKey(20); // KEYCODE_DPAD_DOWN
        const secondMenuEl = document.getElementById('menuItem-netease');
        assert(secondMenuEl && secondMenuEl.classList.contains('remote-focus'), "DPAD_DOWN moves remote-focus to menuItem-netease");

        window.closeAllSecondaryMenus();
        assert(window.isAnySecondaryMenuOpen() === false, "closeAllSecondaryMenus closes lyric menu and clears focus");
        assert(!document.body.classList.contains('lyric-menu-open'), "body.lyric-menu-open cleared when lyric menu closes");

        const ambientCanvas = document.getElementById('ambientCanvas');
        assert(!!ambientCanvas && ambientCanvas.width === 64 && ambientCanvas.height === 64, "64x64 pre-baked #ambientCanvas exists in DOM");
    }

    // =========================================================================
    // Group 7: Fine-grained Lyric Font Size Control, TV Remote Left/Right & Dynamic Splitting
    // =========================================================================
    console.log("\n--- Group 7: Fine-grained Lyric Font Size Control, TV Remote Left/Right & Dynamic Splitting ---");
    {
        const widget = document.getElementById('lyricFontWidget');
        const decBtn = document.getElementById('btnFontDec');
        const incBtn = document.getElementById('btnFontInc');
        const label = document.getElementById('fontSizeLabel');

        assert(!!widget, "#lyricFontWidget exists in DOM");
        assert(!!decBtn && !!incBtn && !!label, "Font dec/inc buttons and size label exist");

        // Reset to base 20px
        window.applyLyricFontSize(20, false);
        assert(label.textContent === '20px', "Font size label reflects 20px");
        assert(document.documentElement.style.getPropertyValue('--lyric-font-size') === '20px', "CSS variable --lyric-font-size is 20px");

        // Step by 1px
        window.adjustLyricFontSize(-1);
        assert(label.textContent === '19px', "adjustLyricFontSize(-1) decrements by 1px to 19px");
        assert(document.documentElement.style.getPropertyValue('--lyric-font-size') === '19px', "CSS variable updated to 19px");

        window.adjustLyricFontSize(1);
        assert(label.textContent === '20px', "adjustLyricFontSize(1) increments by 1px to 20px");

        // TV Remote Left/Right with lyric source menu open
        window.closeAllSecondaryMenus();
        window.handleRemoteKey(82); // Open lyric menu
        assert(window.isAnySecondaryMenuOpen() === true, "Lyric menu opened via Remote Menu key");

        window.initLyricFontWidgetTouch();
        window.initLyricFontWidgetTouch();
        incBtn.dispatchEvent(new window.Event('pointerup', { bubbles: true }));
        incBtn.dispatchEvent(new window.Event('touchend', { bubbles: true }));
        assert(label.textContent === '20px', "Touch release waits for one canonical click");
        await new Promise(resolve => setTimeout(resolve, 350));
        incBtn.click();
        assert(label.textContent === '21px', "Delayed compatibility click changes size once after repeated initialization");
        decBtn.click();
        decBtn.click();
        assert(label.textContent === '19px', "Two rapid taps each change size by exactly one pixel");
        window.applyLyricFontSize(20, false);

        // Left key (21) decrements font size by 1px
        window.handleRemoteKey(21);
        assert(label.textContent === '19px', "Remote DPAD_LEFT (21) decrements font size by 1px while menu is open");

        // Right key (22) increments font size by 1px
        window.handleRemoteKey(22);
        assert(label.textContent === '20px', "Remote DPAD_RIGHT (22) increments font size by 1px while menu is open");

        // Close menu: Remote Left/Right should no longer change font size
        window.closeAllSecondaryMenus();
        window.handleRemoteKey(21); // Left key when menu is closed -> triggerPrev, not font dec
        assert(label.textContent === '20px', "Remote DPAD_LEFT does not alter font size when menu is closed");

        // Dynamic long lyric splitting check:
        // A sentence like 'Just stop your crying, it is fine' (length ~32) easily fits in 600px at 18px -> NOT split!
        window.applyLyricFontSize(16, false);
        const singleLineLrc = "[00:10.00] Just stop your crying, it is fine";
        const parsedUnsplit = window.parseLRC(singleLineLrc);
        assert(parsedUnsplit.length === 1, "Sentence that fits within available width is NOT split (length 1)");
        assert(parsedUnsplit[0].text === "Just stop your crying, it is fine", "Unsplit text preserves complete sentence");

        // Extremely long sentence exceeding width is split
        const veryLongLrc = "[00:10.00] Just stop your crying, it is a sign of the times, we gotta get away from here";
        const parsedSplit = window.parseLRC(veryLongLrc);
        assert(parsedSplit.length === 2, "Extremely long sentence exceeding max width is intelligently split into 2 lines");

        window.applyLyricFontSize(36, false);
        const longText = '这是一句很长而且没有空格的歌词'.repeat(8);
        const rows = window.parseLRC('[00:01]' + longText + '\n[00:09]下一句');
        const parts = rows.slice(0, -1);
        assert(parts.length > 2 && parts.map(row => row.text).join('') === longText,
            "Large-font wrapping keeps every character across multiple lines");
        assert(parts.every((row, i) => window.measureLyricTextWidth(row.text, 36) <= window.getAvailableLyricWidth() / 1.18
            && row.time < 9000 && (!i || row.time > parts[i - 1].time)), "Wrapped parts fit and stay within the lyric interval");
        window.selectLyricSource('auto');
        window.showStreamLyric('Instrumental');
        assert(document.getElementById('largeVisualizer').style.display === 'flex', "Stream placeholder keeps auto spectrum visible");
        window.showStreamLyric('第一句唱词');
        assert(document.getElementById('largeVisualizer').style.display === 'none', "Singing resumes after instrumental fallback");

        // Seek / auto-return transition animation function existence
        assert(typeof window.triggerLyricFadeTransition === 'function', "triggerLyricFadeTransition exists on window");

        // Low-spec smooth mode removed & frosted glass active by default
        assert(document.getElementById('perfModeStatus') === null, "Low-spec perfModeStatus element is removed");
        assert(typeof window.togglePerfMode === 'undefined', "window.togglePerfMode is removed");
        assert(!document.body.classList.contains('perf-mode'), "body does not have perf-mode class by default");

        // Manual lyric source degraded status feedback
        const activeGen = (window.currentTrack && typeof window.currentTrack.generation === 'number')
            ? window.currentTrack.generation : 1;
        window.selectLyricSource('netease');
        window.currentTrack.streamLyric = '';
        window.onSpecificLyricResult({
            source: 'netease',
            lyrics: '',
            lyricSource: '网易云音乐',
            degraded: true,
            generation: activeGen,
            sourceRequestId: 999
        });
        const statusTextEl = document.getElementById('statusTagText');
        assert(statusTextEl && statusTextEl.textContent.includes('接口受限'),
            "Degraded manual lyric source displays (接口受限) notice");

        window.currentTrack.streamLyric = 'Fallback stream line';
        window.onSpecificLyricResult({
            source: 'netease',
            lyrics: '',
            lyricSource: '网易云音乐',
            degraded: true,
            generation: activeGen,
            sourceRequestId: 1000
        });
        assert(statusTextEl && statusTextEl.textContent.includes('原源受限'),
            "Degraded manual lyric source with stream fallback displays (原源受限) notice");
        window.selectLyricSource('auto');

        // Bilingual [bmc:trans] LRC parsing, rendering & translation toggle
        window.applyLyricFontSize(20, false);
        if (!window.isTranslationEnabled()) window.toggleTranslation();
        const bilingualLrc = "[00:02.490]If you need me I'm here\n[00:07.490]染み付いた声がまだ思い出せると\n[bmc:trans]\n[00:02.490]如果你需要 我就在这里\n[00:07.490]还是会想起 熟悉的声音";
        const bilingualRows = window.parseLRC(bilingualLrc);
        assert(bilingualRows.length === 2
                && bilingualRows[0].subText === '如果你需要 我就在这里'
                && bilingualRows[1].subText === '还是会想起 熟悉的声音',
            "parseLRC aligns [bmc:trans] bilingual subtitles onto primary lyric rows");

        window.renderLyrics(bilingualRows);
        const line0 = document.getElementById('line-0');
        assert(line0 && line0.dataset.hasSub === '1', "Bilingual lyric line sets data-has-sub='1'");
        const main0 = line0 ? line0.querySelector('.lyric-main') : null;
        const sub0 = line0 ? line0.querySelector('.lyric-sub') : null;
        assert(main0 && main0.textContent === "If you need me I'm here"
                && sub0 && sub0.textContent === "如果你需要 我就在这里",
            "Bilingual lyric line renders .lyric-main and .lyric-sub safely");

        window.toggleTranslation();
        assert(!window.isTranslationEnabled(), "toggleTranslation disables bilingual translation");
        const line0Off = document.getElementById('line-0');
        assert(line0Off && !line0Off.dataset.hasSub && line0Off.querySelector('.lyric-sub') === null
                && line0Off.textContent === "If you need me I'm here",
            "Disabling translation collapses line-0 back to primary text only");

        window.toggleTranslation();
        assert(window.isTranslationEnabled(), "Second toggleTranslation re-enables bilingual translation");
        const line0On = document.getElementById('line-0');
        assert(line0On && line0On.dataset.hasSub === '1'
                && line0On.querySelector('.lyric-sub')
                && line0On.querySelector('.lyric-sub').textContent === "如果你需要 我就在这里",
            "Re-enabling translation restores .lyric-sub immediately");

        // Coordinated long-lyric splitting + Chinese translation display
        window.applyLyricFontSize(20, false);
        const multiClauseBilingual = "[00:10.00] Just stop your crying, it is fine, we gotta get away from here\n[bmc:trans]\n[00:10.00] 别再哭泣了，我们一起离开这里";
        const splitMultiBilingual = window.parseLRC(multiClauseBilingual);
        assert(splitMultiBilingual.length === 2
                && splitMultiBilingual[0].subText === '别再哭泣了，'
                && splitMultiBilingual[1].subText === '我们一起离开这里',
            "Multi-clause bilingual long line splits into 2 rows with matched Chinese clauses");

        const singleClauseLongBilingual = "[00:10.00] Just stop your crying, it is fine, we gotta get away from here\n[bmc:trans]\n[00:10.00] 请停止哭泣并跟着我一起毫无保留地逃离这个充满喧嚣又荒唐的遥远地方吧";
        const cohesiveRows = window.parseLRC(singleClauseLongBilingual);
        assert(cohesiveRows.length === 1 && cohesiveRows[0].text.includes('\n'),
            "Single-clause Chinese translation keeps long primary line as one cohesive multi-line bilingual block");
        assert(cohesiveRows[0].subText && cohesiveRows[0].subText.includes('\n'),
            "Long Chinese translation wraps across balanced lines with newline instead of clipping");

        window.renderLyrics(cohesiveRows);
        const cohesiveEl = document.getElementById('line-0');
        assert(cohesiveEl && cohesiveEl.dataset.multiline === '1' && cohesiveEl.dataset.hasSub === '1',
            "Cohesive multi-line bilingual row sets data-multiline='1' and data-has-sub='1'");

        window.toggleTranslation();
        const splitWhenOffLine1 = document.getElementById('line-1');
        assert(!window.isTranslationEnabled() && splitWhenOffLine1 && !document.getElementById('line-0').dataset.hasSub,
            "Turning translation off lets the long primary line split into 2 timed rows");

        window.toggleTranslation();
        const restoredLine0 = document.getElementById('line-0');
        assert(window.isTranslationEnabled() && restoredLine0 && restoredLine0.dataset.hasSub === '1'
                && restoredLine0.dataset.multiline === '1' && !document.getElementById('line-1'),
            "Re-enabling translation restores single cohesive multi-line bilingual block");
    }

    console.log("\n==================================================");
    console.log(`Phase 2 Test Suite Summary: ${passedTests} / ${totalTests} assertions passed.`);
    console.log("==================================================");
    process.exit(0);
}

runTests().catch(err => {
    console.error("Phase 2 test execution failed:", err);
    process.exit(1);
});
