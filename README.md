# Zwierzak Claude

Mała maskotka na pulpit Windows 11. Pokazuje, co robią sesje Claude Code i OpenCode, przekazuje wiadomości, zdjęcia i głos do Claude, tańczy i nie lubi być rzucana.

**[Pobierz instalator](../../releases/latest/download/Zwierzak-Claude-Instalator.exe)** (ok. 15 MB, resztę pobiera podczas instalacji)

![Instalator zwierzaka](docs/instalator.png)

![Zwierzak z logo OpenCode](docs/opencode.png)

To nieoficjalny program fanowski, niezwiązany z firmami Anthropic i Anomaly ani przez nie wspierany. Claude i maskotka Claude Code należą do Anthropic, a nazwa i logo OpenCode do Anomaly.

## Co potrafi

- Po najechaniu pokazuje małe menu: napisz, mów, checklista, ostatnie sesje
- Gdy pracuje OpenCode (od wersji 2), zamienia się w drugiego zwierzaka z logo OpenCode
- Strzałka pokazuje 5 ostatnich sesji i czatów z aplikacji Claude oraz projekty, a kliknięcie je otwiera. Nad listą jest wyszukiwarka wszystkich sesji Code oraz czatów i projektów, które aplikacja trzyma na dysku (zwykle 30 ostatnich czatów). Nazwy czyta z plików aplikacji na tym komputerze i nigdzie ich nie wysyła (czaty i projekty można wyłączyć w ustawieniach)
- Daje znać, gdy sesja czeka na zgodę albo skończyła
- Odpowiada na modelach Opus 5.6, Sonnet 5.6, Haiku 5.5 i Fable 5.2 z wybranym wysiłkiem, a plany, porównania i `/usage` pokazuje jako checklisty, tabele i paski
- Wysyła wiadomość do wybranego folderu (nowa sesja Code) albo projektu z czatu (tekst czeka w schowku, bo link do projektu go nie przyjmuje)
- Czyta odpowiedzi jednym z 10 głosów [Supertonic 3](https://huggingface.co/supertone-oss-archive/supertonic-3), które działają na komputerze (pobierane w ustawieniach, ok. 400 MB, licencja OpenRAIL-M z ograniczeniami użycia)
- Rozpoznaje mowę na komputerze, bez wysyłania nagrań (Whisper, pobiera się osobno, ok. 550 MB)
- Sam się aktualizuje, gdy nikt nie używa komputera (można to wyłączyć w ustawieniach)

Do rozmowy potrzebuje aplikacji Claude i własnego konta.

Instalator nie ma podpisu cyfrowego, więc Windows może ostrzec przy pierwszym uruchomieniu. Suma SHA-256 pliku jest widoczna przy każdym wydaniu.

## Dla programistów

```
npm install
npm test
npm start
```

Rozpoznawanie mowy wymaga plików [whisper.cpp](https://github.com/ggml-org/whisper.cpp/releases) w `speech/program/Release` i modelu `ggml-large-v3-turbo-q5_0.bin` jako `speech/model.bin`.

Nowe wydanie: zmień `version` w `package.json`, zapisz zmiany w git i uruchom `budowa/wydaj.ps1`. Opis budowy jest w [docs/projekt.md](docs/projekt.md).
