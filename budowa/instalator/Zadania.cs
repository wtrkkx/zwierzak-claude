// Cala praca instalatora, bez okien. Nie wymaga uprawnien administratora.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Security.Cryptography;
using System.Threading;
using Microsoft.Win32;

public class Wybor { public bool Pulpit = true, Start, Mowa = true; }
public class BladMowy : Exception { public BladMowy(string m) : base(m) { } }

public static class Zadania {
  public const string Exe = "Zwierzak Claude.exe";
  const string ModelUrl = "https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-large-v3-turbo-q5_0.bin";
  const string ModelSha = "394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2";
  const long ModelBajty = 574041195;
  const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
  const string Lista = "pliki.txt", ListaSilnika = "silnik.txt"; // w drugiej pierwszy wiersz to suma kontrolna
  // Proba instaluje sie obok, pod inna nazwa, i nie rusza prawdziwej instalacji.
  public static bool Proba;
  public static string Nazwa { get { return "Zwierzak Claude" + (Proba ? " proba" : ""); } }
  static string UninstallKey { get { return @"Software\Microsoft\Windows\CurrentVersion\Uninstall\ZwierzakClaude" + (Proba ? "Proba" : ""); } }
  static string Dane { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "zwierzak-claude" + (Proba ? "-proba" : "")); } }
  static string[] Skroty { get { return new[] { Environment.SpecialFolder.DesktopDirectory, Environment.SpecialFolder.Programs }.Select(f => Path.Combine(Environment.GetFolderPath(f), Nazwa + ".lnk")).ToArray(); } }
  static string Model(string folder) { return Path.Combine(folder, @"resources\app\speech\model.bin"); }

  static string Odczyt(string key, string name) { using (var k = Registry.CurrentUser.OpenSubKey(key)) return k == null ? null : k.GetValue(name) as string; }

  // Najpierw miejsce, w ktorym zwierzak juz jest, zeby nie powstaly dwa.
  public static string Folder() {
    var run = Odczyt(RunKey, Nazwa);
    var places = new[] { Odczyt(UninstallKey, "InstallLocation"), run != null && run.StartsWith("\"") ? Path.GetDirectoryName(run.Split('"')[1]) : null };
    foreach (var p in places) if (!string.IsNullOrEmpty(p) && File.Exists(Path.Combine(p, Exe))) return p;
    return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", Nazwa);
  }
  // Numer z package.json zwierzaka, ktory juz tam jest.
  public static Version Zainstalowana(string folder) {
    try { return new Version(System.Text.RegularExpressions.Regex.Match(File.ReadAllText(Path.Combine(folder, @"resources\app\package.json")), "\"version\":\\s*\"(\\d+\\.\\d+\\.\\d+)\"").Groups[1].Value); } catch (Exception) { return null; }
  }
  // Zawsze wlasny podfolder, zeby nie mieszac sie z cudzymi plikami.
  public static string WFolderze(string wybrany) { return string.Equals(Path.GetFileName(wybrany.TrimEnd('\\')), Nazwa, StringComparison.OrdinalIgnoreCase) ? wybrany : Path.Combine(wybrany, Nazwa); }
  static void SprawdzFolder(string folder) {
    if (folder.Length < 3 || folder[1] != ':') throw new IOException("Wybierz folder na dysku tego komputera");
    try {
      bool byl = Directory.Exists(folder); Directory.CreateDirectory(folder);
      var proba = Path.Combine(folder, "proba-zapisu.tmp"); File.WriteAllText(proba, ""); File.Delete(proba);
      if (!byl) Directory.Delete(folder);
    } catch (Exception) { throw new IOException("Nie można zapisywać w tym folderze. Wybierz inny"); }
  }
  public static bool Jest(string folder) { return File.Exists(Path.Combine(folder, Exe)); }
  public static Wybor Obecny(string folder) {
    if (!Jest(folder)) return new Wybor();
    return new Wybor { Pulpit = File.Exists(Skroty[0]), Start = Odczyt(RunKey, Nazwa) != null, Mowa = MaModel(folder) };
  }
  public static bool MaModel(string folder) { var f = new FileInfo(Model(folder)); return f.Exists && f.Length == ModelBajty; }
  public static bool MaVisualC() {
    return new[] { "msvcp140.dll", "vcruntime140.dll", "vcruntime140_1.dll", "vcomp140.dll" }.All(d => File.Exists(Path.Combine(Environment.SystemDirectory, d)));
  }

  static void Zamknij(string folder) {
    var exe = Path.Combine(folder, Exe);
    foreach (var p in Process.GetProcessesByName(Path.GetFileNameWithoutExtension(Exe))) {
      try { if (string.Equals(p.MainModule.FileName, exe, StringComparison.OrdinalIgnoreCase)) { p.Kill(); p.WaitForExit(5000); } } catch { }
    }
    Thread.Sleep(300);
  }

  static string Wewnatrz(string folder, string relative) {
    var root = Path.GetFullPath(folder).TrimEnd('\\') + "\\";
    var full = Path.GetFullPath(Path.Combine(root, relative));
    if (!full.StartsWith(root, StringComparison.OrdinalIgnoreCase)) throw new IOException("Zla sciezka: " + relative);
    return full;
  }

  public static bool MaSilnik(string folder) { return Jest(folder) && Linie(folder, ListaSilnika).FirstOrDefault() == Silnik.Sha; }

  public static void Instaluj(string folder, Wybor w, Action<string, double> postep, CancellationToken stop) {
    bool silnik = !MaSilnik(folder), mowa = w.Mowa && !MaModel(folder);
    SprawdzFolder(folder);
    var disk = new DriveInfo(Path.GetPathRoot(folder));
    if (disk.AvailableFreeSpace < ((silnik ? 600L : 50L) + (mowa ? 600L : 0)) * 1024 * 1024) throw new IOException("Za mało miejsca na dysku " + disk.Name);
    // Pasek dzieli sie mniej wiecej wedlug megabajtow.
    double a = silnik ? 160 : 0, b = silnik ? 60 : 5, c = mowa ? 550 : 0, all = a + b + c;
    var zip = Path.Combine(Path.GetTempPath(), "zwierzak-silnik-" + Guid.NewGuid().ToString("N") + ".zip");
    try {
      // Silnik jest pobrany i sprawdzony, zanim cokolwiek sie zmieni. Przerwanie niczego nie psuje.
      if (silnik) {
        try { Pobierz(Silnik.Url, Silnik.Sha, 0, zip, p => postep("Pobieram program", p * a / all), stop); }
        catch (WebException) { throw new IOException("Nie udało się pobrać programu. Sprawdź internet i spróbuj ponownie"); }
        stop.ThrowIfCancellationRequested();
      }
      postep("Rozpakowuję", a / all);
      Zamknij(folder); Directory.CreateDirectory(folder);
      if (silnik) RozpakujSilnik(folder, zip, p => postep("Rozpakowuję", (a + p * b * 0.9) / all));
      using (var own = Assembly.GetExecutingAssembly().GetManifestResourceStream("paczka.zip")) Rozpakuj(folder, own, Lista, "", n => n, p => postep("Rozpakowuję", (a + b * (0.9 + p * 0.1)) / all));
      if (silnik) {
        var exe = Path.Combine(folder, Exe);
        Ponawiaj(() => Zasoby.Ikona(exe, Path.Combine(folder, @"resources\app\ikona.ico")));
        Ponawiaj(() => Zasoby.Nazwa(exe));
        // Dopiero teraz silnik jest kompletny i nastepna aktualizacja moze go pominac.
        File.WriteAllLines(Path.Combine(folder, ListaSilnika), new[] { Silnik.Sha }.Concat(Linie(folder, ListaSilnika).Skip(1)));
      }
    } finally { try { File.Delete(zip); } catch { } }
    Wpisy(folder, w);
    if (mowa) PobierzMowe(folder, p => postep("Pobieram rozpoznawanie mowy", (a + b + p * c) / all), stop);
    postep("Gotowe", 1);
  }

  static void RozpakujSilnik(string folder, string zip, Action<double> postep) {
    using (var from = File.OpenRead(zip)) Rozpakuj(folder, from, ListaSilnika, "w trakcie", n => {
      if (n == "electron.exe") return Exe;
      if (n == @"resources\default_app.asar") return null;
      if (n.StartsWith(@"locales\") && n != @"locales\pl.pak" && n != @"locales\en-US.pak") return null;
      return n;
    }, postep);
  }

  // Nazwa null pomija plik. Lista ma naglowek, gdy jest niepusty.
  static void Rozpakuj(string folder, Stream stream, string lista, string naglowek, Func<string, string> nazwa, Action<double> postep) {
    using (var zip = new ZipArchive(stream, ZipArchiveMode.Read)) {
      var entries = zip.Entries.Where(e => e.Name != "").Select(e => new { E = e, N = nazwa(e.FullName.Replace('/', '\\')) }).Where(x => x.N != null).ToList();
      // Znikaja pliki poprzedniej wersji, ktorych juz nie ma. Cudzych plikow nie rusza.
      var names = new HashSet<string>(entries.Select(x => x.N), StringComparer.OrdinalIgnoreCase);
      foreach (var old in Linie(folder, lista).Skip(naglowek == "" ? 0 : 1)) if (!names.Contains(old)) File.Delete(Wewnatrz(folder, old));
      File.WriteAllLines(Path.Combine(folder, lista), naglowek == "" ? names : new[] { naglowek }.Concat(names));
      long all = entries.Sum(x => x.E.Length), done = 0; var buffer = new byte[1 << 20];
      foreach (var x in entries) {
        var target = Wewnatrz(folder, x.N);
        Directory.CreateDirectory(Path.GetDirectoryName(target));
        using (var from = x.E.Open()) using (var to = File.Create(target)) {
          int n;
          while ((n = from.Read(buffer, 0, buffer.Length)) > 0) { to.Write(buffer, 0, n); done += n; postep((double)done / all); }
        }
      }
    }
  }
  static string[] Linie(string folder, string lista) { var f = Path.Combine(folder, lista); return File.Exists(f) ? File.ReadAllLines(f).Where(l => l.Trim() != "").ToArray() : new string[0]; }
  // Antywirus potrafi na chwile zajac swiezo zapisany plik.
  static void Ponawiaj(Action a) { for (int i = 0; ; i++) try { a(); return; } catch (Exception) { if (i > 20) throw; Thread.Sleep(150); } }

  // Zapisuje plik tylko wtedy, gdy zgadza sie jego suma kontrolna. Rozmiar 0: wedlug serwera.
  static void Pobierz(string url, string suma, long rozmiar, string target, Action<double> postep, CancellationToken stop) {
    try {
      ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
      var request = (HttpWebRequest)WebRequest.Create(url);
      request.UserAgent = "instalator"; request.Timeout = 30000; request.ReadWriteTimeout = 30000;
      using (var sha = SHA256.Create()) {
        using (stop.Register(request.Abort)) using (var response = request.GetResponse()) using (var from = response.GetResponseStream()) using (var to = File.Create(target)) {
          if (rozmiar == 0) rozmiar = Math.Max(1, response.ContentLength);
          var buffer = new byte[1 << 18]; long done = 0; int n;
          while ((n = from.Read(buffer, 0, buffer.Length)) > 0) {
            stop.ThrowIfCancellationRequested();
            if ((done += n) > rozmiar) break;
            to.Write(buffer, 0, n); sha.TransformBlock(buffer, 0, n, null, 0); postep((double)done / rozmiar);
          }
        }
        sha.TransformFinalBlock(new byte[0], 0, 0);
        if (BitConverter.ToString(sha.Hash).Replace("-", "").ToLowerInvariant() != suma) throw new InvalidDataException("Pobrany plik jest uszkodzony. Spróbuj ponownie");
      }
    } catch (Exception e) {
      try { File.Delete(target); } catch { }
      if (stop.IsCancellationRequested) throw new OperationCanceledException();
      if (e is IOException && !(e is InvalidDataException)) throw new WebException(e.Message);
      throw;
    }
  }

  public static void PobierzMowe(string folder, Action<double> postep, CancellationToken stop) {
    var target = Model(folder); var part = target + ".part";
    try {
      Pobierz(ModelUrl, ModelSha, ModelBajty, part, postep, stop);
      if (File.Exists(target)) File.Delete(target);
      File.Move(part, target);
    }
    catch (OperationCanceledException) { throw new BladMowy("Przerwano pobieranie mowy"); }
    catch (InvalidDataException) { throw new BladMowy("Pobrany plik mowy jest uszkodzony"); }
    catch (Exception) { throw new BladMowy("Nie udało się pobrać mowy"); }
  }

  static void Skrot(string link, string folder) {
    dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
    dynamic s = shell.CreateShortcut(link);
    s.TargetPath = Path.Combine(folder, Exe); s.WorkingDirectory = folder; s.Description = "Zwierzak Claude i jego ustawienia"; s.Save();
  }
  static bool SkrotTutaj(string link, string folder) {
    if (!File.Exists(link)) return false;
    dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
    return string.Equals((string)shell.CreateShortcut(link).TargetPath, Path.Combine(folder, Exe), StringComparison.OrdinalIgnoreCase);
  }

  static void Wpisy(string folder, Wybor w) {
    if (w.Pulpit) Skrot(Skroty[0], folder); else if (SkrotTutaj(Skroty[0], folder)) File.Delete(Skroty[0]);
    Skrot(Skroty[1], folder);
    using (var run = Registry.CurrentUser.CreateSubKey(RunKey)) {
      if (w.Start) run.SetValue(Nazwa, "\"" + Path.Combine(folder, Exe) + "\" --w-tle"); else run.DeleteValue(Nazwa, false);
    }
    var un = "\"" + Path.Combine(folder, "Odinstaluj.exe") + "\"" + (Proba ? " /proba" : "");
    using (var k = Registry.CurrentUser.CreateSubKey(UninstallKey)) {
      k.SetValue("DisplayName", Nazwa); k.SetValue("DisplayVersion", Silnik.Wersja); k.SetValue("Publisher", "Program fanowski");
      k.SetValue("DisplayIcon", Path.Combine(folder, Exe)); k.SetValue("InstallLocation", folder);
      k.SetValue("UninstallString", un); k.SetValue("QuietUninstallString", un + " /cicho");
      k.SetValue("NoModify", 1); k.SetValue("NoRepair", 1); k.SetValue("EstimatedSize", (int)((w.Mowa ? 900L : 350L) * 1024));
    }
  }

  public static void Odinstaluj(string folder, bool dane, Action<string, double> postep) {
    if (!File.Exists(Path.Combine(folder, Lista)) && !File.Exists(Path.Combine(folder, ListaSilnika))) throw new IOException("W tym folderze nie ma zwierzaka");
    Zamknij(folder);
    foreach (var link in Skroty) if (SkrotTutaj(link, folder)) File.Delete(link);
    using (var run = Registry.CurrentUser.CreateSubKey(RunKey)) {
      var v = run.GetValue(Nazwa) as string;
      if (v != null && v.IndexOf(Path.Combine(folder, Exe), StringComparison.OrdinalIgnoreCase) >= 0) run.DeleteValue(Nazwa, false);
    }
    // Usuwa tylko to, co zainstalowal. Reszta plikow w folderze zostaje.
    // Odinstaluj.exe i lista znikaja na koncu, zeby po bledzie dalo sie sprobowac ponownie.
    var files = Linie(folder, ListaSilnika).Skip(1).Concat(Linie(folder, Lista)).Concat(new[] { @"resources\app\speech\model.bin", @"resources\app\speech\model.bin.part" }).OrderBy(f => f.Equals("Odinstaluj.exe", StringComparison.OrdinalIgnoreCase)).ToArray();
    for (int i = 0; i < files.Length; i++) { Kasuj(Wewnatrz(folder, files[i])); postep("Usuwam", (double)(i + 1) / files.Length); }
    Kasuj(Path.Combine(folder, ListaSilnika)); Kasuj(Path.Combine(folder, Lista));
    foreach (var d in Directory.GetDirectories(folder, "*", SearchOption.AllDirectories).OrderByDescending(d => d.Length).Concat(new[] { folder })) if (!Directory.EnumerateFileSystemEntries(d).Any()) Directory.Delete(d);
    // Glosy to ok. 400 MB, wiec znikaja zawsze, nawet gdy ustawienia zostaja.
    var glosy = Path.Combine(Dane, "glosy"); if (Directory.Exists(glosy)) Directory.Delete(glosy, true);
    if (dane && Directory.Exists(Dane)) Directory.Delete(Dane, true);
    Registry.CurrentUser.DeleteSubKeyTree(UninstallKey, false);
  }
  static void Kasuj(string file) {
    for (int i = 0; ; i++) try { if (File.Exists(file)) { File.SetAttributes(file, FileAttributes.Normal); File.Delete(file); } return; } catch (Exception) { if (i > 20) throw; Thread.Sleep(150); }
  }
}
