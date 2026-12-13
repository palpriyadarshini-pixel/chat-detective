export type Category='Assignment'|'Examination'|'Quiz'|'Lab submission'|'Project'|'Presentation'|'Registration'|'Academic event'|'General announcement';
export type Message={id:string;sender:string;timestamp:string|null;text:string;raw:string};
export type Deadline={date:string|null;time:string|null;expression:string;uncertain:boolean};
export type Task={id:string;title:string;description:string;subject:string;category:Category;deadline:Deadline;sender:string;evidence:Message[];confidence:number;status:'active'|'completed'|'cancelled';revisions:Deadline[];investigationId:string;createdAt:string;manualPriority?:string;review?:string};
export type Config={name:string;reference:string;zone:string;categories:Category[]};
export type Case={id:string;name:string;createdAt:string;messages:Message[];relevant:string[];noise:string[];duplicates:number;review:string[];taskIds:string[]};
export const categories:Category[]=['Assignment','Examination','Quiz','Lab submission','Project','Presentation','Registration','Academic event','General announcement'];
export const uid=()=>globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
