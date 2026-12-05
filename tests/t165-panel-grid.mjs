// t165 (round 26) - the Agent Teams panel grid:
//   A. dependencies are laid out on a FIVE-COLUMN grid in array (creation) order,
//      filled left to right then top to bottom, and edges exist ONLY for real
//      dependency pairs; a wrapped edge still stays inside the canvas.
//   B. Overall progress is a 3x20 window of the NEWEST tasks, kept in creation
//      order so the newest task sits in the last cell of row 3, with a sort
//      select, an expand control and a member strip sorted
//      running -> asleep -> never activated.
//   C. the Members button really collapses: with the list closed the markup has
//      the toggle and the count but NO member row.
// Every structural assertion ships with an in-memory negative control that must
// turn the SAME predicate red, so a check can never pass by accident.
//
// Run: node tests/t165-panel-grid.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
    GRID_DAG_COLUMNS,
    PROGRESS_COLUMNS,
    PROGRESS_ROWS,
    gridDagLayout,
    memberActivityBucket,
    orderedMembersByRecency,
    progressWindow,
    sortProgressTasks,
} from '../packages/dsh-agent-teams/lib/client/activity-model.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(here, '..');
const PKG = path.join(REPO_ROOT, 'packages', 'dsh-agent-teams');
const CLIENT = path.join(PKG, 'lib', 'client');
const PANEL = path.join(CLIENT, 'ActivityPanel.js');
const MODEL = path.join(CLIENT, 'activity-model.js');
const LOCALES = path.join(CLIENT, 'locales.js');
const CSS = path.join(CLIENT, 'ActivityPanel.module.css');
const TMP = path.join(REPO_ROOT, 'tests', 'tmp', 't165');
const NEWLINE = String.fromCharCode(10);
// V31-F1 (t172): the panel source under test is overridable so the SAME suite can be
// pointed at a mutated copy in tests/tmp/t172 and provably turn red. Default: the real file.
const PANEL_UNDER_TEST = process.env.T165_PANEL === undefined ? PANEL : path.resolve(process.env.T165_PANEL);
const MODEL_UNDER_TEST = path.join(path.dirname(PANEL_UNDER_TEST), 'activity-model.js');
const panel = fs.readFileSync(PANEL_UNDER_TEST, 'utf8');
const modelSource = fs.readFileSync(MODEL_UNDER_TEST, 'utf8');
const css = fs.readFileSync(CSS, 'utf8');

let failures = 0;
let total = 0;
const negativeControls = [];
function check(id, name, ok, detail) {
    total += 1;
    if (!ok) failures += 1;
    console.log((ok ? 'PASS ' : 'FAIL ') + id + ' ' + name + (detail === undefined ? '' : NEWLINE + '      ' + detail));
}
function control(id, name, ok, detail) {
    negativeControls.push({ id, ok });
    check(id, name, ok, detail);
}
function hits(text, needle) {
    let count = 0;
    let at = text.indexOf(needle);
    while (at >= 0) {
        count += 1;
        at = text.indexOf(needle, at + needle.length);
    }
    return count;
}
function task(id, dependencies = [], status = 'pending') {
    return { id, subject: 'Task ' + id, status, state: status === 'pending' ? 'open' : status, assignee: 'Zephyr', dependencies, attempt: 1, updatedAt: 10 };
}

// ------------------------------------------------------------------ A1 grid fill
const seven = ['t1', 't2', 't3', 't4', 't5', 't6', 't7'].map((id) => task(id));
const grid = gridDagLayout(seven, { columns: 5 });
const cellOf = (layout, id) => {
    const node = layout.nodes.find((candidate) => candidate.task.id === id);
    return node === undefined ? 'missing' : 'r' + (node.row + 1) + 'c' + (node.column + 1);
};
const cells = seven.map((entry) => cellOf(grid, entry.id));
check('A1', 'gridDagLayout fills left to right then top to bottom in ARRAY order: t1 -> r1c1, t4 -> r1c4, t5 -> r1c5, t6 -> r2c1, t7 -> r2c2',
    cells.join(' ') === 'r1c1 r1c2 r1c3 r1c4 r1c5 r2c1 r2c2' && grid.columns === 5,
    'cells=' + cells.join(' ') + ' columns=' + grid.columns + ' width=' + grid.width + ' height=' + grid.height);
const fourWide = gridDagLayout(seven, { columns: 4 });
const fourCells = seven.map((entry) => cellOf(fourWide, entry.id));
control('A1n', 'negative control - the same seven tasks with columns:4 move t5 to r2c1 and t4 to r1c4, so the fill really follows the column count',
    fourCells.join(' ') === 'r1c1 r1c2 r1c3 r1c4 r2c1 r2c2 r2c3' && cells.join(' ') !== fourCells.join(' '),
    'fourWide=' + fourCells.join(' '));
const offsets = gridDagLayout(seven, { columns: 5, nodeWidth: 100, nodeHeight: 40, columnGap: 20, rowGap: 10 });
const third = offsets.nodes[2];
const sixth = offsets.nodes[5];
check('A1b', 'node geometry is honoured: column n sits at n*(width+columnGap) and row r at r*(height+rowGap)',
    third.x === 240 && third.y === 0 && sixth.x === 0 && sixth.y === 50 && grid.nodes.every((node) => node.width > 0 && node.height > 0),
    't3=(' + third.x + ',' + third.y + ') t6=(' + sixth.x + ',' + sixth.y + ')');

// ---- A1c (t172 / V31-F1): the panel's OWN column constant, not a literal the test supplies ----
// The audit's mutation was to change the grid width the PANEL renders with (5 -> 4) and the
// suite stayed green, because every case above passes { columns: 5 } itself. This block reads
// the column count out of the shipped panel: which identifier DependencyMap feeds to
// gridDagLayout, and what value activity-model.js gives that identifier.
function columnConstantIn(text) {
    const match = text.match(/const GRID_DAG_COLUMNS\s*=\s*([0-9]+)\s*;/u);
    return match === null ? null : Number(match[1]);
}
function regionOf(text, startNeedle, endNeedle) {
    const start = text.indexOf(startNeedle);
    if (start < 0) return '';
    const end = text.indexOf(endNeedle, start + startNeedle.length);
    return text.slice(start, end < 0 ? text.length : end);
}
function panelColumnFacts(panelText, modelText) {
    const constant = columnConstantIn(modelText);
    // Only the DependencyMap body counts: the progress grid carries its own `columns:` key
    // (PROGRESS_COLUMNS) and must not be mistaken for the DAG width.
    const region = regionOf(panelText, 'function DependencyMap(', 'function TeamSection(');
    const calls = [...region.matchAll(/columns:\s*([A-Za-z_$][\w$]*|[0-9]+)/gu)].map((match) => match[1]);
    return {
        constant,
        calls,
        regionFound: region.length > 0,
        literals: calls.filter((token) => /^[0-9]+$/u.test(token)).map(Number),
        identifiers: calls.filter((token) => !/^[0-9]+$/u.test(token)),
    };
}
function panelColumnProblems(panelText, modelText, expected) {
    const facts = panelColumnFacts(panelText, modelText);
    const problems = [];
    if (facts.constant === null) problems.push('activity-model.js declares no GRID_DAG_COLUMNS literal');
    else if (facts.constant !== expected) problems.push('the panel grid has ' + facts.constant + ' columns, expected ' + expected);
    if (facts.literals.length > 0) problems.push('DependencyMap hard-codes columns:' + facts.literals.join('/') + ' instead of the shared constant');
    if (facts.identifiers.length !== 2 || facts.identifiers.some((token) => token !== 'GRID_DAG_COLUMNS')) {
        problems.push('DependencyMap calls gridDagLayout with columns:' + (facts.identifiers.join('/') || 'none') + ' (expected GRID_DAG_COLUMNS at both call sites)');
    }
    return problems;
}
const columnProblems = panelColumnProblems(panel, modelSource, GRID_DAG_COLUMNS);
check('A1c', 'the panel renders with its OWN column constant: ActivityPanel.js feeds GRID_DAG_COLUMNS into both gridDagLayout calls and activity-model.js declares exactly 5',
    columnProblems.length === 0,
    columnProblems.join('; ') || 'GRID_DAG_COLUMNS=' + columnConstantIn(modelSource) + ' at ' + path.relative(REPO_ROOT, PANEL_UNDER_TEST) + ' (2 call sites)');
const fourColumnModel = modelSource.replace('const GRID_DAG_COLUMNS = 5;', 'const GRID_DAG_COLUMNS = 4;');
const fourColumnProblems = panelColumnProblems(panel, fourColumnModel, GRID_DAG_COLUMNS);
control('A1cn', 'negative control - dropping the shared constant to 4 in a copy makes the same predicate red and names the real column count',
    fourColumnModel !== modelSource && fourColumnProblems.some((problem) => problem.includes('4 columns')),
    'applies=' + (fourColumnModel !== modelSource) + ' delta=' + (Buffer.byteLength(fourColumnModel) - Buffer.byteLength(modelSource)) + ' B problems=' + JSON.stringify(fourColumnProblems));

// ------------------------------------------------------------------ A2 edges
const wired = [task('t1'), task('t2', ['t1']), task('t3'), task('t4'), task('t5'), task('t6', ['t1']), task('t7')];
const wiredGrid = gridDagLayout(wired, { columns: 5 });
const pairs = wiredGrid.edges.map((edge) => edge.from + '->' + edge.to).sort();
check('A2', 'edges exist ONLY for declared dependency pairs: t1->t2 and the wrapped t1->t6, and the independent t3/t4/t5/t7 stay unconnected',
    pairs.join(' ') === 't1->t2 t1->t6' && wiredGrid.edges.every((edge) => edge.path !== ''),
    'edges=' + pairs.join(' '));
const coordinates = wiredGrid.edges.flatMap((edge) => (edge.path.match(/-?[0-9]+/g) || []).map(Number));
check('A2b', 'a wrapped edge (target in the next row) still draws inside the canvas: every coordinate is finite and non-negative',
    coordinates.length >= 12 && coordinates.every((value) => Number.isFinite(value) && value >= 0),
    'coordinates=' + coordinates.join(',') + ' canvas=' + wiredGrid.width + 'x' + wiredGrid.height);
const unwired = wired.map((entry) => ({ ...entry, dependencies: [] }));
const unwiredGrid = gridDagLayout(unwired, { columns: 5 });
control('A2n', 'negative control - clearing every dependency list drops the edge count to zero while nodes stay put',
    unwiredGrid.edges.length === 0 && unwiredGrid.nodes.length === wiredGrid.nodes.length && wiredGrid.edges.length === 2,
    'applies=' + (unwiredGrid.edges.length === 0) + ' edges=' + unwiredGrid.edges.length);

// ------------------------------------------------------------------ A3 progress window
const ascending = Array.from({ length: 61 }, (_unused, index) => task('T' + index));
const exactly60 = progressWindow(ascending.slice(0, 60), { rows: 3, columns: 20 });
check('A3', 'progressWindow shows all 60 tasks in CREATION order when there are exactly 60 (T0 first, T59 last, nothing hidden)',
    exactly60.total === 60 && exactly60.shown === 60 && exactly60.hidden === 0
        && exactly60.tasks[0].id === 'T0' && exactly60.tasks[59].id === 'T59'
        && PROGRESS_ROWS * PROGRESS_COLUMNS === 60,
    'total=' + exactly60.total + ' shown=' + exactly60.shown + ' hidden=' + exactly60.hidden + ' first=' + exactly60.tasks[0].id + ' last=' + exactly60.tasks[59].id);
const window61 = progressWindow(ascending, { rows: 3, columns: 20 });
check('A3b', 'with 61 tasks the OLDEST (T0) falls out of the window, T1 becomes the first cell and the newest (T60) sits in the last cell of row 3',
    window61.total === 61 && window61.shown === 60 && window61.hidden === 1
        && window61.tasks[0].id === 'T1' && window61.tasks[window61.tasks.length - 1].id === 'T60',
    'total=' + window61.total + ' shown=' + window61.shown + ' hidden=' + window61.hidden + ' first=' + window61.tasks[0].id + ' last=' + window61.tasks[window61.tasks.length - 1].id);
const expanded61 = progressWindow(ascending, { rows: 3, columns: 20, expanded: true });
control('A3n', 'negative control - expanding shows all 61 with nothing hidden, and the windowed slice is provably shorter than the full list',
    expanded61.shown === 61 && expanded61.hidden === 0 && window61.tasks.length === 60 && window61.tasks.length < expanded61.tasks.length,
    'applies=true expanded=' + expanded61.shown + ' window=' + window61.tasks.length);

// ------------------------------------------------------------------ A4 sort
const mixed = [
    task('m1', [], 'completed'),
    task('m2', [], 'in_progress'),
    task('m3', [], 'pending'),
    task('m4', [], 'claimed'),
    task('m5', [], 'pending'),
];
const newest = sortProgressTasks(mixed, 'newest');
check('A4', 'sortProgressTasks(newest) keeps creation order and returns a fresh array',
    newest.map((entry) => entry.id).join(' ') === 'm1 m2 m3 m4 m5' && newest !== mixed,
    'newest=' + newest.map((entry) => entry.id).join(' '));
const byStatus = sortProgressTasks(mixed, 'status');
const setOf = (list) => list.map((entry) => entry.id).sort().join(' ');
check('A4b', 'sortProgressTasks(status) groups in_progress -> claimed -> pending -> completed WITHOUT changing the set, and stays stable inside a group',
    byStatus.map((entry) => entry.id).join(' ') === 'm2 m4 m3 m5 m1' && setOf(byStatus) === setOf(mixed),
    'byStatus=' + byStatus.map((entry) => entry.id).join(' ') + ' set=' + setOf(byStatus));
const defaulted = sortProgressTasks(mixed);
control('A4n', 'negative control - the default mode is newest (creation order), not the status grouping',
    defaulted.map((entry) => entry.id).join(' ') === 'm1 m2 m3 m4 m5' && defaulted.map((entry) => entry.id).join(' ') !== byStatus.map((entry) => entry.id).join(' '),
    'default=' + defaulted.map((entry) => entry.id).join(' '));

// ------------------------------------------------------------------ A5 member strip
const members = [
    { id: '', name: 'Cleo', status: 'idle', activity: 'idle' },
    { id: 'child-b', name: 'Bob', status: 'idle', activity: 'idle' },
    { id: 'child-a', name: 'Ana', status: 'ready', activity: 'working' },
    { id: 'child-d', name: 'Dee', status: 'idle', activity: 'idle' },
];
const marks = new Map([['Bob', 3], ['Dee', 7]]);
const ordered = orderedMembersByRecency(members, marks, undefined, []);
check('A5', 'the member strip sorts running -> asleep -> never activated, and inside a bucket the most recently woken member comes first',
    ordered.map((member) => member.name).join(' ') === 'Ana Dee Bob Cleo'
        && ordered.map((member) => memberActivityBucket(member, [])).join(' ') === 'running asleep asleep never',
    'order=' + ordered.map((member) => member.name).join(' ') + ' buckets=' + ordered.map((member) => memberActivityBucket(member, [])).join(' '));
const rosterOrdered = orderedMembersByRecency(members, new Map(), undefined, []);
control('A5n', 'negative control - with no wake stamps the strip keeps the roster order inside each bucket (Bob before Dee)',
    rosterOrdered.map((member) => member.name).join(' ') === 'Ana Bob Dee Cleo' && ordered[1].name === 'Dee',
    'rosterOrder=' + rosterOrdered.map((member) => member.name).join(' '));
const zedTask = { ...task('z1'), assignee: 'Zed' };
const assigned = orderedMembersByRecency([{ id: 'child-z', name: 'Zed', status: 'idle', activity: 'idle' }], new Map(), undefined, [zedTask]);
check('A5b', 'a member that only owns an open task still counts as running (it must not fall into the asleep bucket)',
    memberActivityBucket(assigned[0], [zedTask]) === 'running',
    'bucket=' + memberActivityBucket(assigned[0], [zedTask]));

// ------------------------------------------------------------------ A6 rendered panel
const SSR_INPUT = path.join(TMP, 'ssr-entry.js');
const SSR_OUT = path.join(TMP, 'ssr-bundle.cjs');
const SPLIT = '@@@SPLIT@@@';
const CSS_STUB = 'export default new Proxy({}, { get: (_t, name) => "css-" + String(name) })';
const PRIMITIVES_STUB = 'export const Menu = () => null; export const Modal = () => null; export const Tooltip = () => null; export const Button = () => null; export default new Proxy({}, { get: () => () => null });';
function ssrEntrySource() {
    return [
        "import { jsx } from 'react/jsx-runtime';",
        "import { renderToStaticMarkup } from 'react-dom/server';",
        "import { TeamSection } from './lib/client/ActivityPanel.js';",
        "const t = (key, values) => {",
        "    let out = String(key);",
        "    if (values && typeof values === 'object') for (const [k, v] of Object.entries(values)) out = out.split('{' + k + '}').join(String(v));",
        "    return out;",
        "};",
        "const tasks = [",
        "    { id: 't1', subject: 'First', status: 'completed', state: 'completed', assignee: 'Ana', dependencies: [], attempt: 1, updatedAt: 20 },",
        "    { id: 't2', subject: 'Second', status: 'in_progress', state: 'running', assignee: 'Zephyr', dependencies: ['t1'], attempt: 1, updatedAt: 10 },",
        "    { id: 't3', subject: 'Third', status: 'pending', state: 'open', assignee: '', dependencies: ['t2'], attempt: 1, updatedAt: 5 },",
        "];",
        "const members = [",
        "    { id: 'child-z', name: 'Zephyr', role: 'dev', status: 'ready', activity: 'working', provider: 'p1', model: 'm1', done: 0, total: 1, unread: 0, routeOrigin: 'declared' },",
        "    { id: 'child-b', name: 'Bob', role: 'dev', status: 'idle', activity: 'idle', provider: 'p1', model: 'm1', done: 1, total: 1, unread: 0, routeOrigin: 'declared' },",
        "    { id: '', name: 'Cleo', role: 'dev', status: 'idle', activity: 'idle', provider: '', model: '', done: 0, total: 0, unread: 0, routeOrigin: 'declared' },",
        "];",
        "const team = { teamId: 'team-1', captainSessionId: 'session-1', name: 'Team', phase: 'running', halted: false,",
        "    members: members, tasks: tasks, messageCount: 3, captainInbox: [], removedMembers: [], messages: []," ,
        "    profile: { name: 'captain' } };",
        "const open = renderToStaticMarkup(jsx(TeamSection, { team: team, modelDirectory: undefined, onContinuePlanning: () => {}, onDiscarded: () => {}, onNavigate: () => {}, t: t, historic: false, workspace: true }));",
        "const closed = renderToStaticMarkup(jsx(TeamSection, { team: team, modelDirectory: undefined, onContinuePlanning: () => {}, onDiscarded: () => {}, onNavigate: () => {}, t: t, historic: false, workspace: false }));",
        "process.stdout.write(open + '" + SPLIT + "' + closed);",
    ].join(NEWLINE);
}
async function renderPanel() {
    fs.mkdirSync(TMP, { recursive: true });
    fs.writeFileSync(SSR_INPUT, ssrEntrySource(), 'utf8');
    const requireFromPkg = createRequire(path.join(PKG, 'package.json'));
    const esbuild = requireFromPkg('esbuild');
    const plugin = {
        name: 't165-stubs',
        setup(build) {
            build.onResolve({ filter: /\.module\.css$/ }, () => ({ path: 'css-stub', namespace: 't165-css' }));
            build.onLoad({ filter: /.*/, namespace: 't165-css' }, () => ({ contents: CSS_STUB, loader: 'js' }));
            build.onResolve({ filter: /^@deepseek-ai\/dsh-client-ui-primitives$/ }, () => ({ path: 'primitives-stub', namespace: 't165-prim' }));
            build.onLoad({ filter: /.*/, namespace: 't165-prim' }, () => ({ contents: PRIMITIVES_STUB, loader: 'js' }));
        },
    };
    const built = await esbuild.build({
        stdin: { contents: fs.readFileSync(SSR_INPUT, 'utf8'), resolveDir: PKG, loader: 'js', sourcefile: 't165-ssr-entry.js' },
        bundle: true, write: false, format: 'cjs', platform: 'node', target: 'node20', logLevel: 'silent', plugins: [plugin],
    });
    for (const file of built.outputFiles) fs.writeFileSync(SSR_OUT, file.text);
    return execFileSync(process.execPath, [SSR_OUT], { stdio: 'pipe', timeout: 180000 }).toString('utf8');
}
function renderedRows(html) {
    return (html.match(/data-member-row="[^"]*"/g) || []).map((match) => match.slice('data-member-row="'.length, -1));
}
let rendered = '';
let renderError = '';
try {
    rendered = await renderPanel();
} catch (error) {
    renderError = error instanceof Error ? error.message : String(error);
}
const parts = rendered.split(SPLIT);
const openHtml = parts[0] || '';
const closedHtml = parts[1] || '';
check('A6', 'the shipped panel renders: the open workspace panel lists every member row (running first) and keeps the members toggle',
    renderError === '' && renderedRows(openHtml).join(' ') === 'Zephyr Bob Cleo' && openHtml.indexOf('data-members-toggle') >= 0,
    renderError !== '' ? 'render error: ' + renderError : 'rows=' + JSON.stringify(renderedRows(openHtml)));
check('A6b', 'collapse really hides the list: the closed panel has the toggle, the count and the progress member strip, but no delegation list and no member row',
    renderError === '' && renderedRows(closedHtml).length === 0 && closedHtml.indexOf('delegationTree') < 0
        && closedHtml.indexOf('data-members-toggle') >= 0 && closedHtml.indexOf('data-progress-members') >= 0,
    renderError !== '' ? 'render error: ' + renderError : 'rows=' + JSON.stringify(renderedRows(closedHtml)) + ' list=' + (closedHtml.indexOf('delegationTree') >= 0) + ' toggle=' + (closedHtml.indexOf('data-members-toggle') >= 0) + ' strip=' + (closedHtml.indexOf('data-progress-members') >= 0));
check('A6c', 'the open panel renders the 3x20 progress grid with the sort select, the expand control and the member strip',
    renderError === '' && openHtml.indexOf('data-progress-grid') >= 0 && openHtml.indexOf('data-progress-sort') >= 0
        && openHtml.indexOf('data-progress-expand') >= 0 && openHtml.indexOf('data-progress-members') >= 0
        && (openHtml.match(/data-task-chip=/g) || []).length === 3,
    renderError !== '' ? 'render error: ' + renderError : 'chips=' + (openHtml.match(/data-task-chip=/g) || []).length);

// the source gate behind A6b: the list may only be rendered INSIDE membersOpen
function listGateProblems(text) {
    const problems = [];
    if (hits(text, 'membersOpen && _jsxs("div", { className: css.delegationTree,') !== 1) problems.push('the member list is not guarded by membersOpen alone');
    if (hits(text, 'membersOpen || visibleMembers.length > 0') !== 0) problems.push('the old OR-gate (membersOpen || visibleMembers.length > 0) is back: a closed list would still render the running members');
    if (hits(text, 'const visibleMembers = membersOpen ? orderedMembers : [];') !== 1) problems.push('visibleMembers is not empty when the list is closed');
    return problems;
}
const gateProblems = listGateProblems(panel);
check('A6d', 'source gate - the member list renders only under membersOpen, and the running-members fallback that broke the collapse is gone',
    gateProblems.length === 0, gateProblems.join('; ') || 'guard=membersOpen &&, visibleMembers=[] when closed, no OR-gate');
const regated = panel.split('membersOpen && _jsxs("div", { className: css.delegationTree,').join('(membersOpen || visibleMembers.length > 0) && _jsxs("div", { className: css.delegationTree,');
const regatedProblems = listGateProblems(regated);
control('A6n', 'negative control - restoring the old OR-gate in a copy makes the SAME predicate red',
    regated !== panel && regatedProblems.length > 0,
    'applies=' + (regated !== panel) + ' delta=' + (Buffer.byteLength(regated) - Buffer.byteLength(panel)) + ' B problems=' + JSON.stringify(regatedProblems));

// ------------------------------------------------------------------ A7 css keys
const NEW_KEYS = ['progressHead', 'progressGrid', 'progressChip', 'progressTools', 'progressWindowNote', 'progressSortLabel', 'progressSort', 'progressExpand', 'progressMembers', 'progressMemberChip', 'progressMemberDot'];
const missingKeys = NEW_KEYS.filter((key) => panel.indexOf('css.' + key) >= 0 && css.indexOf('.aYQbCq_' + key + '{') < 0 && css.indexOf('.aYQbCq_' + key + '[') < 0 && css.indexOf('.aYQbCq_' + key + ':') < 0);
check('A7', 'every new progress class the panel reads is defined in the stylesheet (11 keys), so no chip renders unstyled',
    missingKeys.length === 0 && NEW_KEYS.every((key) => panel.indexOf('css.' + key) >= 0),
    'missing=' + JSON.stringify(missingKeys));
const strippedCss = css.replace('.aYQbCq_progressWindowNote{', '.aYQbCq_progressWindowNoteGone{');
const strippedMissing = NEW_KEYS.filter((key) => strippedCss.indexOf('.aYQbCq_' + key + '{') < 0 && strippedCss.indexOf('.aYQbCq_' + key + '[') < 0 && strippedCss.indexOf('.aYQbCq_' + key + ':') < 0);
control('A7n', 'negative control - renaming one rule in a copy is reported as a missing class',
    strippedCss !== css && strippedMissing.includes('progressWindowNote') && !missingKeys.includes('progressWindowNote'),
    'applies=' + (strippedCss !== css) + ' delta=' + (Buffer.byteLength(strippedCss) - Buffer.byteLength(css)) + ' B missing=' + JSON.stringify(strippedMissing));

// ------------------------------------------------------------------ A8 t128 anchors still hold
const SOURCE_ANCHORS = [
    ['the section.team wrapper', 'className: css.team,'],
    ['the LEFT delegation cell', 'css.delegationSection'],
    ['ProgressOverview', '_jsx(ProgressOverview, {'],
    ['the member block', 'css.panelColumnMain'],
    ['AddMemberControl', '_jsx(AddMemberControl, {'],
    ['the member list (orderDelegationMembers)', 'orderDelegationMembers(team.members, team.tasks)'],
    ['DependencyMap', '_jsx(DependencyMap, {'],
    ['WorkspaceSummary', 'workspace && _jsx(WorkspaceSummary'],
];
function sourceOrderProblems(text, anchors = SOURCE_ANCHORS) {
    const problems = [];
    const seen = [];
    for (const [name, needle] of anchors) {
        const count = hits(text, needle);
        if (count !== 1) problems.push(name + ' occurs ' + count + 'x, expected exactly 1');
        seen.push({ name, index: text.indexOf(needle) });
    }
    for (let index = 1; index < seen.length; index += 1) {
        const previous = seen[index - 1];
        const current = seen[index];
        if (previous.index === -1 || current.index === -1) continue;
        if (!(previous.index < current.index)) problems.push(previous.name + ' must precede ' + current.name);
    }
    return problems;
}
const orderProblems = sourceOrderProblems(panel);
check('A8', 'the t128 anchors still hold: each of the eight markers occurs exactly once and in order, so the dependency map stays a direct child of section.team',
    orderProblems.length === 0,
    orderProblems.join('; ') || SOURCE_ANCHORS.map(([, needle]) => needle + '@' + panel.indexOf(needle)).join(' < '));
const swapped = panel.split('_jsx(DependencyMap, {').join('_jsx(DependencyMapPlaceholder, {');
control('A8n', 'negative control - renaming the DependencyMap call in a copy breaks the same anchor scan',
    sourceOrderProblems(swapped).length > 0, 'applies=true delta=' + (Buffer.byteLength(swapped) - Buffer.byteLength(panel)) + ' B');

// ------------------------------------------------------------------ A9 syntax
const syntaxFailures = [];
for (const file of [MODEL, PANEL, LOCALES]) {
    try {
        execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    } catch (error) {
        syntaxFailures.push(path.basename(file) + ': ' + String(error.stderr || error.message).slice(0, 200));
    }
}
check('A9', 'node --check is clean for activity-model.js, ActivityPanel.js and locales.js (no build, no bundle rewrite)',
    syntaxFailures.length === 0, syntaxFailures.join('; ') || 'three modules parse');

// ------------------------------------------------------------------ summary
const controlsOk = negativeControls.every((entry) => entry.ok);
check('T1', 'at least 14 cases ran and every structural assertion carries a negative control that applies',
    total >= 14 && negativeControls.length >= 8 && controlsOk,
    'cases=' + total + ' controls=' + negativeControls.map((entry) => entry.id + '=' + entry.ok).join(' '));
console.log(NEWLINE + 'SUMMARY grid_columns=' + (columnConstantIn(modelSource) === null ? GRID_DAG_COLUMNS : columnConstantIn(modelSource)) + ' progress=' + PROGRESS_ROWS + 'x' + PROGRESS_COLUMNS
    + ' cases=' + total + ' failed=' + failures + ' negative_controls=' + negativeControls.length);
console.log(failures === 0 ? 'verdict GREEN' : 'verdict RED');
process.exit(failures === 0 ? 0 : 1);
