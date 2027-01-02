// GameWindow.cs - the window. The game's own files lie in the folder "game" next to the program. They are shown by WebView2, which is
// part of Windows. The game gets no access to the computer: it can only ask for what is in Ask().
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace LanternfallPC {
  public sealed class Wishes { public int W = 1280, H = 800; public bool Max, Top, Stay; }

  sealed class GameWindow : Form {
    const string Host = "app.lanternfall.example", Home = "https://" + Host + "/index.html";       // an address that exists only inside this program
    static readonly Color Night = Color.FromArgb(12, 10, 26);
    readonly WebView2 web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Night };
    readonly Label word = new Label { Dock = DockStyle.Fill, ForeColor = Color.White, BackColor = Night, Font = new Font("Segoe UI", 14), TextAlign = ContentAlignment.MiddleCenter, Text = "Lighting the lantern\u2026" };
    readonly NotifyIcon lamp = new NotifyIcon { Text = "Lanternfall" };
    readonly JavaScriptSerializer json = new JavaScriptSerializer();
    readonly string wishFile = Path.Combine(Program.Data, "window.json");
    Wishes wish = new Wishes(); CoreWebView2Environment env; Door door; bool leaving, full, gone; Form pop; FormBorderStyle frame; FormWindowState before;

    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr w, int what, ref int value, int size);
    static void Dark(Form f) { int on = 1; try { DwmSetWindowAttribute(f.Handle, 20, ref on, 4); } catch { /* an older Windows */ } }

    public GameWindow() {
      try { if (File.Exists(wishFile)) wish = json.Deserialize<Wishes>(File.ReadAllText(wishFile)) ?? wish; } catch { /* first start */ }
      Text = "Lanternfall"; Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); BackColor = Night; MinimumSize = new Size(380, 460); StartPosition = FormStartPosition.CenterScreen; TopMost = wish.Top;
      var room = Screen.PrimaryScreen.WorkingArea; ClientSize = new Size(Math.Max(380, Math.Min(wish.W, room.Width - 20)), Math.Max(460, Math.Min(wish.H, room.Height - 50))); if (wish.Max) WindowState = FormWindowState.Maximized;
      Controls.Add(word); Controls.Add(web); word.BringToFront(); Lamp();
      Load += async (s, e) => { Dark(this); try { await Begin(); } catch (Exception x) { Trouble(x); } };
      web.KeyDown += (s, e) => { if (e.KeyCode == Keys.F11) { Full(!full); e.Handled = true; } };
    }

    async Task Begin() {
      try { await Updater.Run(Program.Site, Program.Game, t => { try { BeginInvoke((Action)(() => word.Text = t)); } catch { /* closing */ } }); } catch (Exception x) { Program.Log(x); }      // no internet: play with what is here
      if (!File.Exists(Path.Combine(Program.Game, "index.html"))) { word.Text = "The game files are missing.\nConnect to the internet and open Lanternfall again."; return; }
      word.Text = "Lighting the lantern\u2026";
      /* The game goes on in the background, and a hiccup of the graphics driver must not switch off the bigger mind for good. */
      var o = new CoreWebView2EnvironmentOptions("--disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-domain-blocking-for-3d-apis --disable-features=CalculateNativeWinOcclusion");
      env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Data, "web"), o); await web.EnsureCoreWebView2Async(env); var c = web.CoreWebView2; Dress(c);
      c.SetVirtualHostNameToFolderMapping(Host, Program.Game, CoreWebView2HostResourceAccessKind.DenyCors);
      await c.AddScriptToExecuteOnDocumentCreatedAsync(@"if (window.top === window && location.hostname === '" + Host + @"') {
        const wait = [], view = window.chrome.webview, ask = (m) => view.postMessage(m);
        view.addEventListener('message', ({ data }) => { if (data && data.signIn) wait.splice(0).forEach((f) => f(data.signIn)); });
        window.LanternPC = Object.freeze({ signIn: () => new Promise((done) => { wait.splice(0).forEach((f) => f({ error: 'cancelled' })); wait.push(done); ask('sign-in'); }), popSize: (w, h) => ask(`pop ${Math.round(w)} ${Math.round(h)}`) });
      }");
      c.WebMessageReceived += (s, e) => { if (Ours(e.Source)) Ask(Words(e)); };
      c.NavigationStarting += (s, e) => { if (!Ours(e.Uri) && e.Uri != "about:blank") { e.Cancel = true; Outside(e.Uri); } };
      c.NewWindowRequested += NewWindow;
      c.DocumentTitleChanged += (s, e) => { Text = string.IsNullOrEmpty(c.DocumentTitle) ? "Lanternfall" : c.DocumentTitle; };
      c.PermissionRequested += (s, e) => { if (!Ours(e.Uri)) e.State = CoreWebView2PermissionState.Deny; else if (e.PermissionKind == CoreWebView2PermissionKind.Notifications) e.State = CoreWebView2PermissionState.Allow; };
      c.ProcessFailed += (s, e) => { Program.Log(new Exception("Process failed: " + e.ProcessFailedKind)); if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) c.Navigate(Home); };
      c.NavigationCompleted += async (s, e) => { if (gone) return; word.Visible = false; web.Focus(); if (Program.CheckInto != null) await Check(); };
      c.Navigate(Home);
    }
    static void Dress(CoreWebView2 c) { var s = c.Settings; s.AreDevToolsEnabled = false; s.AreDefaultContextMenusEnabled = false; s.IsStatusBarEnabled = false; s.IsPasswordAutosaveEnabled = false; s.IsGeneralAutofillEnabled = false; s.IsSwipeNavigationEnabled = false; s.AreHostObjectsAllowed = false; }
    static string Words(CoreWebView2WebMessageReceivedEventArgs e) { try { return e.TryGetWebMessageAsString() ?? ""; } catch { return ""; } }
    static bool Ours(string url) => Uri.TryCreate(url, UriKind.Absolute, out var u) && u.Scheme == "https" && u.Host == Host;
    static void Outside(string url) { if (Uri.TryCreate(url, UriKind.Absolute, out var u) && u.Scheme == "https") try { Process.Start(new ProcessStartInfo(u.AbsoluteUri) { UseShellExecute = true }); } catch (Exception x) { Program.Log(x); } }

    /* ---------- What the game may ask ---------- */
    async void Ask(string what) {
      try {
        if (what == "sign-in") {
          door?.Shut("!cancelled"); var d = door = new Door(Program.Site); d.Open(); Outside(d.Address); var t = await d.Wait(); if (d != door || gone) return; door = null;
          web.CoreWebView2.PostWebMessageAsJson(json.Serialize(new { signIn = t[0] == '!' ? (object)new { error = t.Substring(1) } : new { token = t } })); if (t[0] != '!') Front();
        } else if (what.StartsWith("pop ") && pop != null) { var n = what.Split(' ').Skip(1).Select(int.Parse).ToArray(); pop.ClientSize = new Size(Big(Math.Max(160, Math.Min(1600, n[0]))), Big(Math.Max(90, Math.Min(1200, n[1])))); }
      } catch (Exception x) { Program.Log(x); }
    }
    int Big(int n) => n * DeviceDpi / 96;

    /* ---------- The battle in its own window, always in front. Anything else that opens belongs in the browser. ---------- */
    async void NewWindow(object sender, CoreWebView2NewWindowRequestedEventArgs e) {
      e.Handled = true;
      if (!string.IsNullOrEmpty(e.Uri) && e.Uri != "about:blank") { Outside(Ours(e.Uri) ? Program.Site + new Uri(e.Uri).PathAndQuery.TrimStart('/') : e.Uri); return; }
      var wait = e.GetDeferral();
      try {
        pop?.Close(); var f = new Form { Text = "Lanternfall", Icon = Icon, TopMost = true, BackColor = Night, MinimumSize = new Size(180, 130), StartPosition = FormStartPosition.Manual }; var v = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Night }; f.Controls.Add(v);
        f.ClientSize = e.WindowFeatures.HasSize ? new Size(Big((int)e.WindowFeatures.Width), Big((int)e.WindowFeatures.Height)) : new Size(Big(500), Big(580)); var a = Screen.FromControl(this).WorkingArea; f.Location = new Point(a.Right - f.Width - 16, a.Bottom - f.Height - 16);
        pop = f; Dark(f); f.Show(); await v.EnsureCoreWebView2Async(env); var c = v.CoreWebView2; Dress(c); c.WindowCloseRequested += (s, x) => f.Close(); c.NewWindowRequested += (s, x) => { x.Handled = true; Outside(x.Uri); };
        bool told = false;                                                     // the page takes its battle back before the window goes
        f.FormClosing += async (s, x) => { if (told) return; told = true; x.Cancel = true; try { await Task.WhenAny(c.ExecuteScriptAsync("window.dispatchEvent(new Event('pagehide'))"), Task.Delay(800)); } catch { /* gone already */ } f.Close(); };
        f.FormClosed += (s, x) => { if (pop == f) pop = null; v.Dispose(); };
        e.NewWindow = c;
      } catch (Exception x) { Program.Log(x); } finally { wait.Complete(); }
    }

    /* ---------- The lantern next to the clock ---------- */
    void Lamp() {
      const string run = @"Software\Microsoft\Windows\CurrentVersion\Run"; lamp.Icon = Icon; lamp.Visible = true; lamp.MouseClick += (s, e) => { if (e.Button == MouseButtons.Left) Front(); };
      ToolStripMenuItem tick(string t, bool on, Action<bool> set) { var i = new ToolStripMenuItem(t) { Checked = on, CheckOnClick = true }; i.CheckedChanged += (s, e) => { set(i.Checked); Keep(); }; return i; }
      bool starts = false; try { using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(run)) starts = k?.GetValue("Lanternfall") != null; } catch { /* not allowed to look */ }
      var m = lamp.ContextMenuStrip = new ContextMenuStrip(); m.Items.Add("Open Lanternfall", null, (s, e) => Front()); m.Items.Add(new ToolStripSeparator());
      m.Items.Add(tick("Always in front", wish.Top, v => TopMost = wish.Top = v)); m.Items.Add(tick("Keep playing when I close the window", wish.Stay, v => wish.Stay = v));
      m.Items.Add(tick("Start with Windows", starts, v => { try { using (var k = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(run)) if (v) k.SetValue("Lanternfall", "\"" + Application.ExecutablePath + "\""); else k.DeleteValue("Lanternfall", false); } catch (Exception x) { Program.Log(x); } }));
      m.Items.Add(new ToolStripSeparator()); m.Items.Add("Quit", null, (s, e) => { leaving = true; Close(); });
    }
    public void Front() { Show(); if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal; Activate(); }
    void Full(bool on) { if (full == on) return; if (on) { Keep(); full = true; frame = FormBorderStyle; before = WindowState; WindowState = FormWindowState.Normal; FormBorderStyle = FormBorderStyle.None; WindowState = FormWindowState.Maximized; } else { full = false; FormBorderStyle = frame; WindowState = before; } }
    void Keep() { try { if (!full && WindowState != FormWindowState.Minimized) { wish.Max = WindowState == FormWindowState.Maximized; if (!wish.Max) { wish.W = ClientSize.Width; wish.H = ClientSize.Height; } } File.WriteAllText(wishFile, json.Serialize(wish)); } catch { /* no room */ } }

    /// <summary>Closing: first the game saves, then the window goes.</summary>
    protected override async void OnFormClosing(FormClosingEventArgs e) {
      base.OnFormClosing(e); if (gone) return; Keep();
      if (wish.Stay && !leaving && e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; Hide(); return; }
      if (e.CloseReason == CloseReason.WindowsShutDown || web.CoreWebView2 == null) { lamp.Visible = false; return; }
      e.Cancel = true; gone = true; door?.Shut("!cancelled"); pop?.Close(); Hide(); lamp.Visible = false; var left = new TaskCompletionSource<bool>();
      try { web.CoreWebView2.NavigationCompleted += (s, x) => left.TrySetResult(true); web.CoreWebView2.Navigate("about:blank"); } catch { left.TrySetResult(false); }
      await Task.WhenAny(left.Task, Task.Delay(2500)); await Task.Delay(300); web.Dispose(); Close();
    }
    void Trouble(Exception x) {
      Program.Log(x);
      if (x is WebView2RuntimeNotFoundException) { word.Text = "Windows is missing a part called WebView2.\nClick here to get it from Microsoft for free, then open Lanternfall again."; word.Cursor = Cursors.Hand; word.Click += (s, e) => Outside("https://go.microsoft.com/fwlink/p/?LinkId=2124703"); }
      else word.Text = "Lanternfall could not start.\n" + x.Message;
    }

    /* ---------- Trying itself out, for the build machine ---------- */
    async Task Check() {
      var into = Program.CheckInto; Program.CheckInto = null; var r = "";
      try {
        Directory.CreateDirectory(into); await Task.Delay(12000); var c = web.CoreWebView2;
        r += await c.ExecuteScriptAsync("JSON.stringify({ title: document.title, at: location.href, app: Object.keys(window.LanternPC || {}), gate: !!document.querySelector('.gate'), secure: isSecureContext, gpu: !!navigator.gpu, text: document.body.innerText.slice(0, 400) })") + "\n";
        using (var f = File.Create(Path.Combine(into, "start.png"))) await c.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, f);
        /* Does Google's service listen to this app? A wrong token must be refused as wrong, not because of where it comes from. */
        await c.ExecuteScriptAsync("import('/js/config/online.js').then(({ ONLINE: o }) => fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=' + o.apiKey, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ postBody: 'id_token=aa.bb.cc&providerId=google.com', requestUri: 'http://localhost', returnSecureToken: true }) })).then((x) => x.json()).then((x) => { window.__g = x.error?.message || 'accepted'; }).catch((x) => { window.__g = String(x); }); 0"); await Task.Delay(3000); r += "google: " + await c.ExecuteScriptAsync("window.__g") + "\n";
        var d = new Door(Program.Site); d.Open(); var key = d.Address.Split('#')[1].Split('.');
        using (var n = new System.Net.Http.HttpClient(new System.Net.Http.HttpClientHandler { AllowAutoRedirect = false })) { var at = "http://127.0.0.1:" + key[0] + "/signed-in?word="; var no = (int)(await n.GetAsync(at + new string('0', 48) + "&token=a.b.c")).StatusCode; var yes = (int)(await n.GetAsync(at + key[1] + "&token=aa.bb.cc")).StatusCode; r += "door: " + no + " " + yes + " " + await d.Wait(2000) + "\n"; }
        await c.ExecuteScriptAsync("window.__w = window.open('', 'lanternfall-battle', 'popup,width=400,height=300'); 0"); await Task.Delay(3000); r += "pop: " + pop?.ClientSize + " in front " + pop?.TopMost + " reachable " + await c.ExecuteScriptAsync("!!__w && !__w.closed && !!__w.document.body");
        await c.ExecuteScriptAsync("LanternPC.popSize(300, 170)"); await Task.Delay(600); r += " then " + pop?.ClientSize; await c.ExecuteScriptAsync("__w.close()"); await Task.Delay(2000); r += " closed " + (pop == null) + "\n";
      } catch (Exception x) { r += x; }
      File.WriteAllText(Path.Combine(into, "report.txt"), r); leaving = true; Close();
    }
  }
}
