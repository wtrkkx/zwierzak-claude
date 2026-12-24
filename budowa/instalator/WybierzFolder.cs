// Zwykle okno Windows do wyboru folderu.
using System;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;

public static class WybierzFolder {
  [ComImport, Guid("DC1C5A9C-E88A-4DDE-A5A1-60F82A20AEF7")] class Dialog { }
  [ComImport, Guid("42F85136-DB7E-439C-85F1-E4075D135FC8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IFileDialog {
    [PreserveSig] int Show(IntPtr owner);
    void SetFileTypes(uint n, IntPtr types); void SetFileTypeIndex(uint i); void GetFileTypeIndex(out uint i);
    void Advise(IntPtr events, out uint cookie); void Unadvise(uint cookie);
    void SetOptions(uint options); void GetOptions(out uint options);
    void SetDefaultFolder(IShellItem item); void SetFolder(IShellItem item); void GetFolder(out IShellItem item); void GetCurrentSelection(out IShellItem item);
    void SetFileName([MarshalAs(UnmanagedType.LPWStr)] string name); void GetFileName([MarshalAs(UnmanagedType.LPWStr)] out string name);
    void SetTitle([MarshalAs(UnmanagedType.LPWStr)] string title); void SetOkButtonLabel([MarshalAs(UnmanagedType.LPWStr)] string text); void SetFileNameLabel([MarshalAs(UnmanagedType.LPWStr)] string text);
    void GetResult(out IShellItem item);
  }
  [ComImport, Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IShellItem {
    void BindToHandler(IntPtr ctx, ref Guid handler, ref Guid iid, out IntPtr result); void GetParent(out IShellItem parent);
    void GetDisplayName(uint kind, [MarshalAs(UnmanagedType.LPWStr)] out string name);
  }
  // null, gdy ktos anuluje.
  public static string Pokaz(Window owner) {
    var dialog = (IFileDialog)new Dialog(); uint options;
    dialog.GetOptions(out options); dialog.SetOptions(options | 0x20 | 0x40); // tylko foldery, tylko prawdziwe sciezki
    dialog.SetTitle("Gdzie zainstalować zwierzaka"); dialog.SetOkButtonLabel("Wybierz");
    if (dialog.Show(new WindowInteropHelper(owner).Handle) != 0) return null;
    IShellItem item; string path; dialog.GetResult(out item); item.GetDisplayName(0x80058000, out path); return path;
  }
}
