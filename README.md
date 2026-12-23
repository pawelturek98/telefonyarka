# I-MONT — Rejestr rozmów 1.0.1

Samodzielna aplikacja na Synology: Node.js + osobna baza PostgreSQL. Trzy konta (właściciel, Anna, Beata), wspólna lista rozmów Anny i Beaty, raport właściciela, filtrowanie okresu, wyszukiwanie numerów i druk PDF.

**Agent wdrażający: zacznij od [docs/WDROZENIE-SYNOLOGY.md](docs/WDROZENIE-SYNOLOGY.md).** Nie używaj bazy ani kont istniejącego I-MONT.

Uruchomienie: przygotuj `.env.local`, `npm run setup`, utwórz konta przez `npm run account -- owner|anna|beata` (hasło na stdin), następnie `npm start`. Bez domyślnych haseł i danych przykładowych.

Interfejs serwowany jest z `public/`; nie otwieraj pliku HTML bezpośrednio. Wymaga połączenia z Synology. Hasła, konfiguracja i dane produkcyjne nie są częścią paczki.

Testy: `npm test`; pełne testy PostgreSQL opisane w instrukcji. Kopia: `npm run backup`.
