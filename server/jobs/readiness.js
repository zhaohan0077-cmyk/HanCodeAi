const LABELS = {
  aiBaseUrl: 'AI Base URL', aiApiKey: 'AI API Key', recordFixModel: '评测记录订正模型',
  plagiarismModel: '查重模型', luoguCookie: '洛谷 Cookie', vjudgeCookie: 'VJudge Cookie', atcoderCookie: 'AtCoder Cookie',
};

export function evaluateWorkflowReadiness(workflow, runtime = {}) {
  const ai = runtime.ai || {}; const credentials = runtime.credentials || {};
  const missing = [];
  if (!ai.baseUrl) missing.push('aiBaseUrl');
  if (!ai.apiKey) missing.push('aiApiKey');
  if (workflow.endsWith('record-fix') && !ai.recordFixModel) missing.push('recordFixModel');
  if (workflow.endsWith('plagiarism-check') && !ai.plagiarismModel) missing.push('plagiarismModel');
  if (workflow.startsWith('luogu-') && !(credentials.luoguClientId && credentials.luoguUid)) missing.push('luoguCookie');
  if (workflow.startsWith('vjudge-') && !credentials.vjudgeJsessionId) missing.push('vjudgeCookie');
  if (workflow.startsWith('atcoder-') && !credentials.atcoderRevelSession) missing.push('atcoderCookie');
  return { ready: missing.length === 0, missing, message: missing.length ? `请先配置：${missing.map(item => LABELS[item]).join('、')}` : '配置已就绪' };
}
