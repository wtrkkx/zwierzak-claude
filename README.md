# Zwierzak Claude

Mała maskotka na pulpit Windows 11. Pokazuje, co robią sesje Claude Code, przekazuje wiadomości, zdjęcia i głos do Claude, tańczy i nie lubi być rzucana.

**[Pobierz instalator](../../releases/latest/download/Zwierzak-Claude-Instalator.exe)** (ok. 4 MB, resztę pobiera podczas instalacji)

![Instalator zwierzaka](docs/instalator.png)

To nieoficjalny program fanowski, niezwiązany z firmą Anthropic. Claude i maskotka Claude Code należą do Anthropic.

## Co potrafi

- Po najechaniu pokazuje małe menu: napisz, mów, checklista, zwiń
- Daje znać, gdy sesja czeka na zgodę albo skończyła
- Rozpoznaje mowę na komputerze, bez wysyłania nagrań (Whisper, pobiera się osobno, ok. 550 MB)
- Sam sprawdza, czy jest nowa wersja, a instaluje ją dopiero po kliknięciu

Potrzebuje aplikacji Claude i własnego konta.

Instalator nie ma podpisu cyfrowego, więc Windows może ostrzec przy pierwszym uruchomieniu. Suma SHA-256 pliku jest widoczna przy każdym wydaniu.

## Dla programistów

```
npm install
npm test
npm start
```

Rozpoznawanie mowy wymaga plików [whisper.cpp](https://github.com/ggml-org/whisper.cpp/releases) w `speech/program/Release` i modelu `ggml-large-v3-turbo-q5_0.bin` jako `speech/model.bin`.

Nowe wydanie: zmień `version` w `package.json`, zapisz zmiany w git i uruchom `budowa/wydaj.ps1`. Opis budowy jest w [docs/projekt.md](docs/projekt.md).
