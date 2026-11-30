export const WORKER_VERSION = 24;
export const HOME = "home";
export const WORKER = "darknet/worker.js";
export const COLLECTOR = "darknet/collect.js";
export const STASIS = "darknet/stasis.js";
export const MIGRATION = "darknet/migrate.js";
export const LAB = "darknet/lab.js";
export const IDLE = "darknet/idle.js";
export const STOCK = "darknet/stock.js";
export const BUNDLE = ["darknet/protocol.js", "darknet/solvers.js", "darknet/password-lists.js", "darknet/factori.js", "darknet/deepgreen.js", "darknet/feedback.js", "darknet/openweb.js", "darknet/mathml.js", WORKER, COLLECTOR, STASIS, MIGRATION, LAB, IDLE, STOCK];
export const REPORT_INTERVAL = 5_000;
export const SIGHTING_TTL = 3 * REPORT_INTERVAL;
export const JOB_TTL = 120_000;
export const RETRY_DELAY = 30_000;

export function sendReport(ns, port, report) {
    return ns.port.tryWrite(port, {
        ...report,
        host: ns.getHostname(),
        pid: ns.pid,
        at: Date.now(),
    });
}
