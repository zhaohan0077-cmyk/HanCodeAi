const DEFINITIONS = Object.freeze([
  { id: 'luogu-record-fix', title: '洛谷评测记录订正', roles: ['admin', 'student'] },
  { id: 'vjudge-record-fix', title: 'VJudge评测记录订正', roles: ['admin', 'student'] },
  { id: 'atcoder-record-fix', title: 'AtCoder评测记录订正', roles: ['admin', 'student'] },
  { id: 'luogu-plagiarism-check', title: '洛谷题单查重', roles: ['admin'] },
  { id: 'vjudge-plagiarism-check', title: 'VJudge比赛查重', roles: ['admin'] },
]);

export function listWorkflowsForRole(role) {
  return DEFINITIONS.filter(item => item.roles.includes(role)).map(({ roles, ...item }) => ({ ...item }));
}

export function getWorkflow(id) {
  return DEFINITIONS.find(item => item.id === id) || null;
}

export function canRunWorkflow(role, id) {
  return Boolean(getWorkflow(id)?.roles.includes(role));
}
