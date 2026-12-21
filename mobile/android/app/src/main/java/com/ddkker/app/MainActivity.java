package com.ddkker.app;

import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.webkit.WebView;
import android.widget.ImageView;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebChromeClient;
import android.widget.FrameLayout;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    /** 스플래시를 최소한 이만큼은 보여 준다(깜빡임 방지). */
    private static final long MIN_SHOW_MS = 1200L;
    /** 사이트가 응답하지 않아도 이 시간이 지나면 걷어 낸다. */
    private static final long MAX_SHOW_MS = 5000L;
    /** 페이지를 받은 뒤 화면이 그려졌다는 신호(window.__ddkkerAppReady)를 기다리는 최대 시간. */
    private static final long READY_WAIT_MS = 3000L;
    private static final long POLL_MS = 150L;
    private static final long FADE_MS = 300L;
    private static final String READY_JS = "window.__ddkkerAppReady === true ? 'ready' : ''";

    private final Handler handler = new Handler(Looper.getMainLooper());
    private ImageView splash;
    private long shownAt;
    private boolean dismissing;
    private boolean polling;

    private View fullscreenView;
    private WebChromeClient.CustomViewCallback fullscreenCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setRequestedOrientation(appOrientation());
        if (savedInstanceState == null) {
            showFullSplashOverlay();
        }
        enableVideoFullscreen();
    }

    /**
     * Android 12+ 기본 OS 스플래시는 가운데 아이콘만 보여 주고 풀스크린 이미지를 무시한다.
     * iOS 와 같은 풀스크린 스플래시(@drawable/splash)를 띄우고, 사이트가 첫 화면을 그릴 때까지 유지한다
     * (그 사이 빈 화면이 보이지 않게). 사이트의 BootSplash.tsx 가 window.__ddkkerAppReady = true 로 알려 준다.
     */
    private void showFullSplashOverlay() {
        ViewGroup root = findViewById(android.R.id.content);
        if (root == null) return;

        splash = new ImageView(this);
        splash.setImageResource(R.drawable.splash);
        splash.setScaleType(ImageView.ScaleType.CENTER_CROP);
        splash.setClickable(true);
        splash.setFocusable(true);
        splash.setElevation(1000f);
        root.addView(splash, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));
        shownAt = SystemClock.uptimeMillis();

        if (getBridge() != null) {
            getBridge().addWebViewListener(new WebViewListener() {
                @Override
                public void onPageLoaded(WebView webView) {
                    if (polling || dismissing) return;
                    polling = true;
                    pollReady(webView, root, SystemClock.uptimeMillis() + READY_WAIT_MS);
                }
            });
        }
        handler.postDelayed(() -> dismissSplash(root), MAX_SHOW_MS);
    }

    /** 사이트가 첫 화면을 그렸는지 확인한다. 신호가 오지 않으면 READY_WAIT_MS 뒤에 걷어 낸다. */
    private void pollReady(WebView webView, ViewGroup root, long deadline) {
        if (dismissing) return;
        if (SystemClock.uptimeMillis() >= deadline) {
            dismissAfterMinimum(root);
            return;
        }
        webView.evaluateJavascript(READY_JS, (result) -> {
            if ("\"ready\"".equals(result)) {
                dismissAfterMinimum(root);
            } else {
                handler.postDelayed(() -> pollReady(webView, root, deadline), POLL_MS);
            }
        });
    }

    private void dismissAfterMinimum(ViewGroup root) {
        long elapsed = SystemClock.uptimeMillis() - shownAt;
        handler.postDelayed(() -> dismissSplash(root), Math.max(0L, MIN_SHOW_MS - elapsed));
    }

    private void dismissSplash(ViewGroup root) {
        if (dismissing || splash == null || isFinishing() || isDestroyed()) return;
        dismissing = true;
        final ImageView view = splash;
        view.animate()
            .alpha(0f)
            .setDuration(FADE_MS)
            .withEndAction(() -> {
                root.removeView(view);
                splash = null;
            })
            .start();
    }

    /**
     * 강의 영상 전체 화면.
     * Capacitor 기본 구현은 전체 화면 요청을 바로 닫아 버린다. 여기서는 영상 뷰를 창 위에 올리고,
     * 그동안만 세로 고정을 풀어 가로로 돌려 볼 수 있게 한다. 전체 화면을 나오면 원래 방향 설정으로 되돌린다.
     */
    private void enableVideoFullscreen() {
        if (getBridge() == null) return;
        getBridge().getWebView().setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                if (fullscreenView != null) {
                    callback.onCustomViewHidden();
                    return;
                }
                fullscreenView = view;
                fullscreenCallback = callback;
                view.setBackgroundColor(Color.BLACK);
                ((FrameLayout) getWindow().getDecorView()).addView(view, new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                ));
                systemBars().hide(WindowInsetsCompat.Type.systemBars());
                systemBars().setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR);
            }

            @Override
            public void onHideCustomView() {
                if (fullscreenView == null) return;
                ((FrameLayout) getWindow().getDecorView()).removeView(fullscreenView);
                fullscreenView = null;
                if (fullscreenCallback != null) fullscreenCallback.onCustomViewHidden();
                fullscreenCallback = null;
                systemBars().show(WindowInsetsCompat.Type.systemBars());
                setRequestedOrientation(appOrientation());
            }
        });
    }

    /**
     * 앱 화면 방향. 휴대폰은 세로 고정, 태블릿(res/values-sw600dp)은 기기 방향을 따른다.
     * 매니페스트의 screenOrientation="portrait" 는 휴대폰에서 실행 순간부터 세로로 띄우기 위한 것이고,
     * 태블릿에서는 여기서 풀어 준다(Android 16+ 대화면은 OS 가 어차피 고정을 무시한다).
     */
    private int appOrientation() {
        return getResources().getBoolean(R.bool.lock_portrait)
            ? ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
            : ActivityInfo.SCREEN_ORIENTATION_FULL_USER;
    }

    private WindowInsetsControllerCompat systemBars() {
        return WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
    }
}
