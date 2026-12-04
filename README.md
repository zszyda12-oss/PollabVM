# PollabVM

Publiczny panel PollabVM z kolejką, czatem i prawdziwym ekranem QEMU/noVNC. Użytkownicy mogą zgłaszać własne maszyny, ale nie mogą automatycznie wysyłać ani uruchamiać obrazów na serwerze.

## Co jest implementowane

- interfejs React/Vite,
- czat i kolejka przez WebSocket,
- panel noVNC osadzony jako iframe,
- formularz zgłoszeń maszyn,
- lista zatwierdzonych zgłoszeń,
- kontener Docker z QEMU i noVNC,
- ręczny proces zatwierdzania własnych maszyn.

## Rzeczywiste uruchomienie QEMU

Włóż obraz do wolumenu Docker `pollabvm-images` pod nazwą `disk.qcow2`, albo przekaż własną ścieżkę przez `QEMU_IMAGE`.

```bash
mkdir -p images
docker compose up --build -d
```

Aplikacja powinna być udostępniona przez reverse proxy z HTTPS. noVNC działa na porcie `6080`. Nie wystawiaj QEMU/VNC bezpośrednio do Internetu.

## Zatwierdzanie zgłoszeń

Zgłoszenia są zapisane w `data/submissions.json` oraz wolumenie `pollabvm-data`. Administrator może ręcznie zmienić `status` wpisu na `approved` i przygotować osobną stronę URL do tej maszyny.

Zgłoszenie zawiera tylko nazwę, opis i publiczny adres. Nie pobiera obrazów ani nie uruchamia niczego automatycznie.

## Bezpieczeństwo

- korzystaj z gościa VM bez praw do hosta,
- nie udostępniaj terminala ani SSH hosta,
- używaj własnego obrazu i regularnie aktualizuj system gościa,
- używaj reverse proxy i ograniczania liczby żądań,
- dla publicznej instancji warto dodać uwierzytelnianie i firewall,
- osadzanie noVNC działa najlepiej przez tę samą domenę i HTTPS.
