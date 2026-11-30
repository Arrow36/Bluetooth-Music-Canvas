        
        // 真实音频频谱与智能节拍律动驱动引擎
        let lastFftTime = -Infinity;
        const waveBars = [];
        let eqBarsAtBaseline = true;
        const SPECTRUM_BASELINE = 0.08;
        const SPECTRUM_TIMEOUT_MS = 420;
        const SPECTRUM_HOLD_AFTER_MS = 240;
        const SPECTRUM_BAND_COUNT = 9;
        const SILENT_SPECTRUM = [0, 0, 0, 0, 0, 0, 0, 0, 0];
        const LARGE_SPECTRUM_SETTLE_SECONDS = 0.8;
        let spectrumAnalyzer;
        let spectrumPcm;
        let previousPcmLength = 0;
        let pendingWaveform = null;
        let spectrumVisible = true;
        let miniSpectrumVisible = true;
        let largeSpectrumRenderer;
        let largeSpectrumUnavailable = false;
        let largeSpectrumVisible = false;
        let largeSpectrumTargets = SILENT_SPECTRUM;
        let lastLargeSpectrumFrame = null;
        let largeSpectrumIdleSeconds = 0;
        let largeSpectrumAtRest = false;
        let spectrumPalette = [];
        let fallbackSpectrumPalette = makeFallbackSpectrumPalette();
        let embeddedCoverPalette = null;
        let onlineCoverPalette = null;
        let spectrumArtwork = { url: '', image: null };
        let renderedSpectrumArtwork = null;
        let largeSpectrumPaletteDirty = true;
        let lastSyncedSpectrumVisible = null;
        Object.defineProperty(window, 'lastSyncedSpectrumVisible', {
            get: () => lastSyncedSpectrumVisible,
            set: (v) => { lastSyncedSpectrumVisible = v; },
            configurable: true
        });

        let musicPermissionVisible = false;
        let musicPermissionTimer;
        function syncSpectrumVisibility() {
            const emptyBox = document.getElementById('emptyLyrics');
            const largeViz = document.getElementById('largeVisualizer');
            const emptyVisible = !!(emptyBox && emptyBox.style.display !== 'none' && (!hasOfficialLyrics || emptyBox.style.opacity !== '0'));
            const largeVisible = !!(largeViz && largeViz.style.display === 'flex');
            const needSpectrum = emptyVisible || largeVisible;
            if (spectrumVisible && !needSpectrum) resetSpectrumAnalysis();
            spectrumVisible = needSpectrum;
            miniSpectrumVisible = emptyVisible;
            if (largeSpectrumVisible !== largeVisible) {
                largeSpectrumVisible = largeVisible;
                resetLargeSpectrum();
                if (largeVisible) centerLargeSpectrum();
            }
            if (needSpectrum !== lastSyncedSpectrumVisible) {
                if (window.AndroidApp && window.AndroidApp.setSpectrumVisible) {
                    try {
                        window.AndroidApp.setSpectrumVisible(needSpectrum);
                        lastSyncedSpectrumVisible = needSpectrum;
                    } catch (err) {}
                }
            }
            const wantsMusicPermission = largeVisible && !!currentTrack.title;
            if (wantsMusicPermission !== musicPermissionVisible) {
                musicPermissionVisible = wantsMusicPermission;
                clearTimeout(musicPermissionTimer);
                if (window.AndroidApp && window.AndroidApp.updateMusicPermission) {
                    if (wantsMusicPermission) {
                        musicPermissionTimer = setTimeout(() => window.AndroidApp.updateMusicPermission(true, false), 900);
                    } else {
                        window.AndroidApp.updateMusicPermission(false, false);
                    }
                }
            }
            return { emptyVisible, largeVisible, needSpectrum };
        }
        window.syncSpectrumVisibility = syncSpectrumVisibility;

        function centerLargeSpectrum() {
            const leftPanel = document.querySelector('.left-panel');
            const visualizer = document.getElementById('largeVisualizer');
            if (!leftPanel || !visualizer) return;
            const divider = leftPanel.getBoundingClientRect();
            if (!divider.height) return;
            visualizer.style.setProperty('--spectrum-center-x', `${(divider.right + window.innerWidth) / 2}px`);
            visualizer.style.setProperty('--spectrum-center-y', `${(divider.top + divider.bottom) / 2}px`);
        }

        window.addEventListener('resize', () => {
            if (largeSpectrumVisible) centerLargeSpectrum();
        });

        function makeFallbackSpectrumPalette() {
            const hue = Math.floor(Math.random() * 360);
            const span = 45 + Math.floor(Math.random() * 60);
            return [hue, hue + span / 2, hue + span].map((value, index) =>
                `hsl(${value % 360}, ${[78, 85, 76][index]}%, ${[69, 73, 66][index]}%)`);
        }

        function syncSpectrumCoverColor() {
            const online = onlineCoverPalette && onlineCoverPalette.url === currentCoverUrl ? onlineCoverPalette : null;
            const cover = online || embeddedCoverPalette;
            const palette = cover ? cover.colors : fallbackSpectrumPalette;
            if (spectrumPalette !== palette) {
                spectrumPalette = palette;
                document.documentElement.style.setProperty('--spectrum-gradient', `linear-gradient(90deg, ${palette.join(', ')})`);
                largeSpectrumPaletteDirty = true;
            }

            const displayedCover = currentCoverUrl ? online : embeddedCoverPalette;
            const url = displayedCover ? displayedCover.artwork : '';
            if (url === spectrumArtwork.url) return;

            const request = { url, image: null };
            spectrumArtwork = request;
            largeSpectrumPaletteDirty = true;
            if (url) {
                const image = new Image();
                image.onload = () => {
                    if (spectrumArtwork !== request) return;
                    request.image = image;
                    largeSpectrumPaletteDirty = true;
                };
                image.src = url;
            }
        }

        function resetSpectrumCoverColor() {
            embeddedCoverPalette = null;
            onlineCoverPalette = null;
            fallbackSpectrumPalette = makeFallbackSpectrumPalette();
            syncSpectrumCoverColor();
        }

        window.onCoverPalette = function(generation, url, colors, artwork) {
            if (generation !== currentPlaybackGeneration || currentTrack.isVideo || !Array.isArray(colors)
                || colors.length < 2 || colors.length > 4 || !colors.every(color => /^#[0-9a-f]{6}$/i.test(color))) return;
            const texture = typeof artwork === 'string' && artwork.indexOf('data:image/png;base64,') === 0 ? artwork : '';
            const appearance = { url, colors, artwork: texture };
            if (url) onlineCoverPalette = appearance;
            else embeddedCoverPalette = appearance;
            syncSpectrumCoverColor();
        };

        function resetSpectrumAnalysis() {
            if (spectrumAnalyzer && lastFftTime !== -Infinity) spectrumAnalyzer.reset();
            pendingWaveform = null;
            lastFftTime = -Infinity;
            largeSpectrumTargets = SILENT_SPECTRUM;
        }

        function resetLargeSpectrum() {
            lastLargeSpectrumFrame = null;
            largeSpectrumIdleSeconds = 0;
            largeSpectrumAtRest = false;
            if (largeSpectrumRenderer) largeSpectrumRenderer.reset();
        }

        function renderLargeSpectrum(now) {
            if (!largeSpectrumVisible || largeSpectrumUnavailable) return;
            const age = now - lastFftTime;
            const hasSignal = isPlaying && age <= SPECTRUM_TIMEOUT_MS;
            const hold = hasSignal && lastLargeSpectrumFrame !== null && age > SPECTRUM_HOLD_AFTER_MS;
            if (!largeSpectrumPaletteDirty && ((!hasSignal && largeSpectrumAtRest) || hold)) return;

            if (!largeSpectrumRenderer) {
                try {
                    largeSpectrumRenderer = new Alwave.AlwaveCanvasRenderer(document.getElementById('largeWave'), {
                        bandCount: SPECTRUM_BAND_COUNT,
                        color: spectrumPalette[0],
                        capsuleWidth: 10,
                        capsuleSpacing: 12,
                        dpr: Math.min(window.devicePixelRatio || 1, 2)
                    });
                } catch (err) {
                    largeSpectrumUnavailable = true;
                    return;
                }
            }

            if (largeSpectrumPaletteDirty) {
                const canvas = largeSpectrumRenderer.canvas;
                const ctx = canvas.getContext('2d');
                const width = canvas.clientWidth || 200;
                const gradient = ctx.createLinearGradient(0, 0, width, 0);
                spectrumPalette.forEach((color, index) => gradient.addColorStop(index / (spectrumPalette.length - 1), color));
                largeSpectrumRenderer.setColor(gradient);
                if (renderedSpectrumArtwork !== spectrumArtwork.image) {
                    renderedSpectrumArtwork = spectrumArtwork.image;
                    largeSpectrumRenderer.setArtwork(renderedSpectrumArtwork);
                }
                largeSpectrumPaletteDirty = false;
            }

            const firstFrame = lastLargeSpectrumFrame === null;
            const dt = firstFrame || hold ? 0 : Math.min((now - lastLargeSpectrumFrame) / 1000, 1 / 30);
            lastLargeSpectrumFrame = now;
            if (hasSignal) {
                largeSpectrumIdleSeconds = 0;
                largeSpectrumAtRest = false;
            } else {
                largeSpectrumIdleSeconds += dt;
                if (firstFrame || largeSpectrumIdleSeconds >= LARGE_SPECTRUM_SETTLE_SECONDS) {
                    largeSpectrumRenderer.reset();
                    largeSpectrumAtRest = true;
                }
            }
            largeSpectrumRenderer.render(largeSpectrumTargets, dt, hasSignal);
        }

        function getEqualizerBars() {
            if (waveBars.length < 5) {
                const eq = document.getElementById('equalizerWave');
                if (eq) {
                    const bars = eq.querySelectorAll('.wave-bar');
                    waveBars.length = 0;
                    bars.forEach(b => waveBars.push(b));
                }
            }
            return waveBars;
        }

        function updateMiniSpectrum(targets) {
            const silent = targets.every(value => value <= SPECTRUM_BASELINE);
            if (miniSpectrumVisible || silent) {
                const bars = getEqualizerBars();
                if (bars.length >= 5) {
                    for (let i = 0; i < 5; i++) {
                        const height = (Math.round(Math.max(SPECTRUM_BASELINE, targets[i * 2]) * 1000) / 10) + '%';
                        if (bars[i].style.height !== height) bars[i].style.height = height;
                    }
                    eqBarsAtBaseline = silent;
                }
            }
        }

        window.onAudioWaveform = function(encoded, sampleRate) {
            if (!encoded) {
                resetSpectrumAnalysis();
                updateMiniSpectrum(SILENT_SPECTRUM);
                return;
            }
            if (!isPlaying || !spectrumVisible || document.hidden) return;
            pendingWaveform = { encoded, sampleRate, time: performance.now() };
        };

        function analyzeWaveform(frame) {
            const raw = atob(frame.encoded);
            const windowSize = raw.length >= 2048 ? 2048 : 1024;
            const rate = frame.sampleRate > 0 ? frame.sampleRate : 48000;
            if (!spectrumAnalyzer || spectrumAnalyzer.sampleRate !== rate || spectrumAnalyzer.windowSize !== windowSize) {
                spectrumAnalyzer = Alwave.createSpectrumAnalyzer({
                    bandCount: SPECTRUM_BAND_COUNT,
                    sampleRate: rate,
                    windowSize
                });
                spectrumPcm = new Float32Array(windowSize);
                previousPcmLength = 0;
                lastFftTime = -Infinity;
            }
            const length = Math.min(raw.length, windowSize);
            const offset = Math.floor((windowSize - length) / 2);
            // Each capture is a snapshot. Center-pad only if the device returns fewer than 1024 samples.
            if (length < previousPcmLength) spectrumPcm.fill(0);
            previousPcmLength = length;
            for (let i = 0; i < length; i++) {
                spectrumPcm[offset + i] = (raw.charCodeAt(raw.length - length + i) - 128) / 128;
            }

            const elapsed = frame.time - lastFftTime;
            if (elapsed > SPECTRUM_TIMEOUT_MS && lastFftTime !== -Infinity) spectrumAnalyzer.reset();
            const dt = elapsed > SPECTRUM_TIMEOUT_MS ? 1 / 22 : elapsed / 1000;
            spectrumAnalyzer.pushSamples(spectrumPcm);
            largeSpectrumTargets = spectrumAnalyzer.step(dt);
            lastFftTime = frame.time;
            if (miniSpectrumVisible) updateMiniSpectrum(largeSpectrumTargets);
        }

        function tickSpectrum(now) {
            if (pendingWaveform) {
                const frame = pendingWaveform;
                pendingWaveform = null;
                if (isPlaying && spectrumVisible && now - frame.time <= SPECTRUM_TIMEOUT_MS) analyzeWaveform(frame);
            }
            if (!eqBarsAtBaseline && (!isPlaying || now - lastFftTime > SPECTRUM_TIMEOUT_MS)) {
                updateMiniSpectrum(SILENT_SPECTRUM);
            }
            renderLargeSpectrum(now);
        }

        syncSpectrumCoverColor();

