# PollabVM

Wspólny, publiczny pulpit demonstracyjny z kolejką sterowania i czatem na żywo. Interfejs jest po polsku, działa w przeglądarce i może być uruchomiony lokalnie lub wdrożony na serwerze z Dockerem.

> **Ważne:** To celowo bezpieczna symulacja pulpitu, a nie prawdziwa maszyna wirtualna. Nie uruchamia systemu gościa, poleceń, plików ani dowolnych programów. Dołączone środowisko jest współdzielone przez klientów podłączonych do tej samej instancji serwera. Stan czatu i pulpitu przechowywany jest w pamięci i znika po restarcie.

## Uruchomienie lokalne

Wymagany Node.js 20 lub nowszy.

```bash
npm install
npm run dev
```

Otwórz adres Vite pokazany w terminalu (domyślnie `http://localhost:5173`). Serwer WebSocket i czatu uruchamia się razem z Vite.

## Uruchomienie kontenera

```bash
docker compose up --build -d
```

Aplikacja będzie dostępna na porcie `3001` hosta. Sprawdzenie stanu: `http://localhost:3001/health`.

## Wdrożenie publiczne

Uruchom Docker Compose na serwerze dostępnym z Internetu i skieruj domenę przez reverse proxy (np. Caddy lub Nginx) na port `3001`. Włącz HTTPS/WSS, ustaw limity/monitoring po stronie hostingu i nie wystawiaj bezpośrednio portu serwera za reverse proxy. Serwer udostępnia endpoint `/health`.

Aplikacja nie ma logowania ani trwałego magazynu danych. Każdy, kto zna publiczny adres, może wejść, pisać na czacie i dołączyć do kolejki. Pamięć serwera oznacza, że kolejka, czat i symulowany pulpit są wspólne tylko w obrębie jednej instancji.

## Funkcje

- współdzielony ekran demonstracyjny i podstawowe aplikacje symulacyjne,
- jedna kolejka; tylko pierwsza osoba może sterować,
- czat na żywo z ograniczoną długością wiadomości i prostym limitem wysyłania,
- licznik osób online, edycja nazwy i automatyczne ponowne połączenie,
- responsywny interfejs oraz Docker Compose.
