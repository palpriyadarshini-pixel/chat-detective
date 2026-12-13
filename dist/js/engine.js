import { uid } from './types.js';
const pad = (x) => String(x).padStart(2, '0');
export function localDate(zone = 'Asia/Kolkata', now = new Date()) { return new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now); }
function validDate(y, m, d) { if (y < 100)
    y += 2000; const v = new Date(Date.UTC(y, m - 1, d)); return v.getUTCFullYear() === y && v.getUTCMonth() === m - 1 && v.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null; }
const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
function plus(date, n) { const d = new Date(date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function clock(h, m = '0', a = '') { let n = +h; const v = +m; if (a) {
    if (n < 1 || n > 12)
        return null;
    n = n % 12 + (a.toLowerCase() === 'pm' ? 12 : 0);
} return n >= 0 && n < 24 && v >= 0 && v < 60 ? `${pad(n)}:${pad(v)}` : null; }
export function parseMessages(input) {
    const out = [];
    const add = (sender, text, raw, timestamp) => out.push({ id: `M${String(out.length + 1).padStart(4, '0')}`, sender, text, raw, timestamp });
    for (const raw of input.replace(/^\uFEFF/, '').split(/\r?\n/)) {
        if (!raw.trim())
            continue;
        const line = raw.replace(/[\u200e\u200f]/g, '').trim();
        const m = line.match(/^\[?(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?\]?\s*(?:-\s*)?([^:]+):\s*(.*)$/i);
        if (m) {
            const d = validDate(+m[3], +m[2], +m[1]), t = clock(m[4], m[5], m[6]);
            add(m[7].trim(), m[8], raw, d && t ? `${d}T${t}:00` : null);
            continue;
        }
        const s = line.match(/^([^:]{1,60}):\s+(.+)$/);
        if (s && !/^https?$/i.test(s[1])) {
            add(s[1].trim(), s[2], raw, null);
            continue;
        }
        if (out.length && out[out.length - 1].sender !== 'Unknown') {
            out[out.length - 1].text += '\n' + line;
            out[out.length - 1].raw += '\n' + raw;
        }
        else
            add('Unknown', line, raw, null);
    }
    return out;
}
export function parseDate(text, ref) {
    let date = null, time = null, expression = '', uncertain = false;
    const t = text.toLowerCase();
    const year = +ref.slice(0, 4);
    let m;
    if ((m = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))) {
        date = validDate(+m[1], +m[2], +m[3]);
        expression = m[0];
    }
    else if ((m = t.match(/\b(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?\b/))) {
        date = validDate(m[3] ? +m[3] : year, +m[2], +m[1]);
        expression = m[0];
    }
    else if ((m = t.match(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(' + months.map(x => x.slice(0, 3) + '(?:' + x.slice(3) + ')?').join('|') + ')(?:\\s+(\\d{4}))?\\b', 'i')))) {
        date = validDate(m[3] ? +m[3] : year, months.findIndex(x => x.startsWith(m[2].slice(0, 3))) + 1, +m[1]);
        expression = m[0];
    }
    else if ((m = t.match(/\b(day after tomorrow|tomorrow|today|tonight|kal|aaj)\b/))) {
        date = plus(ref, m[0] === 'day after tomorrow' ? 2 : ['tomorrow', 'kal'].includes(m[0]) ? 1 : 0);
        expression = m[0];
        if (m[0] === 'kal' && !/submit|due|deadline|test|hai|karna/.test(t))
            uncertain = true;
    }
    else if ((m = t.match(/\b(?:within|in)\s+(\d+|one|two|three|four|five|six|seven)\s+days?\b/))) {
        const n = Number(m[1]) || ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'].indexOf(m[1]);
        date = plus(ref, n);
        expression = m[0];
    }
    else if ((m = t.match(new RegExp('\\b(?:(next|this)\\s+)?(' + days.join('|') + ')\\b')))) {
        let delta = (days.indexOf(m[2]) - new Date(ref + 'T00:00:00Z').getUTCDay() + 7) % 7;
        if (m[1] === 'next' && delta === 0)
            delta = 7;
        date = plus(ref, delta);
        expression = m[0];
    }
    if ((m = t.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/))) {
        time = clock(m[1], m[2], m[3]);
        expression += (expression ? ' · ' : '') + m[0];
        if (!time)
            uncertain = true;
    }
    else if ((m = t.match(/\b(?:at|by|before)\s+(\d{1,2}):(\d{2})\b/))) {
        time = clock(m[1], m[2]);
        expression += (expression ? ' · ' : '') + m[0];
        if (!time)
            uncertain = true;
    }
    else if (/\b(?:before|by) midnight\b/.test(t)) {
        expression += (expression ? ' · ' : '') + 'before midnight';
        if (!date)
            date = ref; /* preserve unspecified exact time */
    }
    if (!date && time) {
        uncertain = true;
    }
    if (!date)
        uncertain = true;
    return { date, time, expression, uncertain };
}
export function classify(text) { const t = text.toLowerCase(); if (/\b(lab\s*records?|lab\s*submission|experiment|practical|viva)\b/.test(t))
    return 'Lab submission'; if (/\b(quiz)\b/.test(t))
    return 'Quiz'; if (/\b(exams?|examination|tests?|midsem|endsem)\b/.test(t))
    return 'Examination'; if (/\b(presentation|presentations)\b/.test(t))
    return 'Presentation'; if (/\b(assignments?|homework)\b/.test(t))
    return 'Assignment'; if (/\b(registration|register|enrol)\b/.test(t))
    return 'Registration'; if (/\b(project|report)\b/.test(t))
    return 'Project'; if (/\b(workshop|seminar|webinar|event|lecture)\b/.test(t))
    return 'Academic event'; if (/\b(submit|submission|deadline|due|announcement|class cancelled|postponed)\b/.test(t))
    return 'General announcement'; return null; }
function identity(text, category) { const clean = text.replace(/^(?:reminder[,!:]?\s*|please\s+|submit\s+|complete\s+|the\s+)+/i, ''); const p = category === 'Presentation' ? clean.match(/\bpresentations?\b/i) : clean.match(/\b(lab\s*records?|lab\s*submission|experiment\s*\d*|practical|viva|quiz|exams?|examination|tests?|assignments?\s*\d*|homework|presentation|registration|project|report|workshop|seminar|webinar|event|lecture)\b/i); let title, subject; if (p) {
    let prefix = clean.slice(0, p.index).trim().replace(/^(?:our|your|for|all|today's)\s+/i, '');
    if (prefix.split(/\s+/).length > 5 || /\b(is|are|was|were|will|when|what|we|you|can|anyone)\b/i.test(prefix))
        prefix = '';
    let noun = p[0].replace(/records$/i, 'record');
    title = (prefix + ' ' + noun).trim();
    subject = prefix || 'Unspecified';
    if (category === 'Presentation' && /project/i.test(prefix))
        subject = 'Unspecified';
}
else {
    title = clean.split(/\b(?:by|before|due|on|at|extended|postponed)\b/i)[0].trim().slice(0, 100) || category;
    subject = 'Unspecified';
} title = title.replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\s+/g, ' '); return { title, subject }; }
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\brecords\b/g, 'record');
const authority = (s) => /professor|\bprof\b|teacher|faculty|class representative|\bcr\b/i.test(s);
export function analyze(input, config, onStage) {
    const id = uid();
    onStage?.('Reading conversation');
    const messages = parseMessages(input), tasks = [], relevant = [], noise = [], review = [];
    let duplicates = 0;
    let last;
    let lastIndex = -99;
    onStage?.('Identifying academic messages and extracting dates');
    for (const [i, msg] of messages.entries()) {
        const text = msg.text;
        const cat = classify(text);
        const ref = msg.timestamp?.slice(0, 10) || config.reference;
        const d = parseDate(text, ref);
        const question = /\?\s*$/.test(text) || /^(when|what|is|are|can|anyone|does|do)\b/i.test(text);
        const revision = /\b(extended|postponed|rescheduled|changed|extend|cancelled|canceled|cancel)\b/i.test(text);
        const cancelled = /\b(cancelled|canceled|cancel)\b/i.test(text);
        const location = /\b(?:classroom|room|venue|lab)\s+[a-z]*\d+\b/i.test(text);
        if (question) {
            if (last && i - lastIndex <= 3 && cat === last.category) {
                last.evidence.push(msg);
                relevant.push(msg.id);
            }
            else
                noise.push(msg.id);
            continue;
        }
        if (last && i - lastIndex <= 3 && authority(msg.sender) && msg.sender === last.sender && (location || (!cat && d.date && !d.uncertain && /^(by|on|at|before)\b/i.test(text)))) {
            last.evidence.push(msg);
            last.description += ' ' + text;
            if (!last.deadline.date && d.date) {
                last.deadline = d;
                last.review = undefined;
                last.confidence = Math.min(100, last.confidence + 35);
                const index = review.indexOf(last.evidence[0].id);
                if (index >= 0)
                    review.splice(index, 1);
            }
            relevant.push(msg.id);
            continue;
        }
        if (!cat) {
            noise.push(msg.id);
            continue;
        }
        if (!config.categories.includes(cat)) {
            noise.push(msg.id);
            continue;
        }
        const ident = identity(text, cat);
        let existing = tasks.find(x => norm(x.title) === norm(ident.title) && x.category === cat);
        if (revision && !existing && last && i - lastIndex <= 3 && last.category === cat && ident.subject === 'Unspecified')
            existing = last;
        if (revision && existing) {
            existing.evidence.push(msg);
            relevant.push(msg.id);
            if (authority(msg.sender) || (msg.sender === existing.sender && msg.sender !== 'Unknown' && authority(existing.sender))) {
                existing.revisions.push({ ...existing.deadline });
                if (cancelled)
                    existing.status = 'cancelled';
                else if (d.date && !d.uncertain)
                    existing.deadline = d;
                else {
                    existing.review = 'Revised date needs verification';
                    review.push(msg.id);
                }
                existing.description += ' ' + text;
            }
            else {
                existing.review = 'Unverified change: confirm with an official source';
                review.push(msg.id);
            }
            last = existing;
            lastIndex = i;
            continue;
        }
        if (existing && existing.deadline.date === d.date && (!existing.deadline.time || !d.time || existing.deadline.time === d.time)) {
            existing.evidence.push(msg);
            if (!existing.deadline.time && d.time)
                existing.deadline.time = d.time;
            duplicates++;
            relevant.push(msg.id);
            last = existing;
            lastIndex = i;
            continue;
        }
        const confidence = Math.min(100, 30 + (d.date && !d.uncertain ? 35 : 0) + (ident.subject !== 'Unspecified' ? 15 : 0) + (msg.timestamp ? 10 : 0) + (d.time ? 10 : 0));
        const task = { id: uid(), title: ident.title, subject: ident.subject, description: text, category: cat, deadline: d, sender: msg.sender, evidence: [msg], confidence, status: cancelled && authority(msg.sender) ? 'cancelled' : 'active', revisions: [], investigationId: id, createdAt: new Date().toISOString() };
        if (d.uncertain || revision || existing) {
            task.review = revision ? 'Verify announcement change' : existing ? 'Conflicting dates: verify which is correct' : 'Date needs verification';
            review.push(msg.id);
        }
        tasks.push(task);
        relevant.push(msg.id);
        last = task;
        lastIndex = i;
    }
    onStage?.('Checking repeated announcements and organizing deadlines');
    return { investigation: { id, name: config.name || 'Untitled investigation', createdAt: new Date().toISOString(), messages, relevant, noise, duplicates, review, taskIds: tasks.map(t => t.id) }, tasks };
}
export function priority(task, zone = 'Asia/Kolkata', now = new Date()) { if (task.status === 'completed')
    return 'Completed'; if (task.status === 'cancelled')
    return 'Cancelled'; if (task.manualPriority)
    return task.manualPriority; if (!task.deadline.date || task.deadline.uncertain)
    return 'Unverified'; const f = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now); const get = (x) => f.find(p => p.type === x)?.value; const wall = Date.parse(`${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:00Z`); const due = Date.parse(task.deadline.date + 'T' + (task.deadline.time || '23:59') + ':00Z'); const delta = (due - wall) / 86400000; return delta < 0 ? 'Overdue' : delta <= 1 ? 'Critical' : delta <= 3 ? 'High' : delta <= 7 ? 'Medium' : 'Low'; }
export function formatDeadline(d) { if (!d.date)
    return 'Date needs verification'; const date = new Date(d.date + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); return date + (d.time ? ' · ' + d.time : ' · Time unspecified') + (d.uncertain ? ' · Verify' : ''); }
const csvCell = (x) => '"' + String(x ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""') + '"';
export function csv(tasks) { return ['Title,Subject,Category,Date,Time,Status,Sender,Source', ...tasks.map(t => [t.title, t.subject, t.category, t.deadline.date, t.deadline.time, t.status, t.sender, t.evidence.map(e => e.raw).join('\n')].map(csvCell).join(','))].join('\r\n'); }
const esc = (x) => x.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
export function ics(tasks, zone = 'Asia/Kolkata') { const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z/, 'Z'); return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Chat Detective//EN', 'CALSCALE:GREGORIAN', ...tasks.filter(t => t.deadline.date && !t.deadline.uncertain && t.status !== 'cancelled').flatMap(t => { const d = t.deadline.date, date = d.replace(/-/g, ''); return ['BEGIN:VEVENT', `UID:${t.id}@chatdetective`, `DTSTAMP:${stamp}`, t.deadline.time ? `DTSTART;TZID=${zone}:${date}T${t.deadline.time.replace(':', '')}00` : `DTSTART;VALUE=DATE:${date}`, ...(!t.deadline.time ? [`DTEND;VALUE=DATE:${plus(d, 1).replace(/-/g, '')}`] : []), `SUMMARY:${esc(t.title)}`, `DESCRIPTION:${esc(t.description)}`, 'END:VEVENT']; }), 'END:VCALENDAR', ''].join('\r\n'); }
