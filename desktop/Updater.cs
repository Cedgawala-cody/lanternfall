// Updater.cs - keeps the game files in this app the same as the newest game. It compares a list of fingerprints and fetches
// only what changed. Everything is fetched and checked first, and only then put in place. Without internet the files stay as they are.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace LanternfallPC {
  static class Updater {
    public static string Print(byte[] b) { using (var h = SHA256.Create()) return string.Concat(h.ComputeHash(b).Select(x => x.ToString("x2"))); }
    /// <summary>A path from the list may only point to a file inside the game folder.</summary>
    public static bool Safe(string p) => !string.IsNullOrEmpty(p) && p.Length < 200 && p.All(c => c < 128 && (char.IsLetterOrDigit(c) || "/._-".IndexOf(c) >= 0)) && !p.Split('/').Any(x => x == "" || x == "." || x == "..");

    /// <summary>Returns how many files were renewed.</summary>
    public static async Task<int> Run(string site, string game, Action<string> say) {
      ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12; ServicePointManager.DefaultConnectionLimit = 12;
      using (var net = new HttpClient { Timeout = TimeSpan.FromSeconds(60) }) {
        string text;
        using (var soon = new CancellationTokenSource(8000))
        using (var r = await net.GetAsync(site + "pc-files.json?t=" + DateTime.UtcNow.Ticks, soon.Token)) { r.EnsureSuccessStatusCode(); text = await r.Content.ReadAsStringAsync(); }
        var list = new JavaScriptSerializer { MaxJsonLength = 1 << 24 }.Deserialize<Dictionary<string, string>>(text);
        if (list.Count < 20 || !list.Keys.All(Safe)) throw new InvalidDataException("The list of files is not right");
        var old = await Task.Run(() => list.Where(f => { var at = Path.Combine(game, f.Key); return !File.Exists(at) || Print(File.ReadAllBytes(at)) != f.Value; }).ToList());
        if (old.Count == 0) return 0;
        var fresh = new Dictionary<string, byte[]>(); int done = 0; var room = new SemaphoreSlim(8);
        await Task.WhenAll(old.Select(async f => {
          await room.WaitAsync();
          try {
            var b = await net.GetByteArrayAsync(site + f.Key + "?h=" + f.Value.Substring(0, 12)); if (Print(b) != f.Value) throw new InvalidDataException("Not ready yet: " + f.Key);
            lock (fresh) { fresh[f.Key] = b; done++; say("Updating the game, " + done + " of " + old.Count); }
          } finally { room.Release(); }
        }));
        foreach (var f in fresh) { var at = Path.Combine(game, f.Key); Directory.CreateDirectory(Path.GetDirectoryName(at)); File.WriteAllBytes(at, f.Value); }      // a half-written file shows at the next start, and is fetched again
        return fresh.Count;
      }
    }
  }
}
