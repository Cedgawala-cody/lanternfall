package app.lanternfall;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;

/** Lanternfall for Android: one window that shows the game, whose files are inside the app. */
public class MainActivity extends Activity {
  private static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/index.html";
  private static final int PICK = 1, SAVE = 2;
  private WebView web;
  private ValueCallback<Uri[]> picked;
  private byte[] toSave;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    web = new WebView(this);
    web.setBackgroundColor(0xff0c0a1a);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.setVerticalScrollBarEnabled(false);
    web.setHorizontalScrollBarEnabled(false);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);          // the save lives here
    s.setDatabaseEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setTextZoom(100);
    s.setUseWideViewPort(true);
    web.addJavascriptInterface(new Bridge(), "LanternApp");
    web.setWebViewClient(new Files());
    web.setWebChromeClient(new Chooser());
    setContentView(web);
    web.loadUrl(HOME);
  }

  /** Answers the page's requests with files from inside the app. */
  private class Files extends WebViewClient {
    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
      Uri u = r.getUrl();
      if (!HOST.equals(u.getHost())) return null;
      String path = u.getPath() == null ? "" : u.getPath().substring(1);
      if (path.isEmpty()) path = "index.html";
      Map<String, String> head = new HashMap<String, String>();
      head.put("Cache-Control", "no-store");
      try {
        InputStream in = getAssets().open("game/" + path);
        String type = typeOf(path);
        return new WebResourceResponse(type, type.startsWith("image/") || type.startsWith("font/") ? null : "utf-8", 200, "OK", head, in);
      } catch (IOException e) {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", head, new ByteArrayInputStream(new byte[0]));
      }
    }
    /** The game stays in the app; anything else opens in the browser. */
    @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
      if (HOST.equals(Uri.parse(url).getHost())) return false;
      try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (ActivityNotFoundException e) { /* no browser */ }
      return true;
    }
  }
  private static String typeOf(String p) {
    if (p.endsWith(".html")) return "text/html";
    if (p.endsWith(".js")) return "text/javascript";
    if (p.endsWith(".css")) return "text/css";
    if (p.endsWith(".png")) return "image/png";
    if (p.endsWith(".webp")) return "image/webp";
    if (p.endsWith(".svg")) return "image/svg+xml";
    if (p.endsWith(".woff2")) return "font/woff2";
    if (p.endsWith(".json") || p.endsWith(".webmanifest")) return "application/json";
    return "text/plain";
  }

  /** Choosing a save file to load. */
  private class Chooser extends WebChromeClient {
    @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> answer, FileChooserParams p) {
      if (picked != null) picked.onReceiveValue(null);
      picked = answer;
      Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
      try { startActivityForResult(i, PICK); } catch (ActivityNotFoundException e) { picked = null; return false; }
      return true;
    }
  }

  /** What the game can ask of the phone. See js/ui/phone.js. */
  public class Bridge {
    @JavascriptInterface public void save(final String name, final String type, final String data, final boolean base64) {
      runOnUiThread(new Runnable() { @Override public void run() {
        try {
          toSave = base64 ? Base64.decode(data, Base64.DEFAULT) : data.getBytes("UTF-8");
          startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name), SAVE);
        } catch (Exception e) { say("This phone cannot save files"); }
      } });
    }
    /** Black screen: keep the phone awake, hide the system bars and turn the light down. */
    @JavascriptInterface public void black(final boolean on) {
      runOnUiThread(new Runnable() { @Override public void run() {
        WindowManager.LayoutParams p = getWindow().getAttributes();
        p.screenBrightness = on ? 0.01f : WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
        getWindow().setAttributes(p);
        if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web.setSystemUiVisibility(on ? View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE : 0);
      } });
    }
  }
  private void say(String t) { Toast.makeText(this, t, Toast.LENGTH_SHORT).show(); }

  @Override protected void onActivityResult(int what, int result, Intent data) {
    Uri u = result == RESULT_OK && data != null ? data.getData() : null;
    if (what == PICK && picked != null) { picked.onReceiveValue(u == null ? null : new Uri[] { u }); picked = null; }
    if (what == SAVE && toSave != null) {
      if (u != null) try { OutputStream out = getContentResolver().openOutputStream(u); out.write(toSave); out.close(); say("Saved"); } catch (Exception e) { say("Could not write the file"); }
      toSave = null;
    }
  }

  /** Back closes whatever is open in the game. With nothing open, the app goes to the background. */
  @Override public void onBackPressed() {
    if (web.getUrl() != null && !web.getUrl().startsWith(HOME) && web.canGoBack()) { web.goBack(); return; }
    web.evaluateJavascript("window.lanternBack ? lanternBack() : false", new ValueCallback<String>() {
      @Override public void onReceiveValue(String handled) { if (!"true".equals(handled)) moveTaskToBack(true); }
    });
  }
  @Override protected void onPause() { super.onPause(); web.onPause(); }         // the page saves itself when it is hidden
  @Override protected void onResume() { super.onResume(); web.onResume(); }      // and catches up on the time away
  @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
