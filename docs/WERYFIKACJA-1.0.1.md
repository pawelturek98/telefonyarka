# Weryfikacja wydania 1.0.1 — 20.12.2026

Jedyna zmiana funkcjonalna w kodzie aplikacji: pobieranie wspólnej listy rozmów po uwierzytelnieniu. Interfejs, przypisywanie autora, raporty i schemat bazy pozostają takie jak w 1.0.0. Uaktualniono test integracyjny, numer wersji i dokumentację.

Wykonano `npm test` na Node.js 24.17.0 i oddzielnym tymczasowym PostgreSQL 18: 3 testy zaliczone, 0 błędów, 0 pominiętych.

Test integracyjny potwierdza:
- Beata odczytuje rozmowę Anny, a Anna rozmowę Beaty.
- Lista obu pracownic i właściciela zawiera te same dwa wpisy.
- Zapis wymusza autora zgodnego z sesją nawet po przekazaniu imienia drugiej osoby.
- Raport zwraca 403 obu pracownicom i 401 bez logowania; właściciel odczytuje raport.
- Wspólne wpisy pozostają widoczne po restarcie serwera.
- Działają walidacja zapisu, kontrola źródła żądania i wylogowanie.

Dodatkowe testy sprawdzają walidację pól oraz zapis i weryfikację hasła. Wyszukiwanie w interfejsie korzysta z całej pobranej listy; kod interfejsu nie został zmieniony. Nie wykonano testu przeglądarkowego tego wydania ani wdrożenia na docelowym Synology. Port, domenę HTTPS i ścieżki należy uzupełnić zgodnie z instrukcją wdrożenia. Istniejąca aplikacja serwisowa I-MONT nie była modyfikowana.

Paczka zawiera zależności z oryginalnego wydania. Nie zawiera bazy testowej, haseł produkcyjnych ani pliku `.env.local`.
