# Zwierzak Claude: projekt i plan

**Cel:** widzieć bez zaglądania do aplikacji, czy Claude pracuje, skończył, czy na Ciebie czeka.

**Zatwierdzone:** maskotka Claude Code, cztery stany, dymki z nazwą sesji, klik otwiera sesję,
przycisk nowej sesji i zwijania, przeciąganie. Tylko sesje z zakładki Code. Zgody zatwierdza się
w aplikacji. Bez głosu i bez autostartu.

## Podejścia
1. **Odczyt `~/.claude/sessions/*.json` (wybrane).** Aplikacja sama zapisuje tam nazwę i stan.
   Nie zmienia ustawień i nie spowalnia Claude. Minus: format nieudokumentowany.
2. Hooki w `settings.json`. Udokumentowane, ale wymagają zmiany ustawień. Zapas na wypadek,
   gdyby pliki nie pokazywały czekania na użytkownika.
3. Gotowy cudzy projekt. Niesprawdzony kod i brak wszystkich funkcji.

## Części
- `src/sessions.js`: odczyt plików i wyliczenie stanu (bez Electrona, z testami)
- `src/placement.js`: położenie okna na ekranie (bez Electrona, z testami)
- `main.js`, `preload.js`: okno, menu, linki `claude://`
- `ui/index.html`: sam zwierzak, `ui/glass.*`: szyba z sesjami, checklistą i rozmową
- `src/checklist.js`: kroki z zapisu sesji, `src/panel.js`: kiedy szyba jest widoczna
- `src/claude.js`: rozmowa ze zwierzakiem, `src/speech.js` i `ui/sound.js`: mowa na tekst

## Zasady
- Tylko odczyt plików sesji. Do sieci idzie tylko rozmowa ze zwierzakiem, przez program Claude Code.
- Identyfikator sesji musi pasować do `local_<uuid>`, zanim trafi do linku.
- Kolejność sesji: czeka, gotowe, pracuje, bezczynne. Długa lista się przewija.
- „Gotowe” znika po kliknięciu, po wznowieniu pracy albo po 10 minutach.

## Na co uważać (każde ma test)
- plik czytany w trakcie zapisu: zostaje poprzedni stan
- plik po zamkniętym procesie: pomijany
- brak folderu sesji: zwierzak śpi
- nieznany stan z nowszej wersji: traktowany jak bezczynność
- odłączony monitor: zwierzak wraca na widoczny ekran

## Dodane po pierwszej wersji
- Klik w zwierzaka to uderzenie, 5 szybkich uderzeń go ogłusza. Sesje otwiera się tylko na szybie.
- Głaskanie (ruch myszą tam i z powrotem) daje serduszka. Oczy śledzą kursor.
- Lekki rzut: ślizg i odbicie, zwierzak zostaje tam, gdzie się zatrzyma. Mocny rzut
  (`SPLAT` w `ui/throw.js`): pomarańczowa maź na krawędzi zbiera się w malutkiego kraba, który
  idzie krótszą drogą po krawędziach i rogach (`ui/edges.js`), rośnie i zeskakuje na stare miejsce.
- Płynność: przesuwanie okna dawało ok. 32 kl./s, dlatego rzut i kraba rysuje nieruchoma warstwa
  na cały ekran (`ui/stage.*`), widoczna tylko w trakcie. Zmierzone: 3,6 ms na klatkę przy 280 Hz.
- Tańce (`ui/dances.js`): po skończonej pracy i z menu. Uderzenie je przerywa.
- Własne okienko do pisania (`ui/`, `src/ask.js`) otwiera czat albo Code z gotowym tekstem.
  Nie sprawdzono na żywo, czy Claude tylko wpisuje tekst, czy go wysyła. Tekst mieści się do ok. 2000 znaków linku.
- Szyba to osobne okno z rozmyciem Windows (`backgroundMaterial: 'acrylic'`). Musi być nieprzezroczyste
  w Electronie (`transparent: false`), inaczej traci zaokrąglenia i cień.
- Szyba pokazuje się po najechaniu, znika po 450 ms. Zostaje, gdy ktoś pisze, mówi lub czeka na odpowiedź.
  Sesja czekająca na człowieka i świeżo skończona pokazują sam skrót bez najeżdżania.
- Wygląd (unslop): grafit, jeden akcent w kolorze maskotki, postęp jako rząd pikseli, po jednym na krok.
- Checklista pochodzi z `~/.claude/projects/*/<sessionId>.jsonl`. Czytane jest tylko to, co doszło.
- Rozmowa: `claude.exe -p` bez narzędzi, bez ustawień i bez zapisu. Zwierzak loguje się osobno
  (`claude auth login`) i nigdy nie sięga po dane logowania aplikacji. Model wybiera się tylko tutaj,
  bo linki do aplikacji Claude nie mają takiego parametru.
- Mowa: whisper.cpp b5907 i model large-v3-turbo-q5_0 w `speech/` (ok. 550 MB). Liczy na procesorze z niższym
  priorytetem, zdanie zajmuje ok. 3 s. Nagranie nie trafia na dysk ani do sieci.
- Mocny rzut odgrywa się zawsze na monitorze, na którym zwierzak mieszka.
- Sprawdzone na żywo: stan `waiting` pojawia się w plikach, więc hooki nie są potrzebne.
- Program: `budowa/zbuduj.ps1` składa `Zwierzak Claude.exe` w `%USERPROFILE%\Zwierzak Claude` (kopia Electrona,
  kod, mowa, ikona z `budowa/ikona.js`). Po zmianach w kodzie trzeba zamknąć zwierzaka i zbudować ponownie.
- Launcher (`ui/launcher.*`) to ten sam proces co zwierzak. Otwiera go skrót, ponowne uruchomienie albo menu.
  Z `--w-tle` startuje sam zwierzak, tak jak przy starcie Windows (wpis w `HKCU\...\Run`).
- Ustawienia trzyma `src/settings.js` w `ustawienia.json` w danych programu, wspólnie dla launchera i szyby.
- Gry na pełnym ekranie zdejmują oknom "zawsze na wierzchu", dlatego `keepOnTop` sprawdza to co sekundę.
- Listy wyboru to własny element `pick-list` (`ui/pick.*`). Bezczynne sesje bez `promptedAt` są pomijane.
- Po najechaniu widać małe menu: napisz, mów, checklista, zwiń. Nad nim otwiera się tylko wybrany widok
  (`view` w `ui/glass.js`). Strona względem zwierzaka jest wybierana jak dla dużej szyby, więc menu nie przeskakuje.
- Zaokrąglenie 18 px: Windows zaokrągla szkło tylko o 8 px, dlatego rozmycie jest w osobnym oknie (`frost`),
  a karta na wierzchu ma pełną ramkę 3 px (`BEZEL`), która zakrywa jego rogi.
- Zdjęcia: do 5, zmniejszane do 1568 px i zapisywane jako JPEG (`src/images.js`). Zwierzak dostaje je wprost,
  Code jako `file=` w linku, a do czatu jedno zdjęcie idzie przez schowek. Kopie znikają po 7 dniach.
- Instalator dla innych (ok. 4 MB): `budowa/instalator.ps1` składa `instalator/Zwierzak-Claude-Instalator.exe` (C# i WPF z Windows, bez
  dodatkowych narzędzi). Instaluje bez administratora, a model mowy pobiera z przypiętego adresu i sprawdza jego SHA-256.
- Odinstalowanie usuwa tylko pliki z `pliki.txt`. `Odinstaluj.exe` działa z kopii w folderze tymczasowym i na nią nie czeka,
  bo inaczej blokuje własne usunięcie. `/proba` instaluje obok, pod osobną nazwą; `/cicho` działa bez okna.
- Silnik Electron pobiera dopiero instalator, z wydania na GitHubie i z sumą kontrolną z `node_modules/electron/checksums.json`.
  Robi to, zanim cokolwiek zmieni, a przy aktualizacji pomija, gdy wersja silnika jest ta sama (`silnik.txt`).
- Aktualizacje: `src/update.js` pyta GitHub o najnowsze wydanie 15 s po starcie i co 6 godzin (repo: `repo` w `package.json`).
  Po kliknięciu pobiera instalator, porównuje sumę SHA-256 z podaną przez GitHub i uruchamia go z `/aktualizuj`.
- Okno instalatora ma układ z instalatora VoltPatcha: obraz jest paskiem postępu, a linia dzieli szare „przed” od kolorowego „po”.
  Scenę rysuje `budowa/instalator/scena.js` (dwa małe PNG), a zwierzaka i ruch `Okno.cs`. Podgląd ekranów: `instalator.ps1 -Podglad folder`.
- Folder instalacji można zmienić tylko przy pierwszej instalacji. Zawsze powstaje w nim podfolder `Zwierzak Claude`.
- OpenCode (od wersji 2): `src/opencode.js` czyta `~/.local/state/opencode/service*.json`, czyli adres i hasło lokalnej usługi, tak jak jej własne
  okna. Hasło zostaje w pamięci i trafia tylko na adres tego komputera. Co 1,2 s pyta o sesje, zgody i pytania; praca pomocnika
  liczy się do głównej sesji. Wersja 1 nie ma takiej usługi, więc jej sesji nie widać.
- Klik otwiera `opencode://session?id=`, a bez aplikacji OpenCode terminal z `opencode --session`. Pisanie z aplikacją otwiera szkic, a bez
  niej od razu zaczyna sesję w ostatnio używanym folderze.
- Wygląd wybiera `src/look.js`: czekanie, potem praca, potem gotowe. Oba rysunki są w `ui/mascot.js` i mają te same klasy. Drugi to znak
  OpenCode w oryginalnych proporcjach (`packages/identity/mark.svg`) z rękami, nogami i oczami. Nie wolno sugerować, że to produkt Anomaly.
- Automatyczne aktualizacje (`mayInstall` w `src/update.js`): do 2 minut po starcie albo po minucie bez ruchu przy komputerze, nigdy w trakcie
  rozmowy ani przy otwartych ustawieniach. Jedna wersja jest próbowana raz na dobę (`aktualizacja.json` w danych programu).
- O animacjach zwierzaka decyduje ustawienie `motion`, a nie Windows, bo wyłączone animacje systemu blokowały rzucanie.
- Strzałka w menu: `src/recents.js` czyta `claude-code-sessions/*/*/local_*.json` i podręczną listę czatów oraz projektów z IndexedDB
  aplikacji Claude (najwyżej 30 ostatnich czatów, format nieudokumentowany). Tylko odczyt, tylko nazwa, data i identyfikator, tylko
  przy otwartej liście. Gdy aplikacja zmieni format, zostają same sesje Code. Danych logowania zwierzak nie otwiera.
- Głos: `src/tts.js` (Supertonic 3 przez onnxruntime-node) w osobnym procesie `src/voice-worker.js`, który znika po 5 min ciszy.
  Pliki trafiają do `glosy` w danych programu, z sumami w `src/voice.js`. Liczby zamienia na słowa `src/numbers.js`, bo model czytał je źle.
- Odpowiedzi rysuje `ui/rich.js` (elementy strony, nigdy innerHTML). `/usage` ma osobne tłumaczenie z angielskiego tekstu Claude Code.
- Projekt: folder otwiera `claude://code/new?folder=`, a projekt z czatu tylko `claude://claude.ai/project/<id>`, dlatego tekst idzie przez schowek.
