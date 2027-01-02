// Program.cs - starts Lanternfall. Only one runs at a time: a second start brings the first one to the front.
using System;
using System.IO;
using System.Threading;
using System.Windows.Forms;

namespace LanternfallPC {
  static class Program {
    public const string Site = "https://playlanternfall.github.io/";
    public static readonly string Data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Lanternfall");
    public static readonly string Game = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "game");
    public static string CheckInto;                                       // --check <folder>: start, take a picture, write a report, quit

    [STAThread] static void Main(string[] args) {
      if (args.Length > 1 && args[0] == "--check") CheckInto = args[1];
      bool first;
      using (var one = new Mutex(true, "Lanternfall.PC.one", out first))
      using (var call = new EventWaitHandle(false, EventResetMode.AutoReset, "Lanternfall.PC.show")) {
        if (!first) { call.Set(); return; }
        Directory.CreateDirectory(Data); Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
        Application.ThreadException += (s, e) => Log(e.Exception);
        var w = new GameWindow();
        var ear = new Thread(() => { while (true) { try { call.WaitOne(); w.BeginInvoke((Action)w.Front); } catch { return; } } }) { IsBackground = true };
        w.Shown += (s, e) => { if (!ear.IsAlive) ear.Start(); };
        Application.Run(w); GC.KeepAlive(one);
      }
    }
    public static void Log(Exception e) { try { File.AppendAllText(Path.Combine(Data, "errors.txt"), DateTime.Now.ToString("s") + " " + e + Environment.NewLine); } catch { /* nowhere to write */ } }
  }
}
