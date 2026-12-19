// Serves the frontend build from `<z2m data>/custom-frontend/windfront-custom` instead of the bundled one.
// Installed by custom-frontend/update.sh. Delete this file and restart Z2M to go back to the stock frontend.
import { existsSync } from "node:fs";
import { join } from "node:path";
import windfront from "zigbee2mqtt-windfront";

const customPath = join(import.meta.dirname, "..", "custom-frontend", "windfront-custom");

export default class CustomFrontend {
    constructor(_zigbee, _mqtt, _state, _publishEntityState, _eventBus, _enableDisableExtension, _restartCallback, _addExtension, _settings, logger) {
        this.logger = logger;
    }

    // runs before the built-in Frontend extension starts, which reads getPath() once
    async start() {
        if (existsSync(join(customPath, "index.html"))) {
            windfront.getPath = () => customPath;
            this.logger.info(`Custom frontend: serving '${customPath}'`);
        } else {
            this.logger.warning(`Custom frontend: '${customPath}/index.html' not found, using the stock frontend`);
        }
    }

    async stop() {}
}
