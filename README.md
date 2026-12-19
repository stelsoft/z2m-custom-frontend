# Zigbee2MQTT frontend z blokadą kontrolek w trakcie zapisu

Łatka na [zigbee2mqtt-windfront](https://github.com/Nerivec/zigbee2mqtt-windfront). Po zmianie wartości (auto/heat/off, setpoint, tekst, przełącznik)
kontrolka jest zablokowana ze spinnerem, dopóki urządzenie nie potwierdzi zmiany. Przy błędzie lub po 20 s wraca wartość z urządzenia.

## Jak to działa

- `main`: łatka (`windfront-pending-state.patch`), `build.sh` i pliki, które trafiają do paczki (`dist-files/`).
- GitHub Actions (`.github/workflows/build.yml`) codziennie, po każdym pushu na `main` i ręcznie: pobiera najnowsze wydanie windfront,
  nakłada łatkę, uruchamia testy, buduje i publikuje wynik na gałęzi `dist` (tylko gdy zmieniła się wersja windfront albo nasze pliki).
- `dist`: gotowy frontend (`windfront-custom/`), rozszerzenie Z2M (`custom-frontend.mjs`) i `update.sh`.
- `custom-frontend.mjs` to rozszerzenie Z2M, które podmienia wbudowany frontend na `custom-frontend/windfront-custom`.

Repo musi być publiczne (`update.sh` pobiera archiwum gałęzi `dist` bez logowania).

## Instalacja (jednorazowo)

W dodatku Terminal & SSH:

```sh
curl -fsSL https://raw.githubusercontent.com/stelsoft/z2m-custom-frontend/dist/update.sh | sh
ha addons restart 45df7312_zigbee2mqtt
```

W logu Z2M: `Custom frontend: serving '…/custom-frontend/windfront-custom'`.
Wymaga `advanced.enable_external_js: true` (domyślnie włączone) i folderu danych Z2M w `/config/zigbee2mqtt` (inaczej podaj go jako argument `update.sh`).

## Aktualizacja z UI Home Assistant

Do `configuration.yaml`:

```yaml
shell_command:
  z2m_custom_frontend_update: sh /config/zigbee2mqtt/custom-frontend/update.sh

script:
  z2m_custom_frontend_update:
    alias: Aktualizuj frontend Z2M
    icon: mdi:update
    sequence:
      - action: shell_command.z2m_custom_frontend_update
        response_variable: result
      - condition: template
        value_template: "{{ result.returncode == 0 }}"
      - action: hassio.addon_restart
        data:
          addon: 45df7312_zigbee2mqtt
```

Po restarcie HA skrypt „Aktualizuj frontend Z2M” można podpiąć pod przycisk na pulpicie.
Wynik (`stdout`, `stderr`) widać w śladzie (trace) skryptu.

## Budowanie lokalnie

Wymaga: git, Node.js >= 22.22.2, npm. `./build.sh [tag]` buduje `out/` (to samo, co trafia na `dist`).
Jeśli łatka nie nakłada się na nową wersję, build kończy się błędem: trzeba poprawić konflikty i odświeżyć plik łatki.

## Powrót do oryginału

Usuń `/config/zigbee2mqtt/external_extensions/custom-frontend.mjs` i zrestartuj dodatek Z2M.
