package com.bluetoothmusiccanvas;

import android.media.audiofx.Visualizer;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.util.Base64;
import android.util.Log;

public class AudioVisualizerHelper {
    private static final String TAG = "AudioVisualizer";
    private static final int MAX_CAPTURE_RETRIES = 3;
    private final Handler mMainHandler = new Handler(Looper.getMainLooper());
    private final HandlerThread mCaptureThread = new HandlerThread("BTMusicWaveform");
    private final Handler mCaptureHandler;
    private final Runnable mStartCapture = this::startCapture;
    private final Runnable mRestartCapture = this::restartCapture;
    private final Runnable mDeliverWaveform = this::deliverWaveform;
    private final OnWaveDataListener mListener;
    private volatile int mSession;
    private volatile boolean mCaptureRequested;
    private boolean mClosed;
    private WaveformFrame mPendingFrame;

    // Visualizer and capture state are accessed on the capture thread.
    private Visualizer mVisualizer;
    private boolean mEnabledByUs = false;
    private boolean mRestartPending = false;
    private int mCaptureRetries = 0;
    private Runnable mCaptureTask;
    private int mSilenceCount = 0;
    private int mActiveCount = 0;
    private volatile boolean mSpectrumVisible = true;
    private static volatile int sLastSamplingRateHz = 0;

    public static int getLastSamplingRateHz() {
        return sLastSamplingRateHz;
    }

    public void setSpectrumVisible(boolean visible) {
        if (mSpectrumVisible == visible) return;
        mSpectrumVisible = visible;
        if (visible) {
            mCaptureHandler.post(() -> {
                if (mSpectrumVisible && mCaptureTask != null) {
                    mCaptureHandler.removeCallbacks(mCaptureTask);
                    mCaptureHandler.post(mCaptureTask);
                }
            });
        }
    }

    public interface OnWaveDataListener {
        void onWaveform(String encoded, int sampleRateHz);
    }

    public AudioVisualizerHelper(OnWaveDataListener listener) {
        this.mListener = listener;
        mCaptureThread.start();
        mCaptureHandler = new Handler(mCaptureThread.getLooper());
    }

    public void start() {
        if (mClosed) return;
        if (!mCaptureRequested) {
            mSession++;
            mCaptureRequested = true;
        }
        mCaptureHandler.removeCallbacks(mStartCapture);
        mCaptureHandler.post(mStartCapture);
    }

    private void startCapture() {
        if (!mCaptureRequested || mCaptureTask != null || mRestartPending) return;
        try {
            // Audio session 0 captures the system audio output mix
            mVisualizer = new Visualizer(0);
            // An already enabled effect can be read, but Android will reject changes to its capture size.
            if (!mVisualizer.getEnabled()) {
                int[] range = Visualizer.getCaptureSizeRange();
                int captureSize = Math.max(range[0], Math.min(2048, range[1]));
                int sizeStatus = mVisualizer.setCaptureSize(captureSize);
                if (sizeStatus != Visualizer.SUCCESS) {
                    Log.w(TAG, "Using the current capture size; setCaptureSize returned " + sizeStatus);
                }
                int enableStatus = mVisualizer.setEnabled(true);
                if (enableStatus != Visualizer.SUCCESS) {
                    throw new IllegalStateException("setEnabled returned " + enableStatus);
                }
                mEnabledByUs = true;
            }
            startWaveformCapture(mVisualizer, mSession);
        } catch (Throwable t) {
            Log.e(TAG, "Cannot start Visualizer(0): " + t.getMessage(), t);
            releaseVisualizer();
            if (mCaptureRetries > 0) scheduleRestart();
        }
    }

    private void startWaveformCapture(Visualizer visualizer, int session) {
        byte[] waveform = new byte[visualizer.getCaptureSize()];
        int sampleRateHz = Math.round(visualizer.getSamplingRate() / 1000f);
        if (sampleRateHz > 0) sLastSamplingRateHz = sampleRateHz;
        int maxRate = Visualizer.getMaxCaptureRate();
        long visibleInterval = maxRate > 0 ? Math.max(46, (1000000L + maxRate - 1) / maxRate) : 46;
        // Some TV firmware enables the effect but never sends periodic capture callbacks.
        mCaptureTask = new Runnable() {
            private boolean retriedCapture;

            @Override
            public void run() {
                if (mCaptureTask != this || !isCurrentSession(session)) return;
                try {
                    int status = visualizer.getWaveForm(waveform);
                    if (status == Visualizer.ERROR_INVALID_OPERATION && !retriedCapture) {
                        retriedCapture = true;
                        mCaptureHandler.postDelayed(this, 30);
                        return;
                    }
                    if (status != Visualizer.SUCCESS) {
                        throw new IllegalStateException("getWaveForm returned " + status);
                    }
                    retriedCapture = false;
                    mCaptureRetries = 0;
                    processWaveform(waveform, sampleRateHz, session);
                    mCaptureHandler.postDelayed(this, mSpectrumVisible ? visibleInterval : Math.max(250, visibleInterval));
                } catch (RuntimeException e) {
                    Log.w(TAG, "Visualizer stopped returning waveform data: " + e.getMessage());
                    releaseVisualizer();
                    scheduleRestart();
                }
            }
        };
        mCaptureHandler.post(mCaptureTask);
        Log.i(TAG, "Reading waveform from Visualizer, captureSize=" + waveform.length
                + ", maxCaptureSize=" + Visualizer.getCaptureSizeRange()[1]
                + ", sampleRateHz=" + sampleRateHz + ", enabledByUs=" + mEnabledByUs);
    }

    private void scheduleRestart() {
        if (mCaptureRequested && mCaptureRetries < MAX_CAPTURE_RETRIES) {
            mCaptureRetries++;
            mRestartPending = true;
            mCaptureHandler.postDelayed(mRestartCapture, 70L * mCaptureRetries);
        }
    }

    private void restartCapture() {
        mRestartPending = false;
        startCapture();
    }

    public void stop() {
        mCaptureRequested = false;
        mSession++;
        synchronized (this) {
            mPendingFrame = null;
            mMainHandler.removeCallbacks(mDeliverWaveform);
        }
        mCaptureHandler.removeCallbacks(mStartCapture);
        mCaptureHandler.post(this::stopCapture);
    }

    public void close() {
        mClosed = true;
        stop();
        mCaptureThread.quitSafely();
    }

    private void stopCapture() {
        mCaptureHandler.removeCallbacks(mRestartCapture);
        mRestartPending = false;
        mCaptureRetries = 0;
        mSilenceCount = 0;
        mActiveCount = 0;
        releaseVisualizer();
    }

    private void releaseVisualizer() {
        if (mCaptureTask != null) {
            mCaptureHandler.removeCallbacks(mCaptureTask);
            mCaptureTask = null;
        }
        if (mVisualizer != null) {
            try {
                if (mEnabledByUs) mVisualizer.setEnabled(false);
            } catch (Throwable ignored) {}
            try { mVisualizer.release(); } catch (Throwable ignored) {}
            mVisualizer = null;
            Log.i(TAG, "Visualizer stopped and released");
        }
        mEnabledByUs = false;
    }

    private boolean isCurrentSession(int session) {
        return mCaptureRequested && session == mSession;
    }

    private void processWaveform(byte[] waveform, int sampleRateHz, int session) {
        // Activity detection uses the signal variance only. The WebView analyzes the spectrum.
        int sum = 0;
        long squaredSum = 0;
        for (byte sample : waveform) {
            int pcm = (sample & 0xff) - 128;
            sum += pcm;
            squaredSum += pcm * pcm;
        }
        double mean = (double) sum / waveform.length;
        double variance = (double) squaredSum / waveform.length - mean * mean;
        if (variance < 1.0) {
            mSilenceCount++;
            mActiveCount = 0;
            if (mSilenceCount == 2) {
                enqueueWaveform(null, sampleRateHz, session);
            }
            if (mSilenceCount == 45) {
                mMainHandler.post(() -> {
                    MainActivity activity = MainActivity.sInstance;
                    if (activity != null && isCurrentSession(session)) activity.notifyAudioSilence();
                });
            }
            return;
        }

        mSilenceCount = 0;
        mActiveCount++;
        if (mActiveCount == 3 || (mActiveCount > 3 && mActiveCount % 20 == 0)) {
            mMainHandler.post(() -> {
                MainActivity activity = MainActivity.sInstance;
                if (activity != null && isCurrentSession(session)) activity.notifyAudioEnergyDetected();
            });
        }
        enqueueWaveform(waveform, sampleRateHz, session);
    }

    private void enqueueWaveform(byte[] samples, int rate, int session) {
        if (mListener == null || !mSpectrumVisible || !isCurrentSession(session)) return;
        String encoded = samples == null ? "" : Base64.encodeToString(samples, Base64.NO_WRAP);
        synchronized (this) {
            if (!isCurrentSession(session)) return;
            boolean scheduleDelivery = mPendingFrame == null;
            mPendingFrame = new WaveformFrame(encoded, rate, session);
            if (scheduleDelivery) mMainHandler.post(mDeliverWaveform);
        }
    }

    private void deliverWaveform() {
        WaveformFrame frame;
        synchronized (this) {
            frame = mPendingFrame;
            mPendingFrame = null;
        }
        if (frame != null && mSpectrumVisible && isCurrentSession(frame.session)) {
            mListener.onWaveform(frame.encoded, frame.rate);
        }
    }

    private static final class WaveformFrame {
        final String encoded;
        final int rate;
        final int session;

        WaveformFrame(String encoded, int rate, int session) {
            this.encoded = encoded;
            this.rate = rate;
            this.session = session;
        }
    }
}
