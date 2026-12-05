/** Pure relationship projections used by the AgentTeams activity panel. */
/** Reference-panel geometry: narrow nodes with enough room for curved edges. */
export const COMPACT_DAG_NODE_WIDTH = 92;
export const COMPACT_DAG_NODE_HEIGHT = 30;
export const COMPACT_DAG_COLUMN_GAP = 26;
export const COMPACT_DAG_ROW_GAP = 8;
/** Compact `provider/model` route, or just the model when the provider is absent. */
export function memberRouteLabel(member) {
    if (member === undefined)
        return '';
    const provider = member.provider?.trim() ?? '';
    const model = member.model?.trim() ?? '';
    if (provider !== '' && model !== '')
        return `${provider}/${model}`;
    return model;
}
/**
 * Compact route shown on a running task. Prefer the task's own snapshot
 * field; fall back to the assignee member when older hosts omit it.
 */
export function taskModelLabel(task, members) {
    const direct = task.model?.trim() ?? '';
    if (direct !== '')
        return direct;
    return memberRouteLabel(members.find((candidate) => candidate.name === task.assignee));
}
/** Short model id for tight DAG/chip surfaces (`openai/gpt-5.6-sol` → `gpt-5.6-sol`). */
export function compactModelLabel(route) {
    const trimmed = route.trim();
    if (trimmed === '')
        return '';
    const slash = trimmed.lastIndexOf('/');
    return slash === -1 ? trimmed : trimmed.slice(slash + 1);
}
/** A live team the current captain still owns and has not halted. */
export function liveCaptainTeam(teams, sessionId) {
    const owner = sessionId?.trim() ?? '';
    if (owner === '')
        return undefined;
    return teams.find((team) => team.captainSessionId === owner && team.halted !== true);
}
/**
 * Latest terminal-task `updatedAt` owned by one member.
 * @param memberName - member whose owned tasks are scanned.
 * @param tasks - team tasks carrying durable `updatedAt` stamps.
 * @returns the newest terminal stamp, or undefined when the member owns none.
 */
export function memberFinishedAt(memberName, tasks) {
    let latest;
    for (const task of tasks) {
        if (task.assignee !== memberName)
            continue;
        if (task.status !== 'completed' && task.status !== 'failed' && task.status !== 'cancelled')
            continue;
        const stamp = task.updatedAt;
        if (typeof stamp !== 'number' || !Number.isFinite(stamp))
            continue;
        if (latest === undefined || stamp > latest)
            latest = stamp;
    }
    return latest;
}
/** Whether a member still has live work (running activity or an open task). */
function memberIsRunning(member, tasks) {
    if (member.activity === 'working' || member.status === 'working')
        return true;
    return tasks.some((task) => task.assignee === member.name
        && (task.status === 'pending' || task.status === 'claimed' || task.status === 'in_progress'));
}
/**
 * Order the delegation member list for issue #192.
 *
 * Running members keep their incoming relative order and come first; finished
 * members follow sorted by finish time, newest first. Members without a
 * derivable finish time keep their incoming relative order after the stamped
 * ones, so an older host that omits stamps never reorders them randomly.
 * @param members - delegation roster in snapshot order.
 * @param tasks - team tasks carrying durable `updatedAt` stamps.
 * @returns the members in display order.
 */
export function orderDelegationMembers(members, tasks) {
    const running = [];
    const finishedStamped = [];
    const finishedUnstamped = [];
    members.forEach((member, index) => {
        if (memberIsRunning(member, tasks)) {
            running.push({ member, index });
            return;
        }
        const finishedAt = memberFinishedAt(member.name, tasks);
        if (finishedAt === undefined)
            finishedUnstamped.push({ member, index });
        else
            finishedStamped.push({ member, index, finishedAt });
    });
    finishedStamped.sort((left, right) => right.finishedAt - left.finishedAt || left.index - right.index);
    return [
        ...running,
        ...finishedStamped,
        ...finishedUnstamped,
    ].map((entry) => entry.member);
}
/** Whether the captain chat should keep showing the in-progress banner. */
export function teamIsActive(team) {
    if (team.halted === true || team.phase === 'staged')
        return false;
    if (team.members.some((member) => member.activity === 'working' || member.status === 'working'))
        return true;
    if (team.tasks.some((task) => task.status === 'pending' || task.status === 'claimed' || task.status === 'in_progress'))
        return true;
    return team.members.length > 0 && team.tasks.length === 0;
}
/** Compact banner copy: running members, otherwise the current planning state. */
export function teamProgressSummary(team, separator) {
    const workingMembers = team.members.filter((member) => member.activity === 'working' || member.status === 'working');
    const runningTasks = team.tasks.filter((task) => task.status === 'claimed' || task.status === 'in_progress');
    const labels = runningTasks.map((task) => task.subject.trim() || task.id).filter((label) => label !== '');
    if (workingMembers.length > 0 || labels.length > 0) {
        return {
            working: Math.max(workingMembers.length, labels.length),
            detail: labels.slice(0, 2).join(separator),
        };
    }
    if (team.tasks.length === 0)
        return { working: 0, detail: '' };
    return { working: 0, detail: '' };
}
/** Use a fill-width grid when the task graph has no real dependency edges. */
export function usesParallelTaskGrid(tasks) {
    if (tasks.length === 0)
        return false;
    const taskIds = new Set(tasks.map((task) => task.id));
    return tasks.every((task) => task.dependencies.every((dependency) => !taskIds.has(dependency)));
}
/**
 * Whether an expanded activity panel still belongs to the current session.
 *
 * The panel is mounted in the root-scoped shell overlay, so React does not
 * remount it when the conversation route changes. Ownership keeps an expanded
 * panel from leaking onto the new-session screen (or another conversation)
 * while its local open state is being reset.
 */
export function activityPanelExpandedForSession(open, owner, current) {
    return open && owner !== undefined && owner === current;
}
/**
 * Auto-expand only for live teams that appear after the current session's
 * initial restore pass. Replayed cards, archived teams, and live teams restored
 * while reopening a conversation must remain behind the collapsed badge.
 */
export function activityPanelShouldAutoExpand({ alreadyAutoOpened, pageSettled, restoreComplete, previousLiveTeamIds, currentLiveTeamIds, }) {
    return !alreadyAutoOpened
        && pageSettled
        && restoreComplete
        && currentLiveTeamIds.some((teamId) => !previousLiveTeamIds.has(teamId));
}
/**
 * Resolve the task whose dependency chain should be highlighted.
 *
 * A pinned task is an explicit user choice. Keyboard focus takes precedence
 * over delayed pointer intent so an older hover timer cannot steal the active
 * chain from someone navigating the task map with the keyboard.
 */
export function dependencyFocusTaskId(pinnedTaskId, keyboardTaskId, hoverTaskId) {
    return pinnedTaskId ?? keyboardTaskId ?? hoverTaskId;
}
/** Group tasks by their precomputed dependency depth. */
export function taskStages(tasks) {
    const byDepth = new Map();
    for (const task of tasks) {
        const depth = Number.isFinite(task.depth) ? Math.max(0, Math.floor(task.depth)) : 0;
        const stage = byDepth.get(depth) ?? [];
        stage.push(task);
        byDepth.set(depth, stage);
    }
    return [...byDepth.entries()]
        .sort(([left], [right]) => left - right)
        .map(([depth, stageTasks]) => ({
        depth,
        tasks: stageTasks.slice().sort((left, right) => left.id.localeCompare(right.id, 'en', { numeric: true })),
    }));
}
/**
 * Lay tasks out as the reference panel's compact left-to-right DAG.
 *
 * Columns are dependency-depth stages. Rows are stable task-id order within
 * each stage. Edges use cubic curves so fan-in remains readable without
 * turning every task into a large card.
 */
export function compactDagLayout(tasks, dimensions) {
    const nodeWidth = dimensions?.nodeWidth ?? COMPACT_DAG_NODE_WIDTH;
    const nodeHeight = dimensions?.nodeHeight ?? COMPACT_DAG_NODE_HEIGHT;
    const columnGap = dimensions?.columnGap ?? COMPACT_DAG_COLUMN_GAP;
    const rowGap = dimensions?.rowGap ?? COMPACT_DAG_ROW_GAP;
    const stages = taskStages(tasks);
    const positions = new Map();
    const nodes = [];
    for (const [column, stage] of stages.entries()) {
        for (const [row, task] of stage.tasks.entries()) {
            const x = column * (nodeWidth + columnGap);
            const y = row * (nodeHeight + rowGap);
            positions.set(task.id, { x, y });
            nodes.push({ task, x, y });
        }
    }
    const edges = [];
    for (const task of tasks) {
        const target = positions.get(task.id);
        if (target === undefined)
            continue;
        for (const dependency of task.dependencies) {
            const source = positions.get(dependency);
            if (source === undefined)
                continue;
            const x1 = source.x + nodeWidth;
            const y1 = source.y + nodeHeight / 2;
            const x2 = target.x;
            const y2 = target.y + nodeHeight / 2;
            edges.push({
                from: dependency,
                to: task.id,
                path: `M${x1} ${y1}C${x1 + 14} ${y1},${x2 - 14} ${y2},${x2} ${y2}`,
            });
        }
    }
    const rows = Math.max(1, ...stages.map((stage) => stage.tasks.length));
    return {
        width: stages.length === 0
            ? 0
            : stages.length * nodeWidth + (stages.length - 1) * columnGap,
        height: stages.length === 0
            ? 0
            : rows * nodeHeight + (rows - 1) * rowGap,
        nodes,
        edges,
    };
}
/**
 * Return the complete upstream/downstream chain around one task.
 *
 * Traversal uses both dependency directions and remains cycle-safe, so the UI
 * can highlight every handoff related to the focused task even if malformed
 * durable data contains a cycle.
 */
export function relatedTaskIds(taskId, tasks) {
    const byId = new Map(tasks.map((task) => [task.id, task]));
    if (!byId.has(taskId))
        return new Set();
    const dependents = new Map();
    for (const task of tasks) {
        for (const dependency of task.dependencies) {
            const targets = dependents.get(dependency) ?? [];
            targets.push(task.id);
            dependents.set(dependency, targets);
        }
    }
    const related = new Set();
    const upstreamSeen = new Set();
    const downstreamSeen = new Set();
    const visitUpstream = (id) => {
        if (upstreamSeen.has(id))
            return;
        upstreamSeen.add(id);
        related.add(id);
        for (const dependency of byId.get(id)?.dependencies ?? [])
            visitUpstream(dependency);
    };
    const visitDownstream = (id) => {
        if (downstreamSeen.has(id))
            return;
        downstreamSeen.add(id);
        related.add(id);
        for (const dependent of dependents.get(id) ?? [])
            visitDownstream(dependent);
    };
    visitUpstream(taskId);
    visitDownstream(taskId);
    return related;
}
/** Five columns filled left to right, then top to bottom (round 26 grid). */
export const GRID_DAG_COLUMNS = 5;
const GRID_DAG_NODE_WIDTH = 164;
const GRID_DAG_NODE_HEIGHT = 76;
const GRID_DAG_COLUMN_GAP = 36;
const GRID_DAG_ROW_GAP = 16;
/** Elbow edge between two grid nodes: horizontal stubs, then a vertical run. */
function gridEdgePath(from, to) {
    const x1 = from.x + from.width;
    const y1 = from.y + from.height / 2;
    const x2 = to.x;
    const y2 = to.y + to.height / 2;
    // Forward edge: step right, run down the lane, step into the target edge.
    if (x2 > x1 + 24) {
        const lane = y1 + (y2 - y1) / 2;
        return `M${x1} ${y1}L${x1 + 12} ${y1}L${x1 + 12} ${lane}L${x2 - 12} ${lane}L${x2 - 12} ${y2}L${x2} ${y2}`;
    }
    // Same column, or wrapped to an earlier column: drop into the gutter below
    // this row, cross to the target column, then enter its top edge.
    const lane = from.y + from.height + (to.y > from.y + from.height ? 0 : 8) / 2;
    const entry = to.x + to.width / 2;
    return `M${x1} ${y1}L${x1 + 12} ${y1}L${x1 + 12} ${lane}L${entry} ${lane}L${entry} ${to.y}`;
}
/**
 * Lay tasks out on a fixed column grid in ARRAY ORDER (creation order).
 *
 * Task 1 lands in row 1 column 1, task 5 in row 1 column 5, task 6 wraps to
 * row 2 column 1. Edges are emitted ONLY for a declared dependency whose
 * source is also on the grid, so independent tasks stay unconnected.
 * @param tasks - team tasks in creation order.
 * @param options - column count and node geometry.
 * @returns geometry plus the per-node column/row/x/y and the edges to draw.
 */
export function gridDagLayout(tasks, options = {}) {
    const columns = Math.max(1, Math.floor(options.columns ?? GRID_DAG_COLUMNS));
    const nodeWidth = options.nodeWidth ?? GRID_DAG_NODE_WIDTH;
    const nodeHeight = options.nodeHeight ?? GRID_DAG_NODE_HEIGHT;
    const columnGap = options.columnGap ?? GRID_DAG_COLUMN_GAP;
    const rowGap = options.rowGap ?? GRID_DAG_ROW_GAP;
    const nodes = tasks.map((task, index) => ({
        task,
        column: index % columns,
        row: Math.floor(index / columns),
        x: (index % columns) * (nodeWidth + columnGap),
        y: Math.floor(index / columns) * (nodeHeight + rowGap),
        width: nodeWidth,
        height: nodeHeight,
    }));
    const positioned = new Map(nodes.map((node) => [node.task.id, node]));
    const edges = [];
    for (const node of nodes) {
        for (const dependency of node.task.dependencies) {
            const source = positioned.get(dependency);
            if (source === undefined || source === node)
                continue;
            edges.push({ from: dependency, to: node.task.id, path: gridEdgePath(source, node) });
        }
    }
    const usedColumns = Math.min(tasks.length, columns);
    const rows = Math.ceil(tasks.length / columns);
    return {
        width: tasks.length === 0 ? 0 : usedColumns * nodeWidth + Math.max(0, usedColumns - 1) * columnGap,
        height: tasks.length === 0 ? 0 : rows * nodeHeight + Math.max(0, rows - 1) * rowGap,
        columns,
        nodes,
        edges,
    };
}
/** Overall-progress window: three rows of twenty chips. */
export const PROGRESS_ROWS = 3;
export const PROGRESS_COLUMNS = 20;
/** Task order inside the window; 'newest' keeps creation order, 'status' groups by state. */
const PROGRESS_STATUS_WEIGHT = {
    in_progress: 0,
    claimed: 1,
    pending: 2,
    failed: 3,
    cancelled: 4,
    completed: 5,
};
/**
 * Slice the newest N tasks (N = rows x columns) for the Overall progress grid.
 *
 * The slice keeps creation order ascending, so the newest task sits in the
 * LAST cell of row 3, exactly where the round-26 brief puts it.
 * @param tasks - team tasks in creation order, oldest first.
 * @param options - rows, columns and whether the caller expanded to all tasks.
 * @returns the total, how many are shown, how many are hidden, and the slice.
 */
export function progressWindow(tasks, options = {}) {
    const rows = Math.max(1, Math.floor(options.rows ?? PROGRESS_ROWS));
    const columns = Math.max(1, Math.floor(options.columns ?? PROGRESS_COLUMNS));
    const capacity = rows * columns;
    const total = tasks.length;
    const showAll = options.expanded === true || options.showAll === true;
    const shown = showAll ? total : Math.min(total, capacity);
    return { total, shown, hidden: total - shown, tasks: tasks.slice(total - shown) };
}
/**
 * Order the SAME set of tasks for display. 'newest' is creation order
 * (oldest first, newest last); 'status' groups by state, stable within a group.
 * @param tasks - tasks already sliced by progressWindow.
 * @param mode - 'newest' (default) or 'status'.
 */
export function sortProgressTasks(tasks, mode = 'newest') {
    if (mode !== 'status')
        return tasks.slice();
    return tasks
        .map((task, index) => ({ task, index, weight: PROGRESS_STATUS_WEIGHT[task.status] ?? 6 }))
        .sort((left, right) => left.weight - right.weight || left.index - right.index)
        .map((entry) => entry.task);
}
/** Member bucket for the roster strip: running, asleep, or never activated. */
export function memberActivityBucket(member, tasks = []) {
    if (memberIsRunning(member, tasks))
        return 'running';
    if (member.id !== '' || member.status === 'removed')
        return 'asleep';
    return 'never';
}
/**
 * Sort the member strip running -> asleep -> never activated, most recently
 * woken first inside each bucket, roster order when no wake stamp exists.
 * @param members - delegation roster in snapshot order.
 * @param recency - Map (or plain object) of member name -> wake sequence number.
 * @param rosterOrder - base order from orderDelegationMembers; members order when absent.
 * @param tasks - team tasks, used to treat an assigned member as running.
 */
export function orderedMembersByRecency(members, recency, rosterOrder, tasks = []) {
    const base = Array.isArray(rosterOrder) && rosterOrder.length === members.length
        ? rosterOrder.slice()
        : members.slice();
    const stampOf = (member) => {
        if (recency instanceof Map)
            return recency.get(member.name);
        return recency?.[member.name];
    };
    const buckets = { running: [], asleep: [], never: [] };
    base.forEach((member, index) => {
        const bucket = memberActivityBucket(member, tasks);
        buckets[bucket].push({ member, index, stamp: stampOf(member) });
    });
    const byWake = (left, right) => {
        const leftStamp = typeof left.stamp === 'number' ? left.stamp : -1;
        const rightStamp = typeof right.stamp === 'number' ? right.stamp : -1;
        return rightStamp - leftStamp || left.index - right.index;
    };
    buckets.running.sort(byWake);
    buckets.asleep.sort(byWake);
    return [...buckets.running, ...buckets.asleep, ...buckets.never].map((entry) => entry.member);
}
