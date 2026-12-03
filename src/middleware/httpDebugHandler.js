import { existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Util from "../util/Util.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = resolve(__dirname, "../../");
const logFilePath = resolve(projectRoot, "error.log");

if (!existsSync(logFilePath)) {
    mkdirSync(dirname(logFilePath), { recursive: true });
}

export const httpDebugHandler = (req, res, next) => {

    const now = new Date();
    const timestamp = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-${String(now.getUTCDate()).padStart(2, "0")} ${String(now.getUTCHours()).padStart(2, "0")}:${String(now.getUTCMinutes()).padStart(2, "0")}:${String(now.getUTCSeconds()).padStart(2, "0")}`;

    let responseBody = "";

    // Captura o endpoint no momento do dispatch, quando req.baseUrl ainda está completo.
    let route;
    let endpoint;
    let routeParams = {};
    Object.defineProperty(req, "route", {
        configurable: true,
        get: () => route,
        set: (value) => {
            route = value;
            endpoint = `${req.baseUrl}${value.path}`;
            
            // No Express 5 o req.route é atribuído antes e depois de req.params ser preenchido,
            // então acumulamos os params para garantir os valores reais da chamada.
            routeParams = { ...routeParams, ...req.params };
        }
    });

    const originalJson = res.json.bind(res);
    const originalSend = res.send.bind(res);

    res.json = function (body) {
        responseBody = typeof body === "object" ? JSON.stringify(body) : String(body);
        return originalJson(body);
    };

    res.send = function (body) {
        responseBody = typeof body === "object" ? JSON.stringify(body) : String(body);
        return originalSend(body);
    };

    res.on("finish", () => {

        // Requisições sem rota registrada (arquivos estáticos e 404) são ignoradas.
        if (!endpoint) return;

        const entry =
            `
            [${timestamp}]
            REQUEST:
                host: ${req.hostname}${req.originalUrl.split("?")[0]}
                method: ${req.method}
                ip: ${req.ip}
                body: ${JSON.stringify(req.body ?? "")}
            RESPONSE:
                status: ${res.statusCode}
                body: ${responseBody}
            `;

        Util.writeToLogFile(entry);

    });

    next();
};
