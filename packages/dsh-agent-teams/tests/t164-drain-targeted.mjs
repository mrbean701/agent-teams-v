/**
 * t164 — targeted member drain on DSH 0.2.2 and the delete/halt preflight.
 *
 * The 0.2.2 host removed the service-level `drainChildren(parent, ids)` and kept
 * only a tree manager (`manager.resident` + `manager.dispose` + `rootOf`).
 * `agent_teams_delete` used to mark every member `removed`, write team.json, and
 * only then drain — so on that host the drain threw and `archiveTeamDir` never
 * ran, leaving "members removed but phase=running" and no way to create a new
 * team. This suite pins:
 *
 *   1. legacy hosts keep the exact `drainChildren(parent, ids)` call;
 *   2. a 0.2.2 tree host disposes exactly the requested resident ids, validates
 *      every id against the caller's root BEFORE disposing anything, refuses a
 *      foreign id with UNAUTHORIZED, and still settles every activation when one
 *      teardown fails (aggregate ACTIVATION_TEARDOWN_FAILED);
 *   3. a host with neither path throws `unsupported (... missing targeted child
 *      drain)` from both the drain and the preflight, and delete/halt refuse
 *      BEFORE touching durable state.
 *
 * Pure Node: fake hosts, no Unity, no network. Run:
 *   cd packages/dsh-agent-teams && node --test tests/t164-drain-targeted.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assertMemberStopSupported, drainMemberChildren } from '../lib/harness-compat.js';
import { haltTeamWork, registerAgentTeamsTools } from '../lib/tools.js';

const UNSUPPORTED = /unsupported Harness subagent contract \(missing targeted child drain\)/;

function teamRecord(teamId) {
    return {
        id: teamId,
        name: teamId,
        captainSessionId: 'cap-1',
        createdAt: 1,
        members: [{ id: 'child-1', name: 'm1', joinedAt: 1, status: 'idle' }],
        tasks: [],
        taskSeq: 0,
        phase: 'running',
    };
}

async function writeTeam(stateRoot, teamId, record = teamRecord(teamId)) {
    await mkdir(join(stateRoot, teamId, 'inbox'), { recursive: true });
    await writeFile(join(stateRoot, teamId, 'team.json'), JSON.stringify(record, null, 2));
}

async function readTeamFile(stateRoot, teamId) {
    return JSON.parse(await readFile(join(stateRoot, teamId, 'team.json'), 'utf8'));
}

async function missing(path) {
    await assert.rejects(() => stat(path), (error) => error.code === 'ENOENT');
}

/** The capabilities `installContinuableMemberSetup` needs before tools register. */
function fakeSubagents(extra = {}) {
    return {
        followup: async () => 'x',
        sendMessage: async () => 'x',
        registerContinuableSetup: () => undefined,
        ...extra,
    };
}

function fakeCtx(subagents) {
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

function captainOf(workspace) {
    const captain = {
        id: 'cap-1',
        session: { id: 'cap-1', header: { cwd: workspace }, append() { } },
        cancels: 0,
        cancel() { this.cancels += 1; },
    };
    return captain;
}

async function bootDelete(workspace, subagents, captain = captainOf(workspace)) {
    const { ctx, tools } = fakeCtx(subagents);
    registerAgentTeamsTools(ctx, {
        stateDir: '.agent-teams',
        maxMembers: 8,
        maxManualMembers: 12,
        profiles: {},
    });
    const tool = tools.get('agent_teams_delete');
    assert.ok(tool, 'agent_teams_delete must be registered');
    return { ctx, tool, exec: { agent: captain } };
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

// --- (a) legacy host -------------------------------------------------------

test('legacy host: drainChildren receives (parent, ids) and the tree manager is untouched', async () => {
    const calls = [];
    const parent = { id: 'cap-1' };
    const runtime = {
        drainChildren: async (caller, ids) => { calls.push([caller, ids]); },
        manager: { resident: new Map(), dispose: async () => { throw new Error('manager.dispose must not run'); } },
        rootOf: () => { throw new Error('rootOf must not run'); },
    };

    assert.doesNotThrow(() => assertMemberStopSupported(runtime));
    await drainMemberChildren(runtime, parent, ['c1', 'c2']);

    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], parent);
    assert.deepEqual(calls[0][1], ['c1', 'c2']);
});

test('legacy host: drainContinuableChildren is the fallback name', async () => {
    const calls = [];
    const runtime = {
        drainContinuableChildren: async (caller, ids) => { calls.push([caller, ids]); },
    };
    const parent = { id: 'cap-1' };

    await drainMemberChildren(runtime, parent, ['c1']);

    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], parent);
    assert.deepEqual(calls[0][1], ['c1']);
});

// --- (b) 0.2.2 tree manager ------------------------------------------------

function treeHost(resident, dispose, root) {
    const rootedAt = [];
    return {
        root,
        rootedAt,
        runtime: {
            rootOf: (caller) => { rootedAt.push(caller); return root; },
            manager: { resident, dispose },
        },
    };
}

test('0.2.2 tree manager: disposes exactly the requested resident ids, skips absent ones', async () => {
    const root = { id: 'cap-1' };
    const a1 = { id: 'c1', root };
    const a2 = { id: 'c2', root };
    const foreign = { id: 'x', root: { id: 'other-tree' } };
    const disposed = [];
    const { runtime, rootedAt } = treeHost(
        new Map([['c1', a1], ['c2', a2], ['x', foreign]]),
        async (activation) => { disposed.push(activation); },
        root,
    );

    assert.doesNotThrow(() => assertMemberStopSupported(runtime));
    await drainMemberChildren(runtime, root, ['c1', 'never-spawned', 'c2']);

    assert.deepEqual(disposed, [a1, a2]);
    assert.deepEqual(rootedAt, [root]);
});

test('0.2.2 tree manager: an id outside the caller tree throws UNAUTHORIZED before any dispose', async () => {
    const root = { id: 'cap-1' };
    const a1 = { id: 'c1', root };
    const foreign = { id: 'x', root: { id: 'other-tree' } };
    const disposed = [];
    const { runtime } = treeHost(
        new Map([['c1', a1], ['x', foreign]]),
        async (activation) => { disposed.push(activation); },
        root,
    );

    await assert.rejects(() => drainMemberChildren(runtime, root, ['c1', 'x']), (error) => {
        assert.equal(error.code, 'UNAUTHORIZED');
        assert.match(error.message, /"x"/);
        return true;
    });
    assert.deepEqual(disposed, [], 'validation must finish before the first dispose');
});

test('0.2.2 tree manager: a failed teardown does not stop the others and surfaces ACTIVATION_TEARDOWN_FAILED', async () => {
    const root = { id: 'cap-1' };
    const a1 = { id: 'c1', root };
    const a2 = { id: 'c2', root };
    const disposed = [];
    const { runtime } = treeHost(
        new Map([['c1', a1], ['c2', a2]]),
        async (activation) => {
            if (activation === a1)
                throw new Error('close failed');
            disposed.push(activation);
        },
        root,
    );

    await assert.rejects(() => drainMemberChildren(runtime, root, ['c1', 'c2']), (error) => {
        assert.equal(error.code, 'ACTIVATION_TEARDOWN_FAILED');
        assert.match(error.message, /close failed/);
        return true;
    });
    assert.deepEqual(disposed, [a2], 'every activation must settle even after one fails');
});

// --- (c) no stop path ------------------------------------------------------

test('host with no drain path: preflight and drain both throw unsupported', async () => {
    const runtime = { manager: { resident: new Map() } };

    assert.throws(() => assertMemberStopSupported(runtime), UNSUPPORTED);
    await assert.rejects(() => drainMemberChildren(runtime, { id: 'cap-1' }, ['c1']), UNSUPPORTED);
});

test('agent_teams_delete: refuses before any durable mutation when the host cannot stop members', async () => {
    await withWorkspace('at164-del-unsupported-', async (workspace) => {
        const stateRoot = join(workspace, '.agent-teams');
        await writeTeam(stateRoot, 't164');

        const { tool, exec } = await bootDelete(workspace, fakeSubagents());
        await assert.rejects(() => tool.execute({}, exec), UNSUPPORTED);

        const team = await readTeamFile(stateRoot, 't164');
        assert.equal(team.phase, 'running');
        assert.equal(team.members[0].status, 'idle', 'no member may be marked removed');
        await missing(join(stateRoot, 'archive'));
    });
});

test('haltTeamWork: refuses before the halted boundary is written when the host cannot stop members', async () => {
    await withWorkspace('at164-halt-unsupported-', async (workspace) => {
        const stateRoot = join(workspace, '.agent-teams');
        await writeTeam(stateRoot, 't164');
        const { ctx } = fakeCtx(fakeSubagents());

        await assert.rejects(() => haltTeamWork({
            ctx,
            stateRoot,
            teamId: 't164',
            captain: captainOf(workspace),
        }), UNSUPPORTED);

        const team = await readTeamFile(stateRoot, 't164');
        assert.equal(team.halted, undefined);
        assert.equal(team.members[0].status, 'idle');
    });
});

// --- delete/halt end to end on a 0.2.2 tree host --------------------------

test('agent_teams_delete: 0.2.2 host disposes the member and archives the team', async () => {
    await withWorkspace('at164-del-tree-', async (workspace) => {
        const stateRoot = join(workspace, '.agent-teams');
        await writeTeam(stateRoot, 't164');
        const captain = captainOf(workspace);
        const root = { id: captain.session.id, session: captain.session };
        const activation = { id: 'child-1', root };
        const disposed = [];
        const subagents = fakeSubagents({
            rootOf: (caller) => {
                assert.equal(caller, captain, 'the captain session must be the drain parent');
                return root;
            },
            manager: {
                resident: new Map([['child-1', activation]]),
                dispose: async (item) => { disposed.push(item); },
            },
        });
        const { tool, exec } = await bootDelete(workspace, subagents, captain);

        const result = await tool.execute({}, exec);

        assert.deepEqual(result, { deleted: true, team_name: 't164' });
        assert.deepEqual(disposed, [activation]);
        const archived = JSON.parse(await readFile(join(stateRoot, 'archive', 't164', 'team.json'), 'utf8'));
        assert.equal(archived.members[0].status, 'removed');
        await missing(join(stateRoot, 't164'));
    });
});

test('agent_teams_delete: a teardown failure still archives, then surfaces the error', async () => {
    await withWorkspace('at164-del-teardown-', async (workspace) => {
        const stateRoot = join(workspace, '.agent-teams');
        await writeTeam(stateRoot, 't164');
        const captain = captainOf(workspace);
        const root = { id: captain.session.id, session: captain.session };
        const subagents = fakeSubagents({
            rootOf: () => root,
            manager: {
                resident: new Map([['child-1', { id: 'child-1', root }]]),
                dispose: async () => { throw new Error('close failed'); },
            },
        });
        const { tool, exec } = await bootDelete(workspace, subagents);

        await assert.rejects(() => tool.execute({}, exec), (error) => {
            assert.equal(error.code, 'ACTIVATION_TEARDOWN_FAILED');
            return true;
        });

        const archived = JSON.parse(await readFile(join(stateRoot, 'archive', 't164', 'team.json'), 'utf8'));
        assert.equal(archived.members[0].status, 'removed');
        await missing(join(stateRoot, 't164'));
    });
});

test('haltTeamWork: 0.2.2 host writes the halted boundary and drains the member', async () => {
    await withWorkspace('at164-halt-tree-', async (workspace) => {
        const stateRoot = join(workspace, '.state');
        await writeTeam(stateRoot, 't164');
        const captain = captainOf(workspace);
        const root = { id: captain.session.id, session: captain.session };
        const activation = { id: 'child-1', root };
        const disposed = [];
        const { ctx } = fakeCtx(fakeSubagents({
            rootOf: () => root,
            manager: {
                resident: new Map([['child-1', activation]]),
                dispose: async (item) => { disposed.push(item); },
            },
        }));

        const result = await haltTeamWork({ ctx, stateRoot, teamId: 't164', captain });

        assert.equal(result.alreadyHalted, false);
        assert.deepEqual(disposed, [activation]);
        assert.equal(captain.cancels, 2, 'the stop boundary closes before and after the drain');
        const team = await readTeamFile(stateRoot, 't164');
        assert.equal(team.halted, true);
    });
});
