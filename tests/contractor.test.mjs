import test from "node:test";
import assert from "node:assert/strict";
import { contractHosts, collectContracts } from "../Tasks/contractor.js";
import { main as solve } from "../Tasks/contractor.js.solver.js";
import { jsonReplacer } from "../helpers.js";

test("contract discovery only adds hosts with a recent Darknet checkpoint and heartbeat", () => {
    const now = 100_000;
    const normal = ["home", "n00dles"];
    const state = JSON.stringify({ at: now - 1_000, workers: [
        { host: "home", at: now - 1_000 },
        { host: "shifting:host", at: now - 2_000 },
        { host: "marked-stale", at: now - 2_000, stale: true },
        { host: "old", at: now - 31_000 },
        { host: "future", at: now + 1 },
        null,
    ] });
    assert.deepEqual(contractHosts(normal, state, now), [...normal, "shifting:host"]);
    assert.deepEqual(contractHosts(normal, state, now + 31_000), normal);
    assert.deepEqual(contractHosts(normal, "{", now), normal);
});

test("contract batches preserve host identity, skip vanished contracts and leave unknown types unsubmitted", async () => {
    const records = {
        home: { type: "Find Largest Prime Factor", data: 21 },
        "shifting:host": { type: "Total Ways to Sum", data: 4 },
        unknown: { type: "Future puzzle type", data: [] },
        vanished: { type: "Find Largest Prime Factor" },
    };
    const attempts = [], logs = [];
    const ns = {
        ls(host) {
            if (host === "gone") throw new Error("Invalid host");
            return ["shared.cct", "shared.cct.txt"];
        },
        print: message => logs.push(message),
        tprint: message => logs.push(message),
        toast() {},
        read: () => "",
        write() {},
        sleep: async () => {},
        codingcontract: {
            getContractType: (_, host) => records[host].type,
            getData(_, host) {
                if (host === "vanished") throw new Error("Cannot find contract");
                return records[host].data;
            },
            attempt(answer, name, host) {
                attempts.push([host, name, answer]);
                return "money";
            },
        },
    };
    const readBatch = async (api, expression, _output, args) =>
        Function("ns", "jsonReplacer", "return " + expression)({ ...api, args }, jsonReplacer);
    const batch = await collectContracts(ns, [...Object.keys(records), "gone"], readBatch);
    assert.deepEqual(batch.map(entry => entry.hostname), ["home", "shifting:host", "unknown"]);
    await solve({ ...ns, args: [JSON.stringify(batch)] });
    assert.deepEqual(attempts, [["home", "shared.cct", 7], ["shifting:host", "shared.cct", 4]]);
    assert.ok(logs.some(line => line.includes("No solver available for shared.cct on unknown")));
    assert.ok(logs.some(line => line.includes("1 unavailable")));
});
