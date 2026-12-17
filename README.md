<p align="center"><img src="assets/logo.jpg" alt="PM MIKER STUDIO" width="560"></p>

# MÓJ GARAŻ – elektroniczny dziennik serwisowy pojazdów

Aplikacja do prowadzenia historii serwisowej samochodów: pojazdy, naprawy i wymiany, przypomnienia o terminach, analiza kosztów oraz eksport do **PDF, PNG, XLSX i CSV**.
Działa **w 100% offline**, bez kont, serwerów i abonamentów. Autor: **PM MIKER STUDIO** – *Pomysły zmieniam w kod*.

**▶ Uruchom online:** https://pmtestertbg-gif.github.io/MojGarazPMStudio/
(adres zadziała po włączeniu GitHub Pages – patrz niżej)

## Funkcje
- **Pojazdy** – dowolna liczba aut: marka, model, rok, silnik, pojemność, moc, paliwo, nr rejestracyjny, VIN, przebieg, data zakupu, zdjęcie, notatki.
- **Historia napraw** – 22 kategorie, części, producent, nr katalogowy, ilość, cena, robocizna, łączny koszt, garaż/warsztat, opis, zdjęcia i faktury (PDF/zdjęcie).
- **Przypomnienia** – interwały km i/lub miesięcy ustawiane dla każdego auta, ręczne terminy, statusy *OK / zbliża się termin / po terminie*.
- **Pulpit** i **analiza kosztów** – wykresy wg kategorii, miesięcy, lat, części vs robocizna, porównanie pojazdów.
- **Terminy formalne** – badanie techniczne, OC, AC/Assistance, legalizacja butli LPG i własne terminy; odliczanie dni na pulpicie, ostrzeżenia, odnawianie z historią okresów i kosztów.
- **Dodawanie auta ze zdjęcia dowodu rejestracyjnego** – odczyt pól A, B, D.1, D.3, E, P.1–P.3 i roku produkcji; wszystko do sprawdzenia i poprawienia przed zapisem.
- **Wpis serwisowy ze zdjęcia paragonu / faktury** – wybierasz auto, robisz zdjęcie, aplikacja odczytuje datę, pozycje, ceny i sumę; możesz poprawić błędny odczyt, zapisać jako osobne wpisy lub jeden wpis, zdjęcie paragonu dołącza się jako dokument.
  Odczyt (OCR) działa **na urządzeniu** (Tesseract.js) – zdjęcia nie są nigdzie wysyłane. Za pierwszym razem pobiera ok. 7 MB, potem działa także offline. Nie działa w pliku otwartym z dysku – tylko online / w aplikacji z ekranu początkowego.
- **Statystyki odwiedzin** (GoatCounter, opcjonalne) – kod wpisujesz w `js/config.js`.
- **Prognoza wymian** – na podstawie średniego przebiegu (km/mies.) aplikacja przewiduje, kiedy auto osiągnie przebieg kolejnej wymiany.
- **Import historii z Excela/CSV** – automatyczne rozpoznawanie kolumn, podgląd, pomijanie duplikatów, cofnięcie importu; gotowy szablon XLSX.
- **Wyszukiwanie i filtry** – część, kategoria, data, przebieg, miejsce.
- **Eksport** – książka serwisowa PDF, grafika PNG wybranego okresu, XLSX (podsumowanie + arkusz na auto, z formułami), CSV.
- **Kopia zapasowa** całej bazy (.json) i przywracanie (zastąp lub scal).
- Ciemny / jasny motyw, układ mobilny, polski interfejs, PLN, daty DD.MM.RRRR.

## Gdzie są dane?
Dane zapisują się w bazie **IndexedDB przeglądarki na danym urządzeniu**. Nic nie jest wysyłane do internetu ani do GitHuba.
Każde urządzenie / przeglądarka ma własną bazę – dane przenosisz **kopią zapasową** (Eksport → Utwórz kopię → na drugim urządzeniu: Przywróć z kopii).

## Uruchomienie
**Online (GitHub Pages):** otwórz link powyżej. Na telefonie: *Safari → Udostępnij → Do ekranu początkowego* (iPhone) lub *Chrome → ⋮ → Zainstaluj aplikację* (Android). Po pierwszym otwarciu działa bez internetu.

**Lokalnie na komputerze:** pobierz repozytorium (*Code → Download ZIP*), rozpakuj i kliknij dwukrotnie `index.html`.

## Struktura plików
```
index.html              strona aplikacji
manifest.webmanifest    dane instalacji (PWA)
sw.js                   service worker – praca offline
css/style.css           wygląd
js/app.js               logika aplikacji
js/ocr.js               odczyt zdjęć (dowód, paragon)
js/config.js            konfiguracja (kod statystyk GoatCounter)
js/logo.js              logo (dla PDF/PNG)
js/fonts.js             czcionka z polskimi znakami do PDF
js/vendor/              biblioteki: Chart.js, jsPDF, jsPDF-AutoTable, html2canvas, SheetJS, Tesseract.js (OCR)
icons/, assets/         ikony i logo
```

## Aktualizacja wersji
Po zmianie plików zwiększ `VERSION` w `sw.js` (np. `moj-garaz-v1.1.1`), żeby zainstalowane aplikacje pobrały nową wersję.

## Licencje bibliotek
Chart.js (MIT), jsPDF (MIT), jsPDF-AutoTable (MIT), html2canvas (MIT), SheetJS Community Edition (Apache-2.0), Tesseract.js (Apache-2.0), czcionka DejaVu Sans (licencja Bitstream Vera/DejaVu – wolna).

© PM MIKER STUDIO
