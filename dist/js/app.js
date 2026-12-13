import { analyze, parseMessages, priority, formatDeadline, localDate, csv, ics } from './engine.js';
import { sample } from './sample.js';
import { categories, uid } from './types.js';
if (!React.Fragment)
    React.Fragment = (props) => props.children;
const zones = ['Asia/Kolkata', 'UTC', 'Asia/Dubai', 'Asia/Singapore', 'Europe/London', 'America/New_York', 'America/Los_Angeles'];
const nav = [['investigate', '⌕', 'New investigation'], ['dashboard', '▦', 'Caseboard'], ['calendar', '▤', 'Calendar'], ['history', '▱', 'Case archives'], ['settings', '⚙', 'Settings']];
const dateLabel = (s) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const getStore = () => { try {
    const x = JSON.parse(localStorage.getItem('chat-detective-v1') || '{}');
    return { tasks: Array.isArray(x.tasks) ? x.tasks : [], cases: Array.isArray(x.cases) ? x.cases : [], zone: zones.includes(x.zone) ? x.zone : 'Asia/Kolkata', error: '' };
}
catch {
    return { tasks: [], cases: [], zone: 'Asia/Kolkata', error: 'Saved data could not be loaded. Storage may be unavailable.' };
} };
function download(name, content, type) { const url = URL.createObjectURL(new Blob([content], { type })); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function csvChat(text) { const rows = []; let row = [], cell = '', quoted = false; for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
        if (quoted && text[i + 1] === '"') {
            cell += '"';
            i++;
        }
        else
            quoted = !quoted;
    }
    else if (c === ',' && !quoted) {
        row.push(cell);
        cell = '';
    }
    else if (c === '\n' && !quoted) {
        row.push(cell.replace(/\r$/, ''));
        rows.push(row);
        row = [];
        cell = '';
    }
    else
        cell += c;
} if (quoted)
    throw Error('CSV contains an unfinished quoted field.'); if (cell || row.length) {
    row.push(cell);
    rows.push(row);
} const head = rows[0]?.map(s => s.trim().toLowerCase().replace(/^\uFEFF/, '')) || []; const message = head.findIndex(s => ['message', 'text', 'content', 'chat'].includes(s)), sender = head.findIndex(s => ['sender', 'author', 'name'].includes(s)), stamp = head.findIndex(s => ['timestamp', 'date', 'datetime'].includes(s)); if (message < 0)
    throw Error('CSV needs a message, text, content or chat column.'); return rows.slice(1).filter(r => r[message]?.trim()).map(r => `${stamp >= 0 && r[stamp] ? r[stamp] + ' - ' : ''}${sender >= 0 && r[sender] ? r[sender] : 'Unknown'}: ${r[message]}`).join('\n'); }
const Logo = () => React.createElement("div", { className: "logo" },
    React.createElement("span", { className: "logo-mark" },
        React.createElement("svg", { viewBox: "0 0 40 40", fill: "none", "aria-hidden": "true" },
            React.createElement("path", { d: "M8 8h23v17H18l-6 5v-5H8z", stroke: "currentColor", strokeWidth: "1.5" }),
            React.createElement("circle", { cx: "23", cy: "18", r: "6", stroke: "currentColor", strokeWidth: "1.7" }),
            React.createElement("path", { d: "m27.5 22.5 7 7M20 18l2 2 4-4", stroke: "currentColor", strokeWidth: "1.6", strokeLinecap: "round" }))),
    React.createElement("span", null,
        "Chat Detective",
        React.createElement("small", null, "ACADEMIC INTELLIGENCE")));
const Empty = ({ title, body, action }) => React.createElement("div", { className: "empty" },
    React.createElement("span", { className: "empty-icon" }, "\u2315"),
    React.createElement("h3", null, title),
    React.createElement("p", null, body),
    action);
class App extends React.Component {
    constructor() {
        super(...arguments);
        this.state = { ...getStore(), route: 'home', caseId: '', input: '', name: '', reference: localDate(getStore().zone), included: [...categories], method: 'paste', error: '', toast: '', busy: false, stage: '', sidebar: false, search: '', subject: 'All', category: 'All', filterPriority: 'All', status: 'All', confidence: 'All', view: 'cards', drawer: null, editing: null, confirm: null, month: localDate(getStore().zone).slice(0, 7), selected: localDate(getStore().zone), noiseOpen: false, tick: 0 };
        this.readRoute = () => { const [r, id] = location.hash.replace(/^#\/?/, '').split('/'); this.setState({ route: ['investigate', 'results', 'dashboard', 'calendar', 'history', 'settings'].includes(r) ? r : 'home', caseId: id || '', drawer: null, editing: null, sidebar: false }); window.scrollTo(0, 0); };
        this.go = (r, id = '') => { location.hash = r === 'home' ? '' : `/${r}${id ? '/' + id : ''}`; };
        this.notify = (toast) => { clearTimeout(this.toastTimer); this.setState({ toast }); this.toastTimer = setTimeout(() => this.setState({ toast: '' }), 4000); };
        this.persist = (tasks, cases, zone = this.state.zone) => { this.setState({ tasks, cases, zone }); try {
            localStorage.setItem('chat-detective-v1', JSON.stringify({ tasks, cases, zone }));
        }
        catch {
            this.notify('Storage unavailable or full. Changes are available in this session only.');
        } };
        this.update = (t) => this.persist(this.state.tasks.map(x => x.id === t.id ? t : x), this.state.cases);
        this.remove = (t) => this.setState({ confirm: { title: 'Delete this task?', body: t.title, action: () => { this.persist(this.state.tasks.filter(x => x.id !== t.id), this.state.cases.map(c => ({ ...c, taskIds: c.taskIds.filter(id => id !== t.id) }))); this.setState({ drawer: null }); this.notify('Task deleted.'); } } });
        this.loadSample = () => { this.setState({ input: sample, name: 'December class chat', reference: '2026-12-12', method: 'paste', error: '' }); this.go('investigate'); };
        this.file = async (f) => { if (!f)
            return; if (!/\.(txt|csv)$/i.test(f.name) || f.size > 2 * 1024 * 1024) {
            this.setState({ error: 'Choose a .txt or .csv file no larger than 2 MB.' });
            return;
        } try {
            const raw = await f.text();
            const input = /\.csv$/i.test(f.name) ? csvChat(raw) : raw;
            if (!input.trim())
                throw Error('This file is empty.');
            this.setState({ input, name: f.name.replace(/\.[^.]+$/, ''), method: 'paste', error: '' });
            this.notify('Chat file loaded.');
        }
        catch (e) {
            this.setState({ error: e instanceof Error ? e.message : 'Unable to read file.' });
        } };
        this.run = () => { const s = this.state; if (!s.input.trim())
            return; if (s.input.length > 2000000) {
            this.setState({ error: 'Conversation exceeds the 2 MB processing limit.' });
            return;
        } if (!s.reference) {
            this.setState({ error: 'Select a reference date.' });
            return;
        } this.setState({ busy: true, error: '', stage: 'Reading conversation' }, () => setTimeout(() => { try {
            const { investigation, tasks } = analyze(s.input, { name: s.name, reference: s.reference, zone: s.zone, categories: s.included }, stage => this.setState({ stage }));
            this.persist([...s.tasks, ...tasks], [investigation, ...s.cases]);
            this.setState({ busy: false, noiseOpen: false });
            this.go('results', investigation.id);
            this.notify(`${tasks.length} unique task${tasks.length === 1 ? '' : 's'} discovered.`);
        }
        catch (e) {
            this.setState({ busy: false, error: 'Unable to analyze this conversation. Check the date and input format.' });
        } }, 30)); };
        this.export = (format, tasks = this.state.tasks) => { if (format === 'csv')
            download('chat-detective.csv', csv(tasks), 'text/csv;charset=utf-8');
        else if (format === 'json')
            download('chat-detective.json', JSON.stringify(tasks, null, 2), 'application/json');
        else
            download('chat-detective.ics', ics(tasks, this.state.zone), 'text/calendar;charset=utf-8'); this.notify('Export prepared.'); };
        this.edit = (task) => this.setState({ editing: task ? { ...task, deadline: { ...task.deadline } } : { id: uid(), title: '', description: '', subject: '', category: 'Assignment', deadline: { date: null, time: null, expression: '', uncertain: true }, sender: 'Manual entry', evidence: [], confidence: 100, status: 'active', revisions: [], investigationId: 'manual', createdAt: new Date().toISOString() }, drawer: null });
        this.saveEdit = (e) => { e.preventDefault(); const t = this.state.editing; if (!t.title.trim())
            return; const old = this.state.tasks.find(x => x.id === t.id); const updated = { ...t, title: t.title.trim(), subject: t.subject.trim() || 'Unspecified', deadline: { ...t.deadline, uncertain: !t.deadline.date }, review: undefined }; this.persist(old ? this.state.tasks.map(x => x.id === t.id ? updated : x) : [...this.state.tasks, updated], this.state.cases); this.setState({ editing: null }); this.notify('Task saved.'); };
        this.status = (t) => { this.update({ ...t, status: t.status === 'completed' ? 'active' : 'completed' }); this.notify(t.status === 'completed' ? 'Task reopened.' : 'Task completed.'); };
        this.badge = (value) => React.createElement("span", { className: 'badge ' + value.toLowerCase().replace(/ /g, '-') }, value);
        this.taskCard = (t) => React.createElement("article", { key: t.id, className: 'task ' + (t.status === 'completed' ? 'done' : '') },
            React.createElement("div", { className: "task-top" },
                React.createElement("span", { className: "eyebrow" },
                    t.subject,
                    " / ",
                    t.category),
                this.badge(priority(t, this.state.zone))),
            React.createElement("h3", null, t.title),
            React.createElement("div", { className: "task-date" },
                React.createElement("span", null, "\u25F7"),
                " ",
                formatDeadline(t.deadline)),
            React.createElement("p", { className: "description" }, t.description),
            React.createElement("div", { className: "task-meta" },
                React.createElement("span", null,
                    t.confidence >= 80 ? 'High' : t.confidence >= 60 ? 'Medium' : 'Needs verification',
                    " confidence"),
                t.review && React.createElement("span", { className: "warn" }, "Review required")),
            React.createElement("div", { className: "task-actions" },
                React.createElement("button", { onClick: () => this.setState({ drawer: t.id }) }, "View evidence"),
                React.createElement("button", { onClick: () => this.edit(t) }, "Edit"),
                t.status !== 'cancelled' && React.createElement("button", { className: "complete", onClick: () => this.status(t) }, t.status === 'completed' ? 'Reopen' : '✓ Complete'),
                React.createElement("button", { className: "icon-button danger", title: "Delete task", "aria-label": 'Delete ' + t.title, onClick: () => this.remove(t) }, "\u00D7")));
        this.header = (k, title, sub, action) => React.createElement("header", { className: "page-head" },
            React.createElement("div", null,
                React.createElement("div", { className: "eyebrow gold" }, k),
                React.createElement("h1", null, title),
                React.createElement("p", null, sub)),
            action);
    }
    componentDidMount() { this.readRoute(); window.addEventListener('hashchange', this.readRoute); this.timer = setInterval(() => this.setState({ tick: Date.now() }), 60000); if (getStore().error)
        this.notify(getStore().error); }
    componentWillUnmount() { window.removeEventListener('hashchange', this.readRoute); clearInterval(this.timer); clearTimeout(this.toastTimer); }
    landing() { const sampleMessages = parseMessages(sample); const extracted = analyze(sample, { name: 'Demo', reference: '2026-12-12', zone: 'Asia/Kolkata', categories: [...categories] }).tasks; return React.createElement("main", { className: "landing" },
        React.createElement("nav", { className: "landing-nav" },
            React.createElement(Logo, null),
            React.createElement("div", null,
                React.createElement("a", { href: "#how", onClick: e => { e.preventDefault(); document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' }); } }, "How it works"),
                React.createElement("a", { href: "#features", onClick: e => { e.preventDefault(); document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' }); } }, "Features"),
                React.createElement("button", { className: "primary", onClick: () => this.go('investigate') }, "Launch detective \u2197"))),
        React.createElement("section", { className: "hero" },
            React.createElement("div", { className: "hero-copy" },
                React.createElement("div", { className: "eyebrow gold" },
                    React.createElement("span", { className: "dot" }),
                    " YOUR PERSONAL ACADEMIC INVESTIGATOR"),
                React.createElement("h1", null,
                    "The deadline is in there somewhere.",
                    React.createElement("br", null),
                    React.createElement("em", null, "We'll find it.")),
                React.createElement("p", null, "Stop scrolling through hundreds of class messages. Uncover assignments, exams, submissions and important announcements hiding inside your conversations."),
                React.createElement("div", { className: "hero-actions" },
                    React.createElement("button", { className: "primary", onClick: () => this.go('investigate') },
                        "Start an investigation ",
                        React.createElement("span", null, "\u2197")),
                    React.createElement("button", { onClick: this.loadSample }, "Try a sample chat")),
                React.createElement("div", { className: "micro" },
                    React.createElement("span", null, "\u25C9 Local-first"),
                    React.createElement("span", null, "\u25C7 No sign-up"),
                    React.createElement("span", null, "\u2713 No paid API"))),
            React.createElement("div", { className: "demo" },
                React.createElement("div", { className: "demo-head" },
                    React.createElement("span", { className: "eyebrow" }, "CASE FILE / 001"),
                    React.createElement("span", { className: "live" },
                        React.createElement("span", { className: "dot" }),
                        " LIVE SAMPLE")),
                React.createElement("div", { className: "demo-grid" },
                    React.createElement("div", { className: "demo-chat" },
                        React.createElement("div", { className: "mini-title" }, "01 / RAW CHAT"),
                        sampleMessages.slice(0, 9).map((m, i) => React.createElement("div", { key: m.id, className: 'mini-message ' + ([2, 4, 6].includes(i) ? 'clue' : '') },
                            React.createElement("small", null, m.sender),
                            React.createElement("div", null, m.text))),
                        React.createElement("div", { className: "scan" })),
                    React.createElement("div", { className: "demo-results" },
                        React.createElement("div", { className: "mini-title" }, "02 / EXTRACTED"),
                        extracted.map(t => React.createElement("div", { key: t.id, className: "mini-task" },
                            React.createElement("small", null, t.category),
                            React.createElement("b", null, t.title),
                            React.createElement("span", null, formatDeadline(t.deadline)))),
                        React.createElement("div", { className: "demo-count" },
                            "\u2713 ",
                            extracted.length,
                            " clues recovered"))),
                React.createElement("div", { className: "demo-foot" },
                    React.createElement("span", null, "THE INVESTIGATION DESK"),
                    React.createElement("span", null, "MESSAGE \u2192 EVIDENCE \u2192 ACTION")))),
        React.createElement("section", { id: "how", className: "how" },
            React.createElement("div", { className: "eyebrow gold" }, "THE METHOD"),
            React.createElement("h2", null, "From noise to clarity."),
            React.createElement("div", { className: "how-grid", id: "features" }, [['01', 'Submit the conversation', 'Paste your class chat or upload an exported file.'], ['02', 'Investigate the noise', 'Identify academic intent, date expressions and contextual clues.'], ['03', 'Discover your deadlines', 'Receive organized tasks, calendar entries and original evidence.']].map(x => React.createElement("article", { key: x[0] },
                React.createElement("span", { className: "step" }, x[0]),
                React.createElement("h3", null, x[1]),
                React.createElement("p", null, x[2]))))),
        React.createElement("footer", null,
            React.createElement(Logo, null),
            React.createElement("span", null, "Less scrolling. More doing."),
            React.createElement("span", null, "PRIVATE BY DESIGN"))); }
    investigation() { const s = this.state; return React.createElement(React.Fragment, null,
        this.header('01 / INVESTIGATION', 'Open a New Case', 'Every important deadline leaves a clue.'),
        React.createElement("div", { className: "invest-grid" },
            React.createElement("section", { className: "panel" },
                React.createElement("div", { className: "panel-head" },
                    React.createElement("h2", null, "Conversation evidence"),
                    React.createElement("span", { className: "eyebrow" }, "INPUT / 01")),
                React.createElement("div", { className: "tabs" },
                    React.createElement("button", { className: s.method === 'paste' ? 'selected' : '', onClick: () => this.setState({ method: 'paste' }) }, "Paste chat"),
                    React.createElement("button", { className: s.method === 'upload' ? 'selected' : '', onClick: () => this.setState({ method: 'upload' }) }, "Upload file"),
                    React.createElement("button", { onClick: this.loadSample }, "Try sample")),
                s.method === 'upload' ? React.createElement("label", { className: "drop", onDragOver: e => e.preventDefault(), onDrop: e => { e.preventDefault(); this.file(e.dataTransfer.files[0]); } },
                    React.createElement("span", null, "\u21E7"),
                    React.createElement("strong", null, "Drop your exported chat here"),
                    React.createElement("p", null, "TXT or CSV \u00B7 up to 2 MB"),
                    React.createElement("input", { type: "file", accept: ".txt,.csv", onChange: e => this.file(e.target.files[0]) })) : React.createElement("textarea", { "aria-label": "Class conversation", className: "chat-input", value: s.input, onChange: e => this.setState({ input: e.target.value, error: '' }), placeholder: "Paste your class group conversation here. Don't worry about the noise \u2014 that's our job." }),
                React.createElement("div", { className: "input-foot" },
                    React.createElement("span", null,
                        s.input.length.toLocaleString(),
                        " characters \u00B7 ",
                        parseMessages(s.input).length,
                        " messages"),
                    React.createElement("div", null,
                        React.createElement("button", { onClick: async () => { try {
                                this.setState({ input: await navigator.clipboard.readText(), method: 'paste' });
                            }
                            catch {
                                this.notify('Clipboard unavailable. Paste using Ctrl+V.');
                            } } }, "Paste"),
                        React.createElement("button", { onClick: () => this.setState({ input: '', error: '' }) }, "Clear"))),
                s.error && React.createElement("p", { role: "alert", className: "error" }, s.error)),
            React.createElement("section", { className: "panel config" },
                React.createElement("div", { className: "panel-head" },
                    React.createElement("h2", null, "Case configuration"),
                    React.createElement("span", null, "02")),
                React.createElement("label", null,
                    "Conversation name",
                    React.createElement("input", { value: s.name, onChange: e => this.setState({ name: e.target.value }), placeholder: "e.g. CSE class group" })),
                React.createElement("label", null,
                    "Reference date",
                    React.createElement("input", { type: "date", value: s.reference, onChange: e => this.setState({ reference: e.target.value }) })),
                React.createElement("label", null,
                    "Time zone",
                    React.createElement("select", { value: s.zone, onChange: e => this.persist(s.tasks, s.cases, e.target.value) }, zones.map(z => React.createElement("option", { key: z }, z)))),
                React.createElement("div", { className: "eyebrow" }, "INCLUDE IN INVESTIGATION"),
                React.createElement("div", { className: "checks" }, categories.map(c => React.createElement("label", { key: c },
                    React.createElement("input", { type: "checkbox", checked: s.included.includes(c), onChange: e => this.setState({ included: e.target.checked ? [...s.included, c] : s.included.filter(x => x !== c) }) }),
                    c))),
                React.createElement("button", { className: "primary full", disabled: !s.input.trim() || s.busy, onClick: this.run },
                    " ",
                    s.busy ? 'Following the clues…' : '⌕ Investigate conversation'),
                s.busy && React.createElement("p", { role: "status" }, s.stage),
                React.createElement("p", { className: "privacy" }, "\u25C8 Your chat stays in this browser. No external AI calls.")))); }
    stats(items) { return React.createElement("div", { className: "stats" }, items.map(([label, num]) => React.createElement("div", { className: "stat", key: label },
        React.createElement("span", null, label),
        React.createElement("strong", null, num)))); }
    results() { const s = this.state, c = s.cases.find(x => x.id === s.caseId); if (!c)
        return React.createElement(Empty, { title: "Case unavailable", body: "Open an existing investigation or start a new one.", action: React.createElement("button", { onClick: () => this.go('investigate') }, "New case") }); const tasks = s.tasks.filter(t => c.taskIds.includes(t.id)); return React.createElement(React.Fragment, null,
        this.header('02 / CASE REPORT', 'Case Solved.', "Here's what was hiding in your conversation.", React.createElement("button", { className: "primary", onClick: () => this.go('dashboard') }, "Open caseboard \u2197")),
        React.createElement("div", { className: "case-strip" },
            React.createElement("span", { className: "dot" }),
            c.name,
            React.createElement("span", { className: "muted" }, new Date(c.createdAt).toLocaleString('en-IN'))),
        this.stats([['Messages analyzed', c.messages.length], ['Academic messages', c.relevant.length], ['Tasks discovered', tasks.length], ['Noise removed', c.noise.length], ['Duplicates merged', c.duplicates], ['Needs verification', tasks.filter(t => t.review || t.deadline.uncertain).length]]),
        React.createElement("div", { className: "section-head" },
            React.createElement("h2", null, "Recovered deadlines"),
            React.createElement("button", { onClick: () => this.export('csv', tasks) }, "Export CSV \u2193")),
        tasks.length ? React.createElement("div", { className: "task-grid" }, tasks.map(this.taskCard)) : React.createElement(Empty, { title: "No deadlines found", body: "This conversation may contain no actionable academic information. Try another chat." }),
        React.createElement("section", { className: "panel noise" },
            React.createElement("button", { className: "section-toggle", onClick: () => this.setState({ noiseOpen: !s.noiseOpen }) },
                "Message analysis ",
                React.createElement("span", null, s.noiseOpen ? '−' : '+')),
            s.noiseOpen && React.createElement("div", null, c.messages.map(m => React.createElement("div", { className: "message-row", key: m.id },
                React.createElement("span", { className: "mono" }, m.id),
                React.createElement("span", null,
                    m.sender,
                    ": ",
                    m.text),
                this.badge(c.review.includes(m.id) ? 'Review' : c.relevant.includes(m.id) ? 'Relevant' : 'Noise')))))); }
    dashboard() { const s = this.state; const today = localDate(s.zone); const tomorrow = new Date(today + 'T00:00:00Z'); tomorrow.setUTCDate(tomorrow.getUTCDate() + 1); const next = tomorrow.toISOString().slice(0, 10); const week = new Date(today + 'T00:00:00Z'); week.setUTCDate(week.getUTCDate() + 7); const horizon = week.toISOString().slice(0, 10); const all = s.tasks; const active = all.filter(t => t.status === 'active'); const subjects = [...new Set(all.map(t => t.subject))]; const filtered = all.filter(t => (s.subject === 'All' || t.subject === s.subject) && (s.category === 'All' || t.category === s.category) && (s.filterPriority === 'All' || priority(t, s.zone) === s.filterPriority) && (s.status === 'All' || t.status === s.status) && (s.confidence === 'All' || (t.confidence >= 80 ? 'High' : t.confidence >= 60 ? 'Medium' : 'Needs verification') === s.confidence) && (!s.search || [t.title, t.subject, t.sender, t.description, ...t.evidence.map(e => e.text)].join(' ').toLowerCase().includes(s.search.toLowerCase()))).sort((a, b) => (a.deadline.date || '9999').localeCompare(b.deadline.date || '9999') || (a.deadline.time || '99').localeCompare(b.deadline.time || '99')); const group = (t) => t.status === 'completed' ? 'Completed' : t.status === 'cancelled' ? 'Cancelled' : !t.deadline.date || t.deadline.uncertain ? 'Date unconfirmed' : t.deadline.date < today ? 'Overdue' : t.deadline.date === today ? 'Today' : t.deadline.date === next ? 'Tomorrow' : t.deadline.date <= horizon ? 'This week' : 'Later'; const choices = (key, values) => React.createElement("select", { "aria-label": key, value: s[key], onChange: e => this.setState({ [key]: e.target.value }) }, ['All', ...values].map(v => React.createElement("option", { key: v }, v))); return React.createElement(React.Fragment, null,
        this.header('03 / TASK MANAGEMENT', 'Your Caseboard', 'All the important things, finally in one place.', React.createElement("button", { className: "primary", onClick: () => this.edit() }, "+ Manual task")),
        this.stats([['Active tasks', active.length], ['Due today', active.filter(t => t.deadline.date === today).length], ['Upcoming', active.filter(t => t.deadline.date && t.deadline.date > today).length], ['Completed', all.filter(t => t.status === 'completed').length]]),
        React.createElement("div", { className: "panel filters" },
            React.createElement("input", { "aria-label": "Search tasks", placeholder: "\u2315 Search tasks, subjects, senders\u2026", value: s.search, onChange: e => this.setState({ search: e.target.value }) }),
            React.createElement("div", { className: "filter-row" },
                choices('subject', subjects),
                choices('category', categories),
                choices('filterPriority', ['Critical', 'High', 'Medium', 'Low', 'Overdue', 'Unverified', 'Completed', 'Cancelled']),
                choices('status', ['active', 'completed', 'cancelled']),
                choices('confidence', ['High', 'Medium', 'Needs verification']),
                React.createElement("button", { onClick: () => this.setState({ search: '', subject: 'All', category: 'All', filterPriority: 'All', status: 'All', confidence: 'All' }) }, "Reset")),
            React.createElement("div", { className: "filter-row" },
                React.createElement("span", { className: "muted" },
                    filtered.length,
                    " tasks"),
                React.createElement("span", { className: "grow" }),
                React.createElement("button", { className: s.view === 'cards' ? 'selected' : '', onClick: () => this.setState({ view: 'cards' }) }, "\u25A6 Cards"),
                React.createElement("button", { className: s.view === 'list' ? 'selected' : '', onClick: () => this.setState({ view: 'list' }) }, "\u2630 List"),
                React.createElement("button", { onClick: () => this.export('csv', filtered) }, "CSV \u2193"),
                React.createElement("button", { onClick: () => this.export('json', filtered) }, "JSON \u2193"))),
        !filtered.length ? React.createElement(Empty, { title: "No tasks to display", body: "Start an investigation, add a manual task or adjust your filters.", action: React.createElement("button", { className: "primary", onClick: () => this.go('investigate') }, "New investigation") }) : ['Overdue', 'Today', 'Tomorrow', 'This week', 'Later', 'Date unconfirmed', 'Completed', 'Cancelled'].map(g => { const a = filtered.filter(t => group(t) === g); return a.length ? React.createElement("section", { key: g, className: "task-group" },
            React.createElement("div", { className: "section-head" },
                React.createElement("h2", null, g),
                React.createElement("span", { className: "muted" }, a.length)),
            React.createElement("div", { className: s.view === 'cards' ? 'task-grid' : 'task-list' }, a.map(this.taskCard))) : null; })); }
    calendar() { const s = this.state; const [y, m] = s.month.split('-').map(Number); const first = new Date(Date.UTC(y, m - 1, 1)); const start = first.getUTCDay(); const days = new Date(Date.UTC(y, m, 0)).getUTCDate(); const change = (delta) => { const d = new Date(Date.UTC(y, m - 1 + delta, 1)); this.setState({ month: d.toISOString().slice(0, 7) }); }; const tasks = s.tasks; const scheduled = tasks.filter(t => t.deadline.date && !t.deadline.uncertain && t.status !== 'cancelled'); const selected = scheduled.filter(t => t.deadline.date === s.selected); return React.createElement(React.Fragment, null,
        this.header('04 / TIME INTELLIGENCE', 'Deadline Calendar', 'See the whole picture, one day at a time.', React.createElement("button", { className: "primary", onClick: () => this.export('ics') }, "Export calendar \u2193")),
        React.createElement("div", { className: "calendar-layout" },
            React.createElement("div", { className: "panel calendar" },
                React.createElement("div", { className: "panel-head" },
                    React.createElement("h2", null, first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })),
                    React.createElement("div", null,
                        React.createElement("button", { "aria-label": "Previous month", onClick: () => change(-1) }, "\u2039"),
                        React.createElement("button", { onClick: () => { const d = localDate(s.zone); this.setState({ month: d.slice(0, 7), selected: d }); } }, "Today"),
                        React.createElement("button", { "aria-label": "Next month", onClick: () => change(1) }, "\u203A"))),
                React.createElement("div", { className: "calendar-grid" },
                    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => React.createElement("span", { className: "weekday", key: d }, d)),
                    Array.from({ length: start }, (_, i) => React.createElement("span", { key: 'blank' + i, className: "day blank" })),
                    Array.from({ length: days }, (_, i) => { const d = s.month + '-' + String(i + 1).padStart(2, '0'); const list = scheduled.filter(t => t.deadline.date === d); return React.createElement("button", { key: d, className: 'day ' + (d === s.selected ? 'chosen ' : '') + (d === localDate(s.zone) ? 'today' : ''), onClick: () => this.setState({ selected: d }), "aria-label": `${dateLabel(d)}, ${list.length} tasks` },
                        React.createElement("b", null, i + 1),
                        list.slice(0, 2).map(t => React.createElement("span", { key: t.id, className: 'day-task ' + (t.status === 'completed' ? 'finished' : '') }, t.title)),
                        list.length > 2 && React.createElement("small", null,
                            "+",
                            list.length - 2)); }))),
            React.createElement("section", { className: "panel day-detail" },
                React.createElement("div", { className: "eyebrow gold" }, "SELECTED DATE"),
                React.createElement("h2", null, dateLabel(s.selected)),
                selected.length ? selected.map(this.taskCard) : React.createElement("p", { className: "muted" }, "No scheduled deadlines."),
                React.createElement("hr", null),
                React.createElement("h3", null, "Unscheduled"),
                tasks.filter(t => !t.deadline.date || t.deadline.uncertain).map(t => React.createElement("button", { key: t.id, className: "unscheduled", onClick: () => this.edit(t) },
                    t.title,
                    " \u2197"))))); }
    history() { const s = this.state; return React.createElement(React.Fragment, null,
        this.header('05 / ARCHIVE', 'Case Archives', 'Every investigation, preserved locally.', React.createElement("button", { className: "primary", onClick: () => this.go('investigate') }, "+ New investigation")),
        !s.cases.length ? React.createElement(Empty, { title: "No archived cases", body: "Your past investigations will appear here." }) : React.createElement("div", { className: "archive-grid" }, s.cases.map((c) => React.createElement("article", { key: c.id, className: "panel archive" },
            React.createElement("div", { className: "eyebrow gold" },
                "CASE / ",
                c.id.slice(0, 8).toUpperCase()),
            React.createElement("h2", null, c.name),
            React.createElement("p", null, new Date(c.createdAt).toLocaleString('en-IN')),
            React.createElement("div", { className: "archive-stats" },
                React.createElement("span", null,
                    c.messages.length,
                    " messages"),
                React.createElement("span", null,
                    c.taskIds.length,
                    " tasks"),
                React.createElement("span", null,
                    s.tasks.filter(t => c.taskIds.includes(t.id) && (t.review || t.deadline.uncertain)).length,
                    " to verify")),
            React.createElement("div", { className: "task-actions" },
                React.createElement("button", { onClick: () => this.go('results', c.id) }, "Open case \u2197"),
                React.createElement("button", { onClick: () => { const name = window.prompt('Rename investigation', c.name); if (name?.trim())
                        this.persist(s.tasks, s.cases.map(x => x.id === c.id ? { ...x, name: name.trim() } : x)); } }, "Rename"),
                React.createElement("button", { className: "danger", onClick: () => this.setState({ confirm: { title: 'Delete investigation?', body: 'This removes the case and its associated tasks.', action: () => { this.persist(s.tasks.filter(t => t.investigationId !== c.id), s.cases.filter(x => x.id !== c.id)); this.notify('Case deleted.'); } } }) }, "Delete")))))); }
    settings() { const s = this.state; return React.createElement(React.Fragment, null,
        this.header('06 / PREFERENCES', 'Settings', 'You are in control of your workspace and your data.'),
        React.createElement("div", { className: "settings-grid" },
            React.createElement("section", { className: "panel config" },
                React.createElement("h2", null, "Workspace preferences"),
                React.createElement("label", null,
                    "Time zone",
                    React.createElement("select", { value: s.zone, onChange: e => { this.persist(s.tasks, s.cases, e.target.value); this.setState({ reference: localDate(e.target.value) }); } }, zones.map(z => React.createElement("option", { key: z }, z)))),
                React.createElement("h3", null, "Export your tasks"),
                React.createElement("div", { className: "task-actions" }, ['csv', 'json', 'ics'].map(x => React.createElement("button", { key: x, onClick: () => this.export(x) },
                    x.toUpperCase(),
                    " \u2193")))),
            React.createElement("section", { className: "panel config" },
                React.createElement("h2", null, "Privacy & storage"),
                React.createElement("p", null, "Chat Detective processes conversation data locally. This build does not contact any AI provider or request chat account credentials. Data is saved in this browser's local storage; it is not encrypted by the application."),
                React.createElement("button", { onClick: () => this.setState({ confirm: { title: 'Remove stored conversation text?', body: 'Task titles and deadlines remain, but original evidence and raw conversations are removed.', action: () => { this.persist(s.tasks.map(t => ({ ...t, evidence: [], description: '' })), s.cases.map(c => ({ ...c, messages: c.messages.map(m => ({ ...m, raw: '', text: '', sender: 'Removed' })) }))); this.notify('Stored conversation text removed.'); } } }) }, "Remove stored conversations"),
                React.createElement("button", { onClick: () => this.setState({ confirm: { title: 'Clear investigation history?', body: 'Tasks will remain available in your caseboard.', action: () => this.persist(s.tasks, []) } }) }, "Clear case history"),
                React.createElement("button", { className: "danger", onClick: () => this.setState({ confirm: { title: 'Delete all local data?', body: 'All cases, tasks and preferences will be permanently removed from this browser.', action: () => { this.persist([], [], 'Asia/Kolkata'); try {
                                localStorage.removeItem('chat-detective-v1');
                            }
                            catch { } this.setState({ input: '', name: '', reference: localDate(), included: [...categories], search: '', subject: 'All', category: 'All', filterPriority: 'All', status: 'All', confidence: 'All' }); this.notify('Local data deleted.'); } } }) }, "Delete all local data")))); }
    overlays() { const s = this.state; const t = s.tasks.find(x => x.id === s.drawer); const e = s.editing; const set = (key, value) => this.setState({ editing: { ...e, [key]: value } }); const setDate = (key, value) => this.setState({ editing: { ...e, deadline: { ...e.deadline, [key]: value } } }); return React.createElement(React.Fragment, null,
        t && React.createElement("div", { className: "overlay", onClick: () => this.setState({ drawer: null }) },
            React.createElement("aside", { className: "drawer", role: "dialog", "aria-modal": "true", "aria-label": "The Evidence", onClick: x => x.stopPropagation() },
                React.createElement("button", { className: "close", "aria-label": "Close evidence", onClick: () => this.setState({ drawer: null }) }, "\u00D7"),
                React.createElement("div", { className: "eyebrow gold" },
                    "CASE EVIDENCE / ",
                    t.id.slice(0, 8)),
                React.createElement("h2", null, "The Evidence"),
                React.createElement("h3", null, t.title),
                React.createElement("p", null, formatDeadline(t.deadline)),
                React.createElement("p", { className: "muted" }, t.review || 'Heuristic extraction: academic keywords, date expression and available context.'),
                React.createElement("p", null,
                    "Confidence: ",
                    t.confidence,
                    "/100 (heuristic, not calibrated accuracy)."),
                t.evidence.length ? t.evidence.map(m => React.createElement("div", { className: "evidence", key: m.id },
                    React.createElement("div", { className: "eyebrow" },
                        m.id,
                        " \u00B7 ",
                        m.sender),
                    React.createElement("small", null, m.timestamp || 'No source timestamp'),
                    React.createElement("blockquote", null, m.raw))) : React.createElement("p", null, "No original evidence stored."),
                React.createElement("h3", null, "Original date expression"),
                React.createElement("p", { className: "gold" }, t.deadline.expression || 'Not specified'),
                t.revisions.length > 0 && React.createElement(React.Fragment, null,
                    React.createElement("h3", null, "Revision history"),
                    t.revisions.map((d, i) => React.createElement("p", { key: i }, formatDeadline(d)))),
                React.createElement("button", { className: "primary", onClick: () => this.edit(t) }, "Edit task"))),
        e && React.createElement("div", { className: "overlay", onClick: () => this.setState({ editing: null }) },
            React.createElement("form", { className: "drawer editor", role: "dialog", "aria-modal": "true", "aria-label": "Edit task", onSubmit: this.saveEdit, onClick: x => x.stopPropagation() },
                React.createElement("button", { type: "button", className: "close", onClick: () => this.setState({ editing: null }), "aria-label": "Close editor" }, "\u00D7"),
                React.createElement("h2", null, e.investigationId === 'manual' ? 'Manual task' : 'Edit task'),
                React.createElement("label", null,
                    "Task title",
                    React.createElement("input", { required: true, value: e.title, onChange: x => set('title', x.target.value) })),
                React.createElement("label", null,
                    "Subject",
                    React.createElement("input", { value: e.subject, onChange: x => set('subject', x.target.value) })),
                React.createElement("label", null,
                    "Category",
                    React.createElement("select", { value: e.category, onChange: x => set('category', x.target.value) }, categories.map(c => React.createElement("option", { key: c }, c)))),
                React.createElement("label", null,
                    "Deadline date",
                    React.createElement("input", { type: "date", value: e.deadline.date || '', onChange: x => setDate('date', x.target.value || null) })),
                React.createElement("label", null,
                    "Deadline time (optional)",
                    React.createElement("input", { type: "time", value: e.deadline.time || '', onChange: x => setDate('time', x.target.value || null) })),
                React.createElement("label", null,
                    "Priority",
                    React.createElement("select", { value: e.manualPriority || '', onChange: x => set('manualPriority', x.target.value || undefined) },
                        React.createElement("option", { value: "" }, "Automatic"),
                        ['Critical', 'High', 'Medium', 'Low', 'Unverified'].map(p => React.createElement("option", { key: p }, p)))),
                React.createElement("label", null,
                    "Description",
                    React.createElement("textarea", { value: e.description, onChange: x => set('description', x.target.value) })),
                React.createElement("button", { className: "primary", type: "submit" }, "Save task"))),
        s.confirm && React.createElement("div", { className: "overlay center", onClick: () => this.setState({ confirm: null }) },
            React.createElement("div", { className: "dialog", role: "alertdialog", "aria-modal": "true", onClick: x => x.stopPropagation() },
                React.createElement("h2", null, s.confirm.title),
                React.createElement("p", null, s.confirm.body),
                React.createElement("div", { className: "task-actions" },
                    React.createElement("button", { onClick: () => this.setState({ confirm: null }) }, "Cancel"),
                    React.createElement("button", { className: "danger", onClick: () => { const action = s.confirm.action; this.setState({ confirm: null }); action(); } }, "Confirm")))),
        s.toast && React.createElement("div", { role: "status", className: "toast" },
            s.toast,
            React.createElement("button", { "aria-label": "Dismiss notification", onClick: () => this.setState({ toast: '' }) }, "\u00D7"))); }
    render() { const s = this.state; if (s.route === 'home')
        return React.createElement(React.Fragment, null,
            this.landing(),
            this.overlays()); const pages = { investigate: () => this.investigation(), results: () => this.results(), dashboard: () => this.dashboard(), calendar: () => this.calendar(), history: () => this.history(), settings: () => this.settings() }; return React.createElement("div", { className: 'app ' + (s.sidebar ? 'sidebar-open' : ''), onKeyDown: e => { if (e.key === 'Escape')
            this.setState({ drawer: null, editing: null, confirm: null, sidebar: false }); } },
        React.createElement("aside", { className: "sidebar" },
            React.createElement("button", { className: "brand-button", onClick: () => this.go('home') },
                React.createElement(Logo, null)),
            React.createElement("div", { className: "eyebrow sidebar-label" }, "WORKSPACE"),
            nav.map(([r, icon, label]) => React.createElement("button", { key: r, className: 'nav-item ' + (s.route === r || (r === 'investigate' && s.route === 'results') ? 'active' : ''), onClick: () => this.go(r) },
                React.createElement("span", { "aria-hidden": "true" }, icon),
                label)),
            React.createElement("div", { className: "sidebar-bottom" },
                React.createElement("div", { className: "eyebrow" }, "LOCAL SESSION"),
                React.createElement("p", null,
                    React.createElement("span", { className: "dot" }),
                    " Private by design"),
                React.createElement("button", { onClick: () => this.go('home') }, "\u2196 Return home"))),
        React.createElement("div", { className: "workspace" },
            React.createElement("div", { className: "topbar" },
                React.createElement("button", { className: "menu", "aria-label": "Toggle navigation", onClick: () => this.setState({ sidebar: !s.sidebar }) }, "\u2630"),
                React.createElement("span", { className: "eyebrow" }, "THE INVESTIGATION DESK"),
                React.createElement("span", { className: "top-date" }, dateLabel(localDate(s.zone)))),
            React.createElement("main", { className: "content" }, pages[s.route]?.())),
        this.overlays()); }
}
ReactDOM.render(React.createElement(App, null), document.getElementById('root'));
