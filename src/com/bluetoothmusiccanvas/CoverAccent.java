package com.bluetoothmusiccanvas;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Rect;
import android.util.Base64;

import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

final class CoverAccent {
    private static final int SAMPLE_SIZE = 32;
    private static final int ARTWORK_SIZE = 96;
    private static final int HUE_BINS = 12;
    private static final int GRAY_BINS = 4;
    private static final int MAX_STOPS = 4;

    final String[] colors;
    final String artwork;

    private CoverAccent(String[] colors, String artwork) {
        this.colors = colors;
        this.artwork = artwork;
    }

    static CoverAccent fromBitmap(Bitmap source) {
        if (source == null || source.isRecycled()) return null;
        Bitmap softwareCopy = null;
        if (android.os.Build.VERSION.SDK_INT >= 26 && source.getConfig() == Bitmap.Config.HARDWARE) {
            softwareCopy = source.copy(Bitmap.Config.ARGB_8888, false);
            if (softwareCopy == null) return null;
            source = softwareCopy;
        }
        try {
            Bitmap sample = Bitmap.createScaledBitmap(source, SAMPLE_SIZE, SAMPLE_SIZE, true);
            int[] pixels = new int[SAMPLE_SIZE * SAMPLE_SIZE];
            try {
                sample.getPixels(pixels, 0, SAMPLE_SIZE, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
            } finally {
                if (sample != source) sample.recycle();
            }
            String[] colors = chooseColors(pixels);
            if (colors == null) return null;
            String artwork;
            try {
                artwork = encodeArtwork(source);
            } catch (RuntimeException error) {
                android.util.Log.w("CoverAccent", "Unable to prepare spectrum artwork", error);
                artwork = "";
            }
            return new CoverAccent(colors, artwork);
        } finally {
            if (softwareCopy != null) softwareCopy.recycle();
        }
    }

    private static String encodeArtwork(Bitmap source) {
        Bitmap thumbnail = Bitmap.createBitmap(ARTWORK_SIZE, ARTWORK_SIZE, Bitmap.Config.ARGB_8888);
        try {
            int side = Math.min(source.getWidth(), source.getHeight());
            int left = (source.getWidth() - side) / 2;
            int top = (source.getHeight() - side) / 2;
            Canvas canvas = new Canvas(thumbnail);
            canvas.drawBitmap(source, new Rect(left, top, left + side, top + side),
                    new Rect(0, 0, ARTWORK_SIZE, ARTWORK_SIZE), new Paint(Paint.FILTER_BITMAP_FLAG));
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            if (!thumbnail.compress(Bitmap.CompressFormat.PNG, 100, out)) return "";
            return "data:image/png;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
        } finally {
            thumbnail.recycle();
        }
    }

    private static String[] chooseColors(int[] pixels) {
        ColorBucket[] bins = new ColorBucket[HUE_BINS + GRAY_BINS];
        for (int i = 0; i < bins.length; i++) bins[i] = new ColorBucket();
        float[] hsv = new float[3];
        for (int i = 0; i < pixels.length; i++) {
            int pixel = pixels[i];
            int alpha = Color.alpha(pixel);
            if (alpha < 128) continue;
            Color.colorToHSV(pixel, hsv);
            boolean chromatic = hsv[1] >= 0.18f && hsv[2] >= 0.17f;
            double weight = alpha / 255.0 * (chromatic ? 0.6 + hsv[1] * hsv[2] : 0.42);
            int bucket = chromatic ? Math.round(hsv[0] / 30f) % HUE_BINS
                    : HUE_BINS + Math.min(GRAY_BINS - 1, (int) (hsv[2] * GRAY_BINS));
            bins[bucket].add(pixel, i % SAMPLE_SIZE, weight);
        }
        Arrays.sort(bins, (left, right) -> Double.compare(right.weight, left.weight));
        if (bins[0].weight == 0) return null;

        List<ColorBucket> chosen = new ArrayList<>(MAX_STOPS);
        for (ColorBucket bucket : bins) {
            if (bucket.weight < bins[0].weight * 0.14 || chosen.size() == MAX_STOPS) break;
            chosen.add(bucket);
        }
        if (chosen.size() == 1) {
            ColorBucket only = chosen.get(0);
            return new String[]{only.color(125, 0.08), only.color(185, 0.18), only.color(220, 0.30)};
        }
        Collections.sort(chosen, (left, right) -> Double.compare(left.centerX(), right.centerX()));
        String[] colors = new String[chosen.size()];
        for (int i = 0; i < colors.length; i++) {
            ColorBucket bucket = chosen.get(i);
            colors[i] = bucket.color(Math.max(145, bucket.light()), bucket == bins[0] ? 0.08 : 0.18);
        }
        return colors;
    }

    private static String adjustedColor(double red, double green, double blue, double targetLight, double maxTint) {
        double light = luminance(red, green, blue);
        double peak = Math.max(red, Math.max(green, blue));
        double base = Math.min(red, Math.min(green, blue));
        boolean chromatic = peak > 0 && (peak - base) / peak >= 0.20;
        if (light > targetLight) {
            double scale = targetLight / light;
            red *= scale;
            green *= scale;
            blue *= scale;
        } else if (chromatic && light < targetLight) {
            // Brighten vivid colors at their original saturation until a channel reaches its limit.
            double scale = Math.min(targetLight / light, 255 / peak);
            red *= scale;
            green *= scale;
            blue *= scale;
            light *= scale;
        }
        double blend = light < targetLight ? (targetLight - light) / (255 - light) : 0;
        if (chromatic) blend = Math.min(blend, maxTint);
        return String.format(Locale.ROOT, "#%02x%02x%02x",
                Math.round(red + (255 - red) * blend),
                Math.round(green + (255 - green) * blend),
                Math.round(blue + (255 - blue) * blend));
    }

    private static double luminance(double red, double green, double blue) {
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    }

    private static final class ColorBucket {
        double weight;
        double red;
        double green;
        double blue;
        double x;

        void add(int pixel, int column, double amount) {
            weight += amount;
            red += Color.red(pixel) * amount;
            green += Color.green(pixel) * amount;
            blue += Color.blue(pixel) * amount;
            x += column * amount;
        }

        double centerX() {
            return x / weight;
        }

        double light() {
            return luminance(red, green, blue) / weight;
        }

        String color(double targetLight, double maxTint) {
            return adjustedColor(red / weight, green / weight, blue / weight, targetLight, maxTint);
        }
    }
}
