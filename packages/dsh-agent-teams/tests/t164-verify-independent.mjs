/**
 * t164-verify-independent — independent verification of the t11 fix
 * (targeted member drain on a DSH 0.2.2 tree host + preflight before mutate).
 *
 * Written from scratch by kiem-thu. It does NOT import, copy or reuse
 * tests/t164-drain-targeted.mjs; the fake hosts, spies and assertions below are
 * built independently and deliberately probe stricter properties than the
 * developer's suite:
 *
 *   A. legacy (<= 0.2.1) hosts keep the exact `drainChildren(parent, ids)` call,
 *      the tree manager is not even *read*, and a legacy host that also exposes
 *      a complete tree manager still takes the legacy path (no silent switch);
 *   B. a 0.2.2 tree host (`rootOf` + `manager.resident` Map + `manager.dispose`,
 *      and NO `drainChildren`) disposes exactly the requested resident ids, in
 *      request order, skips ids that are not resident, refuses a foreign-tree id
 *      with UNAUTHORIZED before disposing anything, snapshots the validated list
 *      so a dispose() that mutates `resident` mid-loop changes nothing, and
 *      aggregates teardown failures;
 *   C. hosts with no targeted stop path are refused by the exported preflight
 *      with `missing targeted child drain`, and the preflight is proven pure
 *      (a Proxy records zero writes and zero host-function invocations);
 *   D. `agent_teams_delete` and `haltTeamWork` run the preflight before any
 *      durable write: a recursive content snapshot of the whole workspace is
 *      byte-identical before/after, no archive is created, the captain's
 *      `cancel()` is never called, the delete preflight precedes requireCaptain,
 *      and (control) a capable host with no caller still reports the captain
 *      error — proving the earlier failure really came from the preflight.
 *
 * Pure Node: fake hosts only, no network, no Unity, no real Harness.
 * Run:
 *   cd packages/dsh-agent-teams && node --test tests/t164-verify-independent.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { assertMemberStopSupported, drainMemberChildren } from '../lib/harness-compat.js';
import { haltTeamWork, registerAgentTeamsTools } from '../lib/tools.js';

const UNSUPPORTED_RE = /unsupported Harness subagent contract \(missing targeted child drain\)/;

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

/** Deep, content-addressed snapshot of every path under `dir`. */
async function snapshotTree(dir) {
    const entries = [];
    const walk = async (current) => {
        let names;
        try {
            names = await readdir(current, { withFileTypes: true });
        }
        catch (error) {
            if (error.code === 'ENOENT')
                return;
            throw error;
        }
        for (const entry of names) {
            const full = join(current, entry.name);
            const rel = relative(dir, full).split('\\').join('/');
            if (entry.isDirectory()) {
                entries.push(`dir:${rel}`);
                await walk(full);
            }
            else {
                const body = await readFile(full);
                entries.push(`file:${rel}:${createHash('sha256').update(body).digest('hex')}`);
            }
        }
    };
    await walk(dir);
    return entries.sort();
}

async function pathExists(path) {
    try {
        await stat(path);
        return true;
    }
    catch (error) {
        if (error.code === 'ENOENT')
            return false;
        throw error;
    }
}

async function withWorkspace(prefix, body) {
    const workspace = await mkdtemp(join(tmpdir(), prefix));
    try {
        return await body(workspace);
    }
    finally {
        await rm(workspace, { recursive: true, force: true });
    }
}

function teamRecord(teamId, members = ['child-1']) {
    return {
        id: teamId,
        name: teamId,
        captainSessionId: 'cap-1',
        createdAt: 1,
        members: members.map((id, index) => ({ id, name: `m${index}`, joinedAt: 1, status: 'idle' })),
        tasks: [{
            id: 'task-1',
            subject: 'pending work',
            status: 'in_progress',
            assignee: members[0],
            createdAt: 1,
            updatedAt: 1,
            dependencies: [],
        }],
        taskSeq: 2,
        phase: 'running',
    };
}

async function seedTeam(stateRoot, teamId, members) {
    await mkdir(join(stateRoot, teamId, 'inbox'), { recursive: true });
    await writeFile(join(stateRoot, teamId, 'team.json'), JSON.stringify(teamRecord(teamId, members), null, 2));
}

function captainStub(workspace) {
    return {
        id: 'cap-1',
        session: { id: 'cap-1', header: { cwd: workspace }, append() { } },
        cancels: 0,
        cancel() { this.cancels += 1; },
    };
}

/** Minimal context that lets registerAgentTeamsTools wire its tool set. */
function contextStub(subagents) {
    const tools = new Map();
    const ctx = {
        subagents,
        agents: { list: () => [], get: () => undefined },
        tools: {
            register: (tool) => {
                tools.set(tool.name, tool);
                return () => undefined;
            },
            view: () => undefined,
        },
        on: () => () => undefined,
        effect: (fn) => {
            const dispose = fn();
            return typeof dispose === 'function' ? dispose : () => undefined;
        },
        logger: { info() { }, warn() { }, debug() { }, error() { } },
        get: () => undefined,
        inject: () => undefined,
    };
    return { ctx, tools };
}

/** Legacy-capable service surface: enough for registration, no drain path. */
function legacyOnlyService(extra = {}) {
    return {
        followup: async () => 'ok',
        sendMessage: async () => 'ok',
        registerContinuableSetup: () => undefined,
        ...extra,
    };
}

/** Full 0.2.2 tree service surface (rootOf + prompt + manager with resident Map). */
function treeService({ root, resident = new Map(), dispose, extra = {} }) {
    return {
        rootOf: () => root,
        prompt: async () => 'ok',
        sendMessage: async () => 'ok',
        registerContinuableSetup: () => undefined,
        manager: {
            resident,
            dispose: dispose ?? (async () => undefined),
            deliverToMember: async () => 'ok',
        },
        ...extra,
    };
}

async function bootDeleteTool(ctx, subagents) {
    const stub = contextStub(subagents);
    registerAgentTeamsTools(stub.ctx, {
        stateDir: '.agent-teams',
        maxMembers: 8,
        maxManualMembers: 12,
        profiles: {},
    });
    const tool = stub.tools.get('agent_teams_delete');
    assert.ok(tool, 'agent_teams_delete must be registered');
    return { ctx: stub.ctx, tool };
}

/** Proxy over a host that records string reads, writes and method invocations. */
function spiedHost(target) {
    const reads = [];
    const writes = [];
    const calls = [];
    const watchlist = ['manager', 'resident', 'dispose', 'rootOf', 'drainChildren', 'drainContinuableChildren', 'drainDescendants'];
    const proxy = new Proxy(target, {
        get(object, key, receiver) {
            if (typeof key === 'string' && watchlist.includes(key)) {
                reads.push(key);
                const value = Reflect.get(object, key, receiver);
                if (typeof value === 'function') {
                    return (...args) => { calls.push(key); return Reflect.apply(value, object, args); };
                }
                return value;
            }
            return Reflect.get(object, key, receiver);
        },
        set(object, key, value, receiver) {
            writes.push(`set:${String(key)}`);
            return Reflect.set(object, key, value, receiver);
        },
        defineProperty(object, key, descriptor) {
            writes.push(`define:${String(key)}`);
            return Reflect.defineProperty(object, key, descriptor);
        },
        deleteProperty(object, key) {
            writes.push(`delete:${String(key)}`);
            return Reflect.deleteProperty(object, key);
        },
    });
    return { proxy, reads, writes, calls };
}

// ---------------------------------------------------------------------------
// A. legacy hosts are unchanged
// ---------------------------------------------------------------------------

test('A1 legacy: drainChildren gets exactly (parent, ids) once, and no tree-manager member is ever read', async () => {
    const seen = [];
    const parent = { id: 'cap-1' };
    // A hostile legacy host: if the new tree branch runs at all, these throw.
    const { proxy, reads, writes, calls } = spiedHost({
        drainChildren: async (caller, ids) => { seen.push([caller, ids]); },
        manager: {
            resident: new Map(),
            dispose: async () => { throw new Error('manager.dispose ran on a legacy host'); },
        },
        rootOf: () => { throw new Error('rootOf ran on a legacy host'); },
    });

    assert.doesNotThrow(() => assertMemberStopSupported(proxy), 'a legacy drain path satisfies the preflight');
    await drainMemberChildren(proxy, parent, ['c1', 'c2']);

    assert.equal(seen.length, 1, 'drainChildren must be called exactly once');
    assert.equal(seen[0][0], parent, 'the caller must be forwarded unchanged');
    assert.deepEqual(seen[0][1], ['c1', 'c2'], 'the id list must be forwarded by identity/content');
    assert.deepEqual(calls, ['drainChildren'], 'only the legacy method may be invoked');
    assert.equal(reads.includes('rootOf'), false, 'legacy hosts must not consult rootOf');
    assert.equal(reads.includes('dispose'), false, 'legacy hosts must not consult manager.dispose');
    assert.deepEqual(writes, [], 'the drain must not write to the host object');
});

test('A2 legacy: a host with BOTH a legacy drain and a complete tree manager keeps using the legacy drain', async () => {
    const legacyCalls = [];
    let disposeCalls = 0;
    const parent = { id: 'cap-1' };
    const root = { id: 'cap-1' };
    const host = {
        drainChildren: async (caller, ids) => { legacyCalls.push([caller, ids]); },
        rootOf: () => root,
        manager: {
            resident: new Map([['c1', { id: 'c1', root }]]),
            dispose: async () => { disposeCalls += 1; },
        },
    };

    await drainMemberChildren(host, parent, ['c1']);

    assert.equal(legacyCalls.length, 1, 'legacy path must win when both are available');
    assert.deepEqual(legacyCalls[0][1], ['c1']);
    assert.equal(disposeCalls, 0, 'manager.dispose must not also run');
});

test('A3 legacy fallback name: drainContinuableChildren receives the caller and ids', async () => {
    const calls = [];
    const parent = { id: 'cap-1' };
    const host = {
        drainContinuableChildren: async (caller, ids) => { calls.push([caller, ids]); },
    };

    await drainMemberChildren(host, parent, ['only']);

    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], parent);
    assert.deepEqual(calls[0][1], ['only']);
});

test('A4 legacy: an empty id list is still forwarded to the host verbatim (no local short-circuit)', async () => {
    const calls = [];
    const host = { drainChildren: async (caller, ids) => { calls.push(ids); } };

    await drainMemberChildren(host, { id: 'cap-1' }, []);

    assert.equal(calls.length, 1, 'the legacy delegate decides what an empty list means');
    assert.deepEqual(calls[0], []);
});

// ---------------------------------------------------------------------------
// B. 0.2.2 tree manager
// ---------------------------------------------------------------------------

/** Fresh fake 0.2.2 host with a resident map and a recording dispose. */
function fakeTreeHost({ resident, dispose, root, onRootOf } = {}) {
    const state = { disposed: [], rooted: [] };
    const rootValue = root ?? { id: 'cap-1' };
    return {
        state,
        root: rootValue,
        runtime: {
            rootOf: (caller) => {
                state.rooted.push(caller);
                if (onRootOf !== undefined)
                    return onRootOf(caller);
                return rootValue;
            },
            manager: {
                resident,
                dispose: dispose ?? (async (activation) => { state.disposed.push(activation); }),
            },
        },
    };
}

test('B1 0.2.2: disposes exactly the resident requested ids, in request order, and skips absent ids', async () => {
    const root = { id: 'cap-1' };
    const first = { id: 'c1', root };
    const second = { id: 'c2', root };
    const host = fakeTreeHost({
        root,
        resident: new Map([['c1', first], ['c2', second], ['unrelated', { id: 'unrelated', root }]]),
    });

    assert.doesNotThrow(() => assertMemberStopSupported(host.runtime));
    await drainMemberChildren(host.runtime, root, ['c2', 'never-spawned', 'c1']);

    assert.deepEqual(host.state.disposed, [second, first], 'request order, absent id skipped, unrelated id untouched');
    assert.deepEqual(host.state.rooted, [root], 'the caller root must be resolved exactly once');
    assert.equal(host.runtime.manager.resident.size, 3, 'the fake dispose does not remove entries; drain must not mutate resident');
});

test('B2 0.2.2: a foreign-tree id throws UNAUTHORIZED and nothing is disposed', async () => {
    const root = { id: 'cap-1' };
    const mine = { id: 'c1', root };
    const foreign = { id: 'x', root: { id: 'someone-else' } };
    const host = fakeTreeHost({ root, resident: new Map([['c1', mine], ['x', foreign]]) });

    await assert.rejects(
        () => drainMemberChildren(host.runtime, root, ['c1', 'x']),
        (error) => {
            assert.equal(error.name, 'SubagentError', 'expected a typed SubagentError');
            assert.equal(error.code, 'UNAUTHORIZED');
            assert.match(error.message, /"x"/);
            return true;
        },
    );
    assert.deepEqual(host.state.disposed, [], 'validation of every id must finish before the first dispose');
});

test('B3 0.2.2: a resident id missing from the caller tree root check (parent no longer live) is refused', async () => {
    // `rootOf` yields undefined for a caller that is no longer a live agent.
    const host = fakeTreeHost({
        root: undefined,
        resident: new Map([['c1', { id: 'c1', root: { id: 'cap-1' } }]]),
    });

    await assert.rejects(
        () => drainMemberChildren(host.runtime, { id: 'ghost' }, ['c1']),
        (error) => {
            assert.equal(error.code, 'UNAUTHORIZED');
            return true;
        },
    );
    assert.deepEqual(host.state.disposed, [], 'a dead caller must not be able to stop live children');
});

test('B4 0.2.2: teardown failures settle every id and aggregate into ACTIVATION_TEARDOWN_FAILED', async () => {
    const root = { id: 'cap-1' };
    const ok1 = { id: 'ok1', root };
    const bad1 = { id: 'bad1', root };
    const ok2 = { id: 'ok2', root };
    const bad2 = { id: 'bad2', root };
    const attempted = [];
    const host = fakeTreeHost({
        root,
        resident: new Map([['bad1', bad1], ['ok1', ok1], ['bad2', bad2], ['ok2', ok2]]),
        dispose: async (activation) => {
            attempted.push(activation.id);
            if (activation.id.startsWith('bad'))
                throw new Error(`teardown-${activation.id}`);
        },
    });

    await assert.rejects(
        () => drainMemberChildren(host.runtime, root, ['bad1', 'ok1', 'bad2', 'ok2']),
        (error) => {
            assert.equal(error.code, 'ACTIVATION_TEARDOWN_FAILED');
            assert.match(error.message, /2 member activation\(s\)/);
            assert.match(error.message, /teardown-bad1/);
            assert.match(error.message, /teardown-bad2/);
            return true;
        },
    );
    assert.deepEqual(attempted, ['bad1', 'ok1', 'bad2', 'ok2'], 'a failure must not skip the remaining activations');
});

test('B5 0.2.2: dispose() deleting from resident mid-loop does not skip the validated activations', async () => {
    const root = { id: 'cap-1' };
    const first = { id: 'c1', root };
    const second = { id: 'c2', root };
    const resident = new Map([['c1', first], ['c2', second]]);
    const disposed = [];
    const host = fakeTreeHost({
        root,
        resident,
        dispose: async (activation) => {
            disposed.push(activation.id);
            resident.delete(activation.id);
        },
    });

    await drainMemberChildren(host.runtime, root, ['c1', 'c2']);

    assert.deepEqual(disposed, ['c1', 'c2'], 'the validated list is snapshotted before the first dispose');
    assert.equal(resident.size, 0);
});

test('B6 0.2.2: an empty id list resolves with zero disposes (and still resolves the root)', async () => {
    const root = { id: 'cap-1' };
    const host = fakeTreeHost({ root, resident: new Map([['c1', { id: 'c1', root }]]) });

    await drainMemberChildren(host.runtime, root, []);

    assert.deepEqual(host.state.disposed, []);
    assert.deepEqual(host.state.rooted, [root]);
});

test('B7 0.2.2: duplicate ids are disposed once per occurrence (pinned observation, LOW risk)', async () => {
    // Callers pass unique team member ids, so a duplicate is a caller bug rather
    // than a supported input. This test pins the current behaviour instead of
    // pretending it is deduplicated; see docs/log/CHECK.md for the risk note.
    const root = { id: 'cap-1' };
    const activation = { id: 'c1', root };
    const host = fakeTreeHost({ root, resident: new Map([['c1', activation]]) });

    await drainMemberChildren(host.runtime, root, ['c1', 'c1']);

    assert.deepEqual(host.state.disposed, [activation, activation]);
});

// ---------------------------------------------------------------------------
// C. hosts with no targeted stop path
// ---------------------------------------------------------------------------

test('C1 no stop path: the preflight rejects every unsupported host shape with missing targeted child drain', () => {
    const variants = {
        'empty object': {},
        'only rootOf': { rootOf: () => ({}) },
        'resident is a plain object, not a Map': {
            rootOf: () => ({}),
            manager: { resident: {}, dispose: async () => undefined },
        },
        'manager without dispose': { rootOf: () => ({}), manager: { resident: new Map() } },
        'drainDescendants only (documented as deliberately refused)': {
            drainDescendants: async () => undefined,
        },
        'legacy prompt hooks but no drain': {
            followup: async () => 'ok',
            sendMessage: async () => 'ok',
        },
    };

    for (const [label, host] of Object.entries(variants)) {
        assert.throws(() => assertMemberStopSupported(host), UNSUPPORTED_RE, label);
    }
});

test('C2 no stop path: the preflight is pure — zero host writes and zero host functions invoked', () => {
    let invoked = 0;
    const { proxy, writes, calls } = spiedHost({
        rootOf: () => { invoked += 1; return {}; },
        drainDescendants: async () => { invoked += 1; },
        manager: {
            resident: {},
            dispose: async () => { invoked += 1; },
        },
    });

    assert.throws(() => assertMemberStopSupported(proxy), UNSUPPORTED_RE);

    assert.deepEqual(writes, [], 'the preflight must not write to the host');
    assert.deepEqual(calls, [], 'the preflight must not invoke any host method');
    assert.equal(invoked, 0, 'no host callback may run during the preflight');
});

test('C3 no stop path: drainMemberChildren itself also refuses instead of silently succeeding', async () => {
    await assert.rejects(
        () => drainMemberChildren({ manager: { resident: new Map() } }, { id: 'cap-1' }, ['c1']),
        UNSUPPORTED_RE,
    );
});

// ---------------------------------------------------------------------------
// D. preflight runs before any durable mutation
// ---------------------------------------------------------------------------

test('D1 delete: unsupported host refuses before requireCaptain, any write, or any captain cancel', async () => {
    await withWorkspace('t164vi-del-', async (workspace) => {
        const stateRoot = join(workspace, '.agent-teams');
        await seedTeam(stateRoot, 'team-x', ['child-1', 'child-2']);
        const before = await snapshotTree(workspace);
        const captain = captainStub(workspace);

        const { tool } = await bootDeleteTool(undefined, legacyOnlyService());

        // exec.agent is deliberately undefined: if requireCaptain ran first the
        // error would be the "require a calling agent" message instead.
        await assert.rejects(() => tool.execute({}, { signal: undefined }), (error) => {
            assert.match(error.message, UNSUPPORTED_RE);
            assert.doesNotMatch(error.message, /require a calling agent/);
            return true;
        });

        assert.deepEqual(await snapshotTree(workspace), before, 'no file under the workspace may change');
        assert.equal(await pathExists(join(stateRoot, 'archive')), false, 'no archive may be created');
        assert.equal(captain.cancels, 0);
        const team = JSON.parse(await readFile(join(stateRoot, 'team-x', 'team.json'), 'utf8'));
        assert.equal(team.phase, 'running');
        assert.deepEqual(team.members.map((member) => member.status), ['idle', 'idle']);
        assert.equal(team.tasks[0].status, 'in_progress', 'pending work must not be cancelled');
    });
});

test('D2 delete: control — a capable host with no caller reports the captain error, so D1 really failed at the preflight', async () => {
    await withWorkspace('t164vi-del-ctl-', async (workspace) => {
        const stateRoot = join(workspace, '.agent-teams');
        await seedTeam(stateRoot, 'team-x', ['child-1']);
        const before = await snapshotTree(workspace);
        const root = { id: 'cap-1' };
        const { tool } = await bootDeleteTool(undefined, treeService({
            root,
            resident: new Map([['child-1', { id: 'child-1', root }]]),
        }));

        await assert.rejects(() => tool.execute({}, {}), /require a calling agent \(exec\.agent was undefined\)/);

        assert.deepEqual(await snapshotTree(workspace), before, 'a refused call still writes nothing');
    });
});

test('D3 halt: unsupported host refuses before the halted boundary, task cancellation, or any workspace write', async () => {
    await withWorkspace('t164vi-halt-', async (workspace) => {
        const stateRoot = join(workspace, '.agent-teams');
        await seedTeam(stateRoot, 'team-x', ['child-1', 'child-2']);
        const before = await snapshotTree(workspace);
        const captain = captainStub(workspace);
        const stub = contextStub(legacyOnlyService());

        await assert.rejects(
            () => haltTeamWork({ ctx: stub.ctx, stateRoot, teamId: 'team-x', captain }),
            UNSUPPORTED_RE,
        );

        assert.deepEqual(await snapshotTree(workspace), before, 'no file may change, including the team lock target');
        assert.equal(captain.cancels, 0, 'no stop boundary may be armed');
        const team = JSON.parse(await readFile(join(stateRoot, 'team-x', 'team.json'), 'utf8'));
        assert.equal(team.halted, undefined);
        assert.equal(team.tasks[0].status, 'in_progress');
    });
});

test('D4 delete: on a 0.2.2 tree host the preflight passes and the fix actually drains + archives (sanity of the supported path)', async () => {
    await withWorkspace('t164vi-del-ok-', async (workspace) => {
        const stateRoot = join(workspace, '.agent-teams');
        await seedTeam(stateRoot, 'team-x', ['child-1']);
        const captain = captainStub(workspace);
        const root = { id: captain.session.id, session: captain.session };
        const activation = { id: 'child-1', root };
        const disposed = [];
        const service = treeService({
            root,
            resident: new Map([['child-1', activation]]),
            dispose: async (item) => { disposed.push(item); },
        });
        const { tool } = await bootDeleteTool(undefined, service);

        const result = await tool.execute({}, { agent: captain, signal: undefined });

        assert.deepEqual(result, { deleted: true, team_name: 'team-x' });
        assert.deepEqual(disposed, [activation]);
        assert.equal(await pathExists(join(stateRoot, 'team-x')), false);
        const archived = JSON.parse(await readFile(join(stateRoot, 'archive', 'team-x', 'team.json'), 'utf8'));
        assert.equal(archived.members[0].status, 'removed');
    });
});
