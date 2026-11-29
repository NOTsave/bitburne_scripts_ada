import { instanceCount, getFilePath, getNsDataThroughFile, disableLogs, log } from '../helpers.js'
const scriptSolver = getFilePath("/Tasks/contractor.js.solver.js");
const darknetStateFile = "data/darknet-state.txt";
const sightingMaxAge = 30_000;

export function contractHosts(normalHosts, darknetState, now = Date.now()) {
    const hosts = new Set(normalHosts);
    const fresh = at => Number.isFinite(at) && at <= now && now - at <= sightingMaxAge;
    try {
        const state = JSON.parse(darknetState);
        if (fresh(state?.at) && Array.isArray(state.workers)) {
            for (const worker of state.workers) {
                if (typeof worker?.host === "string" && worker.host && !worker.stale && fresh(worker.at))
                    hosts.add(worker.host);
            }
        }
    } catch {
        // Normal-network contracts remain available while the manager is absent or rewriting its state.
    }
    return [...hosts];
}

export async function collectContracts(ns, hosts, readBatch = getNsDataThroughFile) {
    const files = [];
    for (const hostname of hosts) {
        try {
            for (const contract of ns.ls(hostname, ".cct")) {
                if (contract.endsWith(".cct")) files.push({ contract, hostname });
            }
        } catch (error) {
            ns.print("Could not list contracts on " + hostname + ": " + String(error));
        }
    }
    if (!files.length) return [];
    ns.print("Found " + files.length + " contracts. Gathering their data...");
    const args = [JSON.stringify(files)];
    // Keep the queries separate so they do not add their RAM costs to one temporary script.
    const query = (expression, path) => readBatch(ns,
        "JSON.parse(ns.args[0]).map(({contract, hostname}) => { try { return " + expression +
        "; } catch { return null; } })", path, args);
    const types = await query("ns.codingcontract.getContractType(contract, hostname)", "/Temp/contract-types.txt");
    const data = await query("JSON.stringify(ns.codingcontract.getData(contract, hostname), jsonReplacer)",
        "/Temp/contract-data-stringified.txt");
    const contracts = files.flatMap((file, index) => typeof types[index] === "string" && typeof data[index] === "string"
        ? [{ ...file, type: types[index], dataJson: data[index] }] : []);
    if (contracts.length !== files.length) ns.print("Skipped " + (files.length - contracts.length) + " unavailable contracts.");
    return contracts;
}

/** @param {NS} ns **/
export async function main(ns) {
    // Prevent multiple instances of this script from being started
    if (await instanceCount(ns, "home", false, false) > 1)
        return log(ns, 'Another instance is already running. Shutting down...');

    disableLogs(ns, ["scan"]);
    ns.print("Getting server list...");
    const normalHosts = await getNsDataThroughFile(ns, 'scanAllServers(ns)');
    const hosts = contractHosts(normalHosts, ns.read(darknetStateFile));
    ns.print("Looking for contracts on " + hosts.length + " servers.");
    const contractsDb = await collectContracts(ns, hosts);
    if (!contractsDb.length)
        return ns.print("Found no contracts to solve.");

    // Let this script exit before starting the higher-RAM submission script.
    ns.run(getFilePath('/Tasks/run-with-delay.js'), { temporary: true }, scriptSolver, 1, JSON.stringify(contractsDb));
}
