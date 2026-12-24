# Zwierzak Claude

Mała maskotka na pulpit Windows 11. Pokazuje, co robią sesje Claude Code i OpenCode, przekazuje wiadomości, zdjęcia i głos do Claude, tańczy i nie lubi być rzucana.

**[Pobierz instalator](../../releases/latest/download/Zwierzak-Claude-Instalator.exe)** (ok. 4 MB, resztę pobiera podczas instalacji)

![Instalator zwierzaka](docs/instalator.png)

![Zwierzak z logo OpenCode](docs/opencode.png)

To nieoficjalny program fanowski, niezwiązany z firmami Anthropic i Anomaly ani przez nie wspierany. Claude i maskotka Claude Code należą do Anthropic, a nazwa i logo OpenCode do Anomaly.

## Co potrafi

- Po najechaniu pokazuje małe menu: napisz, mów, checklista, ostatnie sesje
- Gdy pracuje OpenCode (od wersji 2), zamienia się w drugiego zwierzaka z logo OpenCode
- Strzałka pokazuje 5 ostatnich sesji i czatów z aplikacji Claude oraz projekty, a kliknięcie je otwiera. Nazwy czyta z plików aplikacji na tym komputerze i nigdzie ich nie wysyła (czaty i projekty można wyłączyć w ustawieniach)
- Daje znać, gdy sesja czeka na zgodę albo skończyła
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
