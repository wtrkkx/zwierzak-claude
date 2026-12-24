using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using System.Windows.Threading;
[assembly: AssemblyTitle("Zwierzak Claude")]
[assembly: AssemblyProduct("Zwierzak Claude")]

// Uklad z instalatora VoltPatcha. Obraz jest paskiem postepu: zwierzak idzie po biurku i ciagnie za soba kolor.
public class Okno {
  const double P = 8, Szer = 800, Wys = 344, Podloga = 328, Spoczynek = 0.34;
  public readonly Window W;
  string folder; readonly bool usuwa;
  readonly Canvas postac = new Canvas();
  readonly List<Rectangle> nogiA = new List<Rectangle>(), nogiB = new List<Rectangle>(), oczy = new List<Rectangle>();
  readonly DispatcherTimer zegar = new DispatcherTimer(DispatcherPriority.Render) { Interval = TimeSpan.FromMilliseconds(25) };
  readonly Stopwatch czas = Stopwatch.StartNew();
  // Miejsce linii miedzy szarym i kolorem, od 0 do 1.
  double cel, teraz; bool praca, pobiera, radosc;
  Wybor wybor; CancellationTokenSource stop;
  Action glowny = delegate { }, drugi = delegate { }, oFolder = delegate { };

  T F<T>(string name) where T : class { return W.FindName(name) as T; }
  void Widac(string name, bool on) { F<UIElement>(name).Visibility = on ? Visibility.Visible : Visibility.Collapsed; }
  bool Zaznaczone(string name) { return F<CheckBox>(name).IsChecked == true; }
  static Stream Zasob(string name) { return Assembly.GetExecutingAssembly().GetManifestResourceStream(name); }
  static BitmapFrame Obrazek(string name) { using (var s = Zasob(name)) return BitmapFrame.Create(s, BitmapCreateOptions.None, BitmapCacheOption.OnLoad); }

  public Okno(string folder, bool usuwa) {
    this.folder = folder; this.usuwa = usuwa;
    using (var s = Zasob("okno.xaml")) W = (Window)XamlReader.Load(s);
    W.Title = usuwa ? "Usuwanie zwierzaka" : "Instalacja zwierzaka";
    F<Image>("Szara").Source = Obrazek("scena-szara.png"); F<Image>("Kolor").Source = Obrazek("scena.png");
    Rysuj();
    W.MouseLeftButtonDown += (s, e) => { if (e.ButtonState == MouseButtonState.Pressed) W.DragMove(); };
    W.KeyDown += (s, e) => { if (e.Key == Key.Escape) W.Close(); };
    F<Button>("Glowny").Click += (s, e) => glowny();
    F<Button>("Drugi").Click += (s, e) => drugi();
    F<Button>("FolderPrzycisk").Click += (s, e) => oFolder();
    F<Button>("Minimalizuj").Click += (s, e) => W.WindowState = WindowState.Minimized;
    F<Button>("Zamknij").Click += (s, e) => W.Close();
    F<Button>("VisualCLink").Click += (s, e) => Process.Start("https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist");
    F<CheckBox>("Mowa").Click += (s, e) => PokazVisualC();
    W.Closing += (s, e) => { if (!praca) return; e.Cancel = true; if (pobiera) stop.Cancel(); };
    W.Closed += (s, e) => zegar.Stop();
    cel = teraz = usuwa ? 1 : Spoczynek;
    if (usuwa) StronaUsun(); else StronaStart();
    zegar.Tick += (s, e) => Ruch(); zegar.Start(); Ruch();
  }

  Rectangle Klocek(double x, double y, double w, double h, string color) {
    var r = new Rectangle { Width = w * P, Height = h * P, Fill = (Brush)new BrushConverter().ConvertFromString(color) };
    Canvas.SetLeft(r, x * P); Canvas.SetTop(r, y * P); postac.Children.Add(r); return r;
  }
  void Rysuj() {
    foreach (var x in new[] { 3, 10 }) nogiA.Add(Klocek(x, 8, 1, 2, "#D97757"));
    foreach (var x in new[] { 5, 12 }) nogiB.Add(Klocek(x, 8, 1, 2, "#D97757"));
    Klocek(2, 0, 12, 8, "#D97757"); Klocek(0, 4, 2, 2, "#D97757"); Klocek(14, 4, 2, 2, "#D97757");
    foreach (var x in new[] { 4, 11 }) oczy.Add(Klocek(x, 2, 1, 2, "#141414"));
    F<Canvas>("Scena").Children.Add(postac);
  }
  void Ruch() {
    // Linia to postep, wiec rusza sie tez przy wylaczonych animacjach. Reszta wtedy stoi.
    bool spokoj = !SystemParameters.ClientAreaAnimation;
    long ms = czas.ElapsedMilliseconds;
    double left = cel - teraz;
    double step = Math.Max(Math.Abs(left) * 0.1, 0.005);
    teraz = Math.Abs(left) <= step ? cel : teraz + Math.Sign(left) * step;
    double x = Math.Round(teraz * Szer);
    F<Image>("Kolor").Clip = new RectangleGeometry(new Rect(0, 0, x, Wys));
    var linia = F<Rectangle>("Linia"); linia.Margin = new Thickness(x - 1, 0, 0, 0); linia.Visibility = teraz > 0 && teraz < 1 ? Visibility.Visible : Visibility.Hidden;
    bool idzie = !spokoj && (praca || teraz != cel); int krok = (int)(ms / 130) % 2;
    Canvas.SetLeft(postac, Math.Min(x - 16 * P, Szer - 20 * P));
    Canvas.SetTop(postac, Podloga - 10 * P - (radosc && !spokoj && ms % 700 < 300 ? P : 0));
    foreach (var n in nogiA) Canvas.SetTop(n, (8 - (idzie && krok == 0 ? 1 : 0)) * P);
    foreach (var n in nogiB) Canvas.SetTop(n, (8 - (idzie && krok == 1 ? 1 : 0)) * P);
    bool mruga = !spokoj && ms % 4000 < 160;
    foreach (var o in oczy) { o.Height = (mruga || radosc ? 0.5 : 2) * P; Canvas.SetTop(o, (mruga || radosc ? 3 : 2) * P); }
  }

  void Strona(string title, string text, string main, Action onMain, string second = null, Action onSecond = null, bool blad = false) {
    F<TextBlock>("Tytul").Text = title; F<TextBlock>("Opis").Text = text;
    F<TextBlock>("Opis").Foreground = new SolidColorBrush(blad ? Color.FromRgb(0xF0, 0x8B, 0x86) : Color.FromRgb(0xBD, 0xBD, 0xBD));
    glowny = onMain ?? delegate { }; drugi = onSecond ?? delegate { };
    Widac("Glowny", main != null); Widac("Drugi", second != null);
    F<Button>("Glowny").Content = main; F<Button>("Drugi").Content = second;
    DockPanel.SetDock(F<Button>("Drugi"), main == null ? Dock.Right : Dock.Left); F<Button>("Drugi").Margin = new Thickness(0, 0, main == null ? 0 : 8, 0);
    foreach (var n in new[] { "Opcje", "Gdzie", "VisualC" }) Widac(n, false);
    F<Button>("Zamknij").IsEnabled = true;
    if (main != null) F<Button>("Glowny").Focus();
  }
  void Gdzie(string button, Action onClick) {
    Widac("Gdzie", true); F<TextBlock>("FolderNapis").Text = folder; F<TextBlock>("FolderNapis").ToolTip = folder;
    Widac("FolderPrzycisk", button != null); F<Button>("FolderPrzycisk").Content = button; oFolder = onClick ?? delegate { };
  }
  void Opcje(params string[] shown) { Widac("Opcje", true); foreach (var n in new[] { "Pulpit", "Start", "Mowa", "Dane" }) Widac(n, shown.Contains(n)); }
  void PokazVisualC() { Widac("VisualC", Zaznaczone("Mowa") && !Zadania.MaVisualC()); }

  public void StronaStart(string blad = null) {
    bool jest = Zadania.Jest(folder); var w = wybor ?? Zadania.Obecny(folder);
    Version stara = jest ? Zadania.Zainstalowana(folder) : null, nowa = new Version(Silnik.Wersja);
    string pobierze = Zadania.MaSilnik(folder) ? "" : ". Pobierze ok. 150 MB";
    string title, text, main;
    if (!jest) { title = "Zainstaluj zwierzaka"; main = "Zainstaluj"; text = "Wersja " + nowa + pobierze + ", bez zgody administratora. Nieoficjalny program fanowski, potrzebuje Windows 11 i aplikacji Claude"; }
    else if (stara == nowa) { title = "Zwierzak jest już zainstalowany"; main = "Zainstaluj ponownie"; text = "Wersja " + nowa + pobierze + ". Ponowna instalacja naprawi pliki i skróty, a ustawienia zostaną"; }
    else if (stara != null && stara > nowa) { title = "Masz nowszego zwierzaka"; main = "Wróć do " + nowa; text = "Zainstalowana jest wersja " + stara + ", a ten plik ma " + nowa + pobierze; }
    else { title = "Zaktualizuj zwierzaka"; main = "Zaktualizuj"; text = (stara == null ? "Do wersji " : "Z wersji " + stara + " do ") + nowa + pobierze + ". Ustawienia zostaną"; }
    Strona(title, blad ?? text, main, Zacznij, blad: blad != null);
    Opcje("Pulpit", "Start", "Mowa");
    F<CheckBox>("Pulpit").IsChecked = w.Pulpit; F<CheckBox>("Start").IsChecked = w.Start; F<CheckBox>("Mowa").IsChecked = w.Mowa;
    bool maModel = Zadania.MaModel(folder); F<CheckBox>("Mowa").IsEnabled = !maModel;
    F<System.Windows.Documents.Run>("MowaOpis").Text = maModel ? "gotowe" : "550 MB";
    Gdzie(jest ? null : "Zmień folder", Folder);
    PokazVisualC();
  }
  Wybor Wybrane() { return new Wybor { Pulpit = Zaznaczone("Pulpit"), Start = Zaznaczone("Start"), Mowa = Zaznaczone("Mowa") }; }
  void Folder() {
    var next = WybierzFolder.Pokaz(W); if (next == null) return;
    wybor = Wybrane(); folder = Zadania.WFolderze(next); StronaStart(); F<Button>("FolderPrzycisk").Focus();
  }
  public void StronaUsun(string blad = null) {
    Strona("Usunąć zwierzaka?", blad ?? "Znikną też skróty i start razem z Windows", "Usuń", Usun, "Zostaw", () => W.Close(), blad != null);
    Opcje("Dane"); Gdzie(null, null);
  }
  public void StronaPraca(string title) {
    praca = true; radosc = false; pobiera = false;
    Strona(title, "", null, null, null, () => W.Close()); F<Button>("Drugi").Content = "Przerwij"; F<Button>("Zamknij").IsEnabled = false;
    W.TaskbarItemInfo = new System.Windows.Shell.TaskbarItemInfo { ProgressState = System.Windows.Shell.TaskbarItemProgressState.Normal };
  }
  public void Postep(string text, double p) {
    F<TextBlock>("Opis").Text = text + ", " + Math.Floor(p * 100) + "%";
    cel = usuwa ? 1 - p : Spoczynek + (1 - Spoczynek) * p;
    pobiera = text.StartsWith("Pobieram"); Widac("Drugi", pobiera); F<Button>("Zamknij").IsEnabled = pobiera;
    if (W.TaskbarItemInfo != null) W.TaskbarItemInfo.ProgressValue = p;
  }
  void Koniec(double linia) { praca = false; stop = null; cel = linia; if (W.TaskbarItemInfo != null) W.TaskbarItemInfo.ProgressState = System.Windows.Shell.TaskbarItemProgressState.None; }
  public void StronaGotowe() {
    Koniec(usuwa ? 0 : 1); radosc = !usuwa;
    if (usuwa) { Strona("Zwierzak usunięty", Zaznaczone("Dane") ? "Ustawienia też" : "Ustawienia czekają, gdyby wrócił", "Zamknij", () => W.Close()); return; }
    Strona("Zwierzak jest gotowy", "Najedź na niego, żeby zobaczyć menu. Żeby sam odpowiadał, zaloguj go w ustawieniach", "Uruchom zwierzaka",
      () => { Process.Start(new ProcessStartInfo(System.IO.Path.Combine(folder, Zadania.Exe)) { WorkingDirectory = folder, UseShellExecute = true }); W.Close(); }, "Zamknij", () => W.Close());
    Gdzie("Otwórz folder", () => Process.Start(new ProcessStartInfo(folder) { UseShellExecute = true }));
  }
  public void StronaBlad(Exception e) {
    if (e is BladMowy) {
      Koniec(teraz);
      Strona(e.Message, "Sam zwierzak jest zainstalowany i działa. Sprawdź internet i spróbuj ponownie albo dokończ bez mowy", "Spróbuj ponownie", Mowa, "Bez mowy", StronaGotowe);
      return;
    }
    Koniec(usuwa ? 1 : Spoczynek);
    if (e is OperationCanceledException) StronaStart(); // nic sie jeszcze nie zmienilo
    else if (usuwa) StronaUsun(e.Message); else StronaStart(e.Message);
  }

  void Pracuj(string title, Action<Action<string, double>, CancellationToken> job) {
    StronaPraca(title); stop = new CancellationTokenSource(); var token = stop.Token;
    long last = 0;
    Action<string, double> report = (t, p) => { long now = Environment.TickCount; if (p < 1 && now - Interlocked.Read(ref last) < 80) return; Interlocked.Exchange(ref last, now); W.Dispatcher.BeginInvoke((Action)(() => { if (praca) Postep(t, p); })); };
    Task.Run(() => job(report, token)).ContinueWith(t => W.Dispatcher.Invoke((Action)(() => { if (t.IsFaulted) StronaBlad(t.Exception.InnerException); else StronaGotowe(); })));
  }
  void Zacznij() {
    var w = wybor = Wybrane(); string title = Zadania.Jest(folder) ? "Aktualizuję zwierzaka" : "Instaluję zwierzaka";
    Pracuj(title, (r, t) => Zadania.Instaluj(folder, w, r, t));
  }
  void Mowa() { Pracuj("Dodaję mowę", (r, t) => Zadania.PobierzMowe(folder, p => r("Pobieram rozpoznawanie mowy", p), t)); }
  void Usun() { bool dane = Zaznaczone("Dane"); Pracuj("Usuwam zwierzaka", (r, t) => Zadania.Odinstaluj(folder, dane, r)); }
}

public static class Program {
  [STAThread] public static int Main(string[] args) {
    Func<string, bool> ma = a => args.Contains(a, StringComparer.OrdinalIgnoreCase);
    Zadania.Proba = ma("/proba"); bool cicho = ma("/cicho");
    bool usuwa = !Assembly.GetExecutingAssembly().GetManifestResourceNames().Contains("paczka.zip");
    var self = Assembly.GetExecutingAssembly().Location; string folder = usuwa ? System.IO.Path.GetDirectoryName(self) : Zadania.Folder();
    var gdzie = args.FirstOrDefault(a => a.StartsWith("/z=", StringComparison.OrdinalIgnoreCase));
#if PODGLAD
    return Podglad.Zapisz(args[0], usuwa);
#else
    if (usuwa) {
      if (gdzie == null) {
        // Nie moze skasowac pliku, ktory wlasnie dziala, dlatego pracuje z kopii w folderze tymczasowym.
        var temp = System.IO.Path.Combine(System.IO.Path.GetTempPath(), "zwierzak-odinstaluj-" + Guid.NewGuid().ToString("N")); Directory.CreateDirectory(temp);
        var copy = System.IO.Path.Combine(temp, "Odinstaluj.exe"); File.Copy(self, copy);
        // Nie czeka na kopie: dopoki ten proces dziala, jego pliku nie da sie usunac.
        Process.Start(new ProcessStartInfo(copy, "\"/z=" + folder + "\" " + string.Join(" ", args)) { UseShellExecute = false, WorkingDirectory = temp });
        return 0;
      }
      folder = gdzie.Substring(3);
    }
    if (ma("/aktualizuj") && !usuwa) {
      // Wywoluje to dzialajacy zwierzak. Opcje zostaja takie, jakie sa, a zwierzak wraca bez okna ustawien.
      if (gdzie != null) folder = gdzie.Substring(3);
      if (!Zadania.Jest(folder)) return 1;
      try { Zadania.Instaluj(folder, Zadania.Obecny(folder), delegate { }, CancellationToken.None); return 0; }
      catch (Exception) { return 1; }
      finally { if (Zadania.Jest(folder)) Process.Start(new ProcessStartInfo(System.IO.Path.Combine(folder, Zadania.Exe), "--w-tle") { WorkingDirectory = folder, UseShellExecute = false }); }
    }
    if (cicho) {
      try {
        if (usuwa) Zadania.Odinstaluj(folder, ma("/z-danymi"), delegate { });
        else Zadania.Instaluj(folder, new Wybor { Pulpit = !ma("/bez-skrotu"), Start = ma("/z-windows"), Mowa = !ma("/bez-mowy") }, delegate { }, CancellationToken.None);
        return 0;
      } catch (Exception e) { Console.Error.WriteLine(e.Message); return 1; }
    }
    using (var one = new Mutex(false, "ZwierzakClaudeInstalator")) {
      if (!one.WaitOne(0)) return 0;
      new Application().Run(new Okno(folder, usuwa).W);
      return 0;
    }
#endif
  }
}
