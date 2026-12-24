// Podmienia ikone i nazwe w programie Electron.
using System; using System.IO; using System.Text; using System.ComponentModel; using System.Runtime.InteropServices;
public static class Zasoby {
  delegate bool NameProc(IntPtr m, IntPtr t, IntPtr n, IntPtr p);
  [DllImport("kernel32", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr LoadLibraryEx(string f, IntPtr h, uint flags);
  [DllImport("kernel32")] static extern bool FreeLibrary(IntPtr m);
  [DllImport("kernel32", CharSet = CharSet.Unicode)] static extern bool EnumResourceNames(IntPtr m, IntPtr t, NameProc f, IntPtr p);
  [DllImport("kernel32", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr BeginUpdateResource(string f, bool del);
  [DllImport("kernel32", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool UpdateResource(IntPtr h, IntPtr t, IntPtr n, ushort lang, byte[] d, int len);
  [DllImport("kernel32", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool UpdateResource(IntPtr h, IntPtr t, string n, ushort lang, byte[] d, int len);
  [DllImport("kernel32", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool EndUpdateResource(IntPtr h, bool discard);
  static void Check(bool ok) { if (!ok) throw new Win32Exception(); }
  public static void Ikona(string exe, string ico) {
    IntPtr m = LoadLibraryEx(exe, IntPtr.Zero, 2); Check(m != IntPtr.Zero);
    IntPtr id = IntPtr.Zero; string name = null; bool found = false;
    EnumResourceNames(m, (IntPtr)14, (a, b, n, p) => { found = true; if (((long)n >> 16) == 0) id = n; else name = Marshal.PtrToStringUni(n); return false; }, IntPtr.Zero);
    FreeLibrary(m); if (!found) throw new Exception("brak ikony w programie");
    byte[] f = File.ReadAllBytes(ico); int count = BitConverter.ToUInt16(f, 4);
    byte[] group = new byte[6 + 14 * count]; Array.Copy(f, group, 6);
    IntPtr h = BeginUpdateResource(exe, false); Check(h != IntPtr.Zero);
    for (int i = 0; i < count; i++) {
      int at = 6 + 16 * i, len = BitConverter.ToInt32(f, at + 8), off = BitConverter.ToInt32(f, at + 12);
      byte[] img = new byte[len]; Array.Copy(f, off, img, 0, len);
      Array.Copy(f, at, group, 6 + 14 * i, 12); BitConverter.GetBytes((ushort)(5000 + i)).CopyTo(group, 6 + 14 * i + 12);
      Check(UpdateResource(h, (IntPtr)3, (IntPtr)(5000 + i), 1033, img, len));
    }
    Check(name == null ? UpdateResource(h, (IntPtr)14, id, 1033, group, group.Length) : UpdateResource(h, (IntPtr)14, name, 1033, group, group.Length));
    Check(EndUpdateResource(h, false));
  }
  // Nazwa widoczna w Menedzerze zadan. Obie maja 8 liter, wiec uklad pliku sie nie zmienia.
  public static int Nazwa(string exe) {
    byte[] f = File.ReadAllBytes(exe); int done = 0;
    foreach (string key in new[] { "FileDescription", "ProductName" }) {
      byte[] k = Encoding.Unicode.GetBytes(key + "\0"), old = Encoding.Unicode.GetBytes("Electron\0"), now = Encoding.Unicode.GetBytes("Zwierzak\0");
      for (int i = Array.IndexOf(f, k[0]); i >= 0 && i < f.Length - 80; i = Array.IndexOf(f, k[0], i + 1)) {
        if (!Same(f, i, k)) continue;
        for (int j = i + k.Length; j <= i + k.Length + 2; j += 2) if (Same(f, j, old)) { now.CopyTo(f, j); done++; }
      }
    }
    File.WriteAllBytes(exe, f); return done;
  }
  static bool Same(byte[] f, int at, byte[] what) { for (int i = 0; i < what.Length; i++) if (f[at + i] != what[i]) return false; return true; }
}
