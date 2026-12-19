# Zigbee2MQTT frontend: controls lock while a change is pending

A patch for [zigbee2mqtt-windfront](https://github.com/Nerivec/zigbee2mqtt-windfront). After you change a value (auto/heat/off, setpoint,
text, switch), the control locks with a spinner until the device confirms. If the request fails, or nothing confirms it within 20 s,
the device's value comes back and the control gets a red outline until the next attempt.

## How it works

- `main`: the patch (`windfront-pending-state.patch`), `build.sh` and the files shipped with the build (`dist-files/`).
- GitHub Actions (`.github/workflows/build.yml`), hourly, on every push to `main` and on demand: takes the windfront version that the latest
  **stable** Zigbee2MQTT ships, applies the patch, runs the tests, builds, and publishes to the `dist` branch.
  Nothing is built when neither that version nor our files changed.
- `dist`: the built frontend (`windfront-custom/`), the Z2M extension (`custom-frontend.mjs`) and `update.sh`.
- `custom-frontend.mjs` is a Z2M external extension. It serves `custom-frontend/windfront-custom` instead of the bundled frontend and
  handles the **Update** button on the Z2M Home page: it downloads `dist`, swaps the files and reloads the page
  (Z2M restarts only if the extension itself changed).

The repo must stay public: updates download the `dist` archive without logging in.

## Install (once)

In the Terminal & SSH add-on (the script restarts Z2M itself):

```sh
curl -fsSL https://raw.githubusercontent.com/stelsoft/z2m-custom-frontend/dist/update.sh | sh
```

The Z2M log then shows `Custom frontend: serving '…/custom-frontend/windfront-custom'`.
Needs `advanced.enable_external_js: true` (the default) and the Z2M data folder at `/config/zigbee2mqtt`
(otherwise pass it as the first argument of `update.sh`).

## Update

From the Z2M Home page: the "Custom frontend" bar shows the installed build and, when there is one, a newer build. Click **Update**.

Alternatively, from Home Assistant, add to `configuration.yaml`:

```yaml
shell_command:
  z2m_custom_frontend_update: sh /config/zigbee2mqtt/custom-frontend/update.sh

script:
  z2m_custom_frontend_update:
    alias: Update Z2M frontend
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

## Build locally

Needs git, Node.js >= 22.22.2, npm. `./build.sh [tag]` builds `out/` (the same as what goes to `dist`).
If the patch no longer applies to a new windfront version, the build fails: fix the conflicts and refresh the patch file.

## Back to the stock frontend

Delete `/config/zigbee2mqtt/external_extensions/custom-frontend.mjs` and restart the Z2M add-on.
