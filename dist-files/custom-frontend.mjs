// Serves the frontend build from `<z2m data>/custom-frontend/windfront-custom` instead of the bundled one,
// and updates it from the repo's dist branch when the frontend sends `custom_frontend/update`.
// Installed by custom-frontend/update.sh. Delete this file and restart Z2M to go back to the stock frontend.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import windfront from "zigbee2mqtt-windfront";

const REPO = "stelsoft/z2m-custom-frontend";
const TOPIC = "custom_frontend";
const dir = join(import.meta.dirname, "..", "custom-frontend");
const customPath = join(dir, "windfront-custom");
const selfPath = join(import.meta.dirname, "custom-frontend.mjs");

export default class CustomFrontend {
    constructor(_zigbee, mqtt, _state, _publishEntityState, eventBus, _enableDisableExtension, restartCallback, _addExtension, settings, logger) {
        this.mqtt = mqtt;
        this.eventBus = eventBus;
        this.restartCallback = restartCallback;
        this.baseTopic = settings.get().mqtt.base_topic;
        this.logger = logger;
        this.state = { status: "idle" };
    }

    // runs before the built-in Frontend extension starts, which reads getPath() once
    async start() {
        if (existsSync(join(customPath, "index.html"))) {
            windfront.getPath = () => customPath;
            this.logger.info(`Custom frontend: serving '${customPath}'`);
        } else {
            this.logger.warning(`Custom frontend: '${customPath}/index.html' not found, using the stock frontend`);
        }

        this.eventBus.onMQTTMessage(this, (data) => {
            if (data.topic === `${this.baseTopic}/${TOPIC}/update` && this.state.status !== "updating") {
                this.update().catch(() => {});
            }
        });

        await this.publish({ installed: await this.installed() });
        // don't hold up Z2M startup on GitHub
        this.checkLatest();
        this.timer = setInterval(() => this.checkLatest(), 6 * 3600 * 1000);
    }

    checkLatest() {
        this.latest()
            .then((latest) => this.publish({ latest }))
            .catch(() => {});
    }

    async stop() {
        clearInterval(this.timer);
        this.eventBus.removeListeners(this);
    }

    async installed() {
        return (await readFile(join(dir, "BUILD"), "utf8").catch(() => "")).trim() || undefined;
    }

    async latest() {
        const res = await fetch(`https://raw.githubusercontent.com/${REPO}/dist/BUILD`).catch(() => undefined);

        return res?.ok ? (await res.text()).trim() : this.state.latest;
    }

    async publish(changes) {
        this.state = { ...this.state, ...changes };
        await this.mqtt.publish(TOPIC, JSON.stringify(this.state), { clientOptions: { retain: true } });
    }

    async update() {
        await this.publish({ status: "updating", error: undefined });

        try {
            const res = await fetch(`https://github.com/${REPO}/archive/refs/heads/dist.tar.gz`);

            if (!res.ok) {
                throw new Error(`download failed: HTTP ${res.status}`);
            }

            const tmp = `${dir}.tmp`;

            await rm(tmp, { recursive: true, force: true });
            await mkdir(tmp, { recursive: true });
            await new Promise((resolve, reject) => {
                const tar = spawn("tar", ["-xz", "-C", tmp, "--strip-components=1"], { stdio: ["pipe", "ignore", "pipe"] });
                let stderr = "";

                tar.stderr.on("data", (chunk) => {
                    stderr += chunk;
                });
                tar.on("error", reject);
                tar.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`tar: ${stderr.trim() || `exit ${code}`}`))));
                Readable.fromWeb(res.body).pipe(tar.stdin);
            });
            await rm(dir, { recursive: true, force: true });
            await rename(tmp, dir);

            // the static file server reads from disk, so the new frontend is live now; new extension code needs a restart
            const extension = await readFile(join(dir, "custom-frontend.mjs"));
            const extensionChanged = !extension.equals(await readFile(selfPath));

            if (extensionChanged) {
                await writeFile(selfPath, extension);
            }

            const installed = await this.installed();

            this.logger.info(`Custom frontend: updated to '${installed}'`);
            await this.publish({ installed, latest: installed, status: "idle" });

            if (extensionChanged) {
                this.logger.info("Custom frontend: extension changed, restarting");
                await this.restartCallback();
            }
        } catch (error) {
            this.logger.error(`Custom frontend: update failed: ${error.message}`);
            await this.publish({ status: "error", error: error.message });
        }
    }
}
