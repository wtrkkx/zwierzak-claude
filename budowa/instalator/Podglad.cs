#if PODGLAD
// Zapisuje kazda strone okna do PNG, bez pokazywania czegokolwiek na ekranie.
using System;
using System.IO;
using System.Threading;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
public static class Podglad {
  public static int Zapisz(string dir, bool usuwa) {
    new Application();
    Action<string, Action<Okno>, bool> strona = (n, f, u) => {
      var o = new Okno(@"C:\Programy\Zwierzak Claude", u); f(o);
      var frame = new DispatcherFrame(); var t = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(1500) }; t.Tick += (s, e) => { t.Stop(); frame.Continue = false; }; t.Start(); Dispatcher.PushFrame(frame);
      var c = (FrameworkElement)o.W.Content; var size = new Size(832, 592); c.Measure(size); c.Arrange(new Rect(size)); c.UpdateLayout();
      var b = new RenderTargetBitmap(832, 592, 96, 96, PixelFormats.Pbgra32); b.Render(c);
      var p = new PngBitmapEncoder(); p.Frames.Add(BitmapFrame.Create(b)); using (var s = File.Create(Path.Combine(dir, n + ".png"))) p.Save(s);
    };
    strona("i-start", o => { }, false);
    strona("i-praca", o => { o.StronaPraca("Instaluję zwierzaka"); o.Postep("Pobieram rozpoznawanie mowy", 0.62); }, false);
    strona("i-gotowe", o => { o.StronaPraca(""); o.StronaGotowe(); }, false);
    strona("i-blad", o => o.StronaBlad(new BladMowy("Nie udało się pobrać mowy")), false);
    strona("i-folder", o => o.StronaStart("Nie można zapisywać w tym folderze. Wybierz inny"), false);
    strona("i-usun", o => { }, true);
    return 0;
  }
}
#endif
