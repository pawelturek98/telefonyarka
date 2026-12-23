# Przekazanie agentowi wdrażającemu — Rejestr rozmów 1.0.1

## Zakres i izolacja

To samodzielna aplikacja Node.js + PostgreSQL, NIE rozszerzenie I-MONT.
Nie zmieniaj kodu, konfiguracji, tabel, portów, kont ani zadań istniejącego I-MONT i mapy.
Utwórz osobną bazę `rejestr_rozmow`, rolę `rejestr_user`, foldery, zadanie i adres HTTPS.
Port 3201 jest propozycją: sprawdź dostępność. Korzystanie z istniejącego serwera PostgreSQL wymaga utworzenia oddzielnej bazy i ograniczonej roli, nie użycia DATABASE_URL I-MONT.
Konta są niezależne, ciasteczko `imont_calls_session`. Użyj osobnej nazwy hosta dla rejestru (ciasteczka nie są izolowane numerem portu).

Komputery Mac/Windows korzystają z przeglądarki. Aplikacja musi mieć połączenie z Synology; NIE ma lokalnej pracy offline ani synchronizacji offline. Poza biurem połączenie z NAS przechodzi przez internet (najlepiej istniejący VPN). Brak analityki, CDN, fontów i zewnętrznych usług. Serwer komunikuje się z PostgreSQL, przeglądarka tylko z serwerem aplikacji. Nie konfiguruj publicznego dostępu ani nowych reguł przekierowania bez uzgodnienia z właścicielem.

## Wymagania

- Node.js 22 lub nowszy i npm (sprawdzone lokalnie na Node 24).
- PostgreSQL z osobną bazą; sprawdzone na PostgreSQL 18.
- `pg_dump` i `pg_restore` zgodne z wersją serwera; skonfiguruj pełną ścieżkę PG_DUMP.
- HTTPS przez reverse proxy Synology z prawidłowym certyfikatem. HOST=127.0.0.1, reverse proxy do portu aplikacji. Jeśli proxy działa gdzie indziej, dostosuj bind i firewall bez wystawiania portu Node publicznie.
- APP_ORIGIN to dokładny adres przeglądarki, np. https://rozmowy.firma.pl, bez końcowego ukośnika; aplikacja działa w katalogu głównym osobnego hosta.

## Pliki i dane

Przykład (sprawdź rzeczywiste ścieżki):

- `/volume1/aplikacje/rejestr/wydania/1.0.1` — kod
- `/volume1/aplikacje/rejestr/konfiguracja/.env.local` — konfiguracja z hasłem bazy, dostęp tylko konta usługi
- `/volume1/kopie/rejestr-rozmow` — kopie, poza folderami wydań
- Dane biznesowe, konta i sesje są w PostgreSQL, nie w folderze wydania.

ZIP zawiera node_modules (zależności JS bez modułów natywnych), package-lock.json i źródła. Nie wymaga pobierania zależności podczas działania. Jeśli odtwarzasz zależności ze źródeł: `npm ci --omit=dev --ignore-scripts` wymaga dostępu do rejestru npm podczas przygotowania paczki, nie podczas pracy aplikacji.

## Kolejność wdrożenia

1. Sprawdź model, DSM, Node, PostgreSQL, wolny port i sposób obecnego dostępu z komputerów. Zapisz te ustalenia. Nie zatrzymuj I-MONT.
2. Administrator PostgreSQL tworzy rolę LOGIN bez SUPERUSER/CREATEDB/CREATEROLE i osobną bazę należącą do tej roli. Nie wpisuj haseł do raportów ani repozytorium. Upewnij się, że rola nie ma dostępu do bazy I-MONT (uwzględnij istniejące uprawnienia PUBLIC i reguły pg_hba; nie zmieniaj ich bez oceny wpływu na I-MONT).
3. Rozpakuj wydanie. Skopiuj `.env.example` do chronionego folderu konfiguracji, uzupełnij dane. Hasło w URL musi być zakodowane procentowo. `chmod 600` dla konfiguracji. Dodaj symlink `.env.local` w wydaniu do tego pliku.
4. Z katalogu wydania uruchom `npm run setup`. Tworzy schemat w transakcji; ponowne uruchomienie nie usuwa danych. Start serwera NIE wykonuje migracji automatycznie.
5. Utwórz konta `owner`, `anna`, `beata`. Nie ma domyślnych haseł. Skrypt `npm run account -- anna` czyta hasło z wejścia standardowego; 12–128 znaków. Można przekazać je z chronionego pliku poza wydaniem: `npm run account -- anna < /chroniona/sciezka/haslo.txt`. Użytkownik ustala swoje hasło; nie umieszczaj go w argumentach procesu, historii poleceń, logach ani paczce. Powtórz dla pozostałych kont. Usuń plik hasła po zakończeniu bez zachowywania w kopiach. Ponowne wykonanie polecenia resetuje hasło danego konta i wylogowuje wszystkie jego sesje.
6. Uruchom serwer `npm start` i sprawdź `/health` przez proxy. COOKIE_SECURE=true w produkcji. COOKIE_SECURE=false jest dopuszczone tylko dla localhost w testach.
7. Sprawdź listę odbiorczą poniżej. Dopiero wtedy przekaż adres użytkownikom.

Harmonogram zadań: osobne zadanie przy starcie NAS, konto bez uprawnień administratora, pełna ścieżka do Node. Przykład (uzupełnij rzeczywistą ścieżkę Node):

```sh
cd /volume1/aplikacje/rejestr/wydania/1.0.1
exec /PELNA/SCIEZKA/node --env-file=/volume1/aplikacje/rejestr/konfiguracja/.env.local server.mjs
```

Przekieruj logi do folderu poza wydaniem z rotacją i ograniczonym dostępem. Harmonogram startu nie jest monitorem procesów: skonfiguruj monitorowanie `/health` i restart po awarii przy użyciu dostępnego mechanizmu DSM. Nie uruchamiaj dwóch instancji na tym samym porcie.

## Role i zachowanie

- Anna/Beata: wspólna lista rozmów obu pracownic, również wpisów sprzed aktualizacji. Wyszukiwanie numerów obejmuje wpisy obu osób. Serwer ustala pracownika z sesji i ignoruje próbę przypisania wpisu do drugiej osoby.
- Właściciel: wszystkie dane, możliwość dodania wpisu dla Anny/Beaty oraz raporty. `/api/report` odmawia pracownikom dostępu.
- Sesja 8 godzin, HttpOnly/SameSite=Strict/Secure, limit 10 prób logowania na konto w 15 minut. Reset hasła usuwa sesje. Hasła są przechowywane jako scrypt z losową solą.
- Formularz: pola z ustalonego prototypu, powód przy odmowie, termin/status przy ponownym kontakcie. Serwer sprawdza poprawność pól.
- Raport: miesiąc/rok/zakres, pastylki procentowe względem wszystkich połączeń danej pracownicy w okresie, całe biuro liczbowo. Kategorie nie sumują się ze sobą do 100%.
- Wyszukiwanie numeru jest niezależne od okresu. Raport i wydruk nadal dotyczą wybranego okresu.
- Daty rozmów to lokalny czas biura, bez przeliczeń strefy; ustaw Europe/Warsaw na komputerach.
- Dane odświeżane przy logowaniu, po dodaniu własnego wpisu i przyciskiem „Odśwież dane”. Brak automatycznego push.

## Kopie, odtwarzanie i aktualizacja

`npm run backup` wykonuje pg_dump do BACKUP_DIR. Ustaw cykliczne zadanie (np. codziennie), monitoruj kod wyjścia, rotację i dodatkową kopię poza NAS. Plik zawiera również konta i sesje, traktuj go jako poufny. Skrypt obejmuje pojedynczą bazę, nie role całego serwera PostgreSQL. Zachowaj osobno chronioną konfigurację i opis uprawnień roli.

Odtwarzanie: utwórz NOWĄ pustą bazę należącą do roli rejestru. Wykonaj `pg_restore --no-owner --no-acl --exit-on-error --dbname=NOWA_BAZA plik.dump` z bezpiecznym przekazaniem poświadczeń (np. chroniony PGPASSFILE). Sprawdź liczbę wpisów, konta i logowanie. Usuń odtworzone sesje poleceniem `DELETE FROM sessions` w tej nowej bazie. Dopiero po weryfikacji przełącz DATABASE_URL i zrestartuj aplikację. Nie odtwarzaj do bazy I-MONT.

Aktualizacja:

1. Rozpakuj nowy kod do nowego folderu; nie nadpisuj konfiguracji ani bazy.
2. Wykonaj i sprawdź kopię. Zatrzymaj wyłącznie proces rejestru na czas migracji.
3. Podepnij tę samą konfigurację; uruchom testy i `npm run setup` nowego wydania.
4. Zmień ścieżkę zadania, uruchom, sprawdź `/health`, logowanie i istniejące rozmowy.
5. Zachowaj poprzednie wydanie. Powrót do kodu jest bezpieczny tylko przy zgodności schematu. Przy niezgodnej migracji odtwórz kopię do oddzielnej bazy i przełącz konfigurację; uwzględnij utratę wpisów powstałych po wykonaniu kopii.

## Odbiór wdrożenia

- Trzy logowania na Macach/Windows; brak kont domyślnych.
- Anna dodaje wpis; Beata widzi go na liście oraz przez API i wyszukiwanie numeru. Powtórz w drugą stronę. Po dodaniu wpisu na drugim komputerze użyj „Odśwież dane”. Właściciel nadal widzi wszystkie wpisy.
- Próba GET /api/report pracownika zwraca 403, bez sesji 401.
- Nie można zapisać umówienia z kontaktem „Nie odebrano”.
- Raport roku i zakresu dat, szukanie numeru, drukowanie PDF działają w przeglądarce.
- Restart procesu i NAS nie usuwa danych; reset hasła unieważnia sesję.
- Test kopii i odtworzenia w osobnej bazie.
- I-MONT i mapa nadal działają; porty, bazy i cookies nie kolidują.
- Sprawdź odcięcie zewnętrznych połączeń aplikacji przy zachowaniu dostępu klientów i PostgreSQL.

## Testy i ograniczenia wersji

`npm test` wykonuje testy lokalne; test integracyjny jest pomijany bez TEST_DATABASE_URL. Pełny test wymaga ODDZIELNEJ jednorazowej bazy o nazwie kończącej się `_test` i wolnego portu 33219. Test integracyjny usuwa dane z tabel tej bazy. NIGDY nie kieruj go na produkcję.

`TEST_DATABASE_URL=postgresql://.../rejestr_test npm test`

Wyniki sprawdzenia wydania 1.0.1 opisano w pliku WERYFIKACJA-1.0.1.md. Nie wykonano wdrożenia na NAS ani odbioru na docelowych Macach/Windows — to część wdrożenia.

Wersja 1.0 nie ma edycji/usuwania rozmów, samodzielnej zmiany hasła w UI, automatycznej synchronizacji offline ani importu starych Exceli. Status oddzwonienia jest zapisywany przy tworzeniu wpisu; późniejsza edycja wymaga następnego etapu. Lista pobierana jest w całości w ramach uprawnień; dla dużej historii należy dodać paginację i agregację raportów w SQL. Aktualizacje wdraża administrator, brak automatycznego pobierania.

Dokumentacja użytych mechanizmów: https://node-postgres.com/features/queries oraz https://www.postgresql.org/docs/current/app-pgdump.html


## Zmiana w 1.0.1

Jedyna zmiana funkcjonalna: Anna i Beata widzą wzajemnie wpisy rozmów, także w wyszukiwaniu. Autor wpisu nadal wynika z sesji pracownicy; raport pozostaje dostępny tylko dla właściciela. Bez zmian schematu bazy. To oddzielna aplikacja działająca obok serwisu I-MONT, z własną bazą, kontami, procesem, portem i adresem. Przy aktualizacji rejestru 1.0.0 użyj tej samej bazy rejestru — dotychczasowe wpisy będą od razu widoczne obu pracownicom. Nie uruchamiaj testów integracyjnych na tej bazie.
