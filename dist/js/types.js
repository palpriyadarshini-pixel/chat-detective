export const categories = ['Assignment', 'Examination', 'Quiz', 'Lab submission', 'Project', 'Presentation', 'Registration', 'Academic event', 'General announcement'];
export const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
