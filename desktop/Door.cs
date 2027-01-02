// Door.cs - signing in. Google does not allow its sign-in inside apps, so the normal browser opens our sign-in page, and that page
// hands the result back to this computer only: to a door that is open for five minutes, for the one visitor who knows the secret word.
using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace LanternfallPC {
  sealed class Door {
    readonly TcpListener ear = new TcpListener(IPAddress.Loopback, 0);
    readonly TaskCompletionSource<string> answer = new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
    readonly string word, site;
    public int Port;
    public string Address => site + "pc-login.html#" + Port + "." + word;
    public Door(string site) { this.site = site; var b = new byte[24]; using (var r = RandomNumberGenerator.Create()) r.GetBytes(b); word = string.Concat(b.Select(x => x.ToString("x2"))); }

    /// <summary>The token from Google, or "!late", "!cancelled".</summary>
    public async Task<string> Wait(int ms = 300000) { await Task.WhenAny(answer.Task, Task.Delay(ms)); Shut("!late"); return await answer.Task; }
    public void Shut(string why) { answer.TrySetResult(why); try { ear.Stop(); } catch { /* shut already */ } }
    public void Open() { ear.Start(); Port = ((IPEndPoint)ear.LocalEndpoint).Port; var quiet = Listen(); }

    async Task Listen() {
      try { while (!answer.Task.IsCompleted) { var c = await ear.AcceptTcpClientAsync(); var quiet = Task.Run(() => Visit(c)); } } catch { /* the door was shut */ }
    }
    void Visit(TcpClient c) {
      try {
        using (c) {
          c.ReceiveTimeout = c.SendTimeout = 5000; var s = c.GetStream(); var r = new StreamReader(s, Encoding.ASCII, false, 1024, true);
          var line = Line(r, 8000); while (Line(r, 16000) != "") { }
          var m = Regex.Match(line, @"^GET /signed-in\?word=([0-9a-f]{48})&token=([\w-]+\.[\w-]+\.[\w-]+) HTTP/1\.[01]$"); var ok = m.Success && Same(m.Groups[1].Value, word);
          var b = Encoding.ASCII.GetBytes(ok ? "HTTP/1.1 302 Found\r\nLocation: " + site + "pc-login.html#done\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nContent-Length: 0\r\nConnection: close\r\n\r\n" : "HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
          s.Write(b, 0, b.Length); s.Flush(); if (ok) Shut(m.Groups[2].Value);
        }
      } catch { /* somebody hung up */ }
    }
    static string Line(StreamReader r, int most) { var b = new StringBuilder(); int c; while ((c = r.Read()) >= 0 && c != '\n') { if (b.Length > most) throw new InvalidDataException(); if (c != '\r') b.Append((char)c); } return b.ToString(); }
    static bool Same(string a, string b) { int d = a.Length ^ b.Length; for (int i = 0; i < Math.Min(a.Length, b.Length); i++) d |= a[i] ^ b[i]; return d == 0; }
  }
}
