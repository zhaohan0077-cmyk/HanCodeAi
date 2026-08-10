const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const shell = $('#appShell');
const state = { user: null, workflows: [], jobs: [], settings: null, students: [], quota: null, page: 'home', jobFilter: 'all', poll: null };
const WORKFLOW_COPY = {
  'luogu-record-fix': { number: '01', title: '洛谷评测记录订正', text: '根据评测记录定位问题，生成保留原结构的 C++ 修正版。', target: '洛谷评测记录编号或链接', accent: '#dcecff' },
  'vjudge-record-fix': { number: '02', title: 'VJudge 评测记录订正', text: '支持 VJudge 中的洛谷与 AtCoder 来源记录。', target: 'VJudge Solution ID 或链接', accent: '#eee6ff' },
  'atcoder-record-fix': { number: '03', title: 'AtCoder 评测记录订正', text: '读取授权提交与题面，输出可人工复核的修正版。', target: 'AtCoder 提交链接或提交 ID', accent: '#e6ece9' },
  'luogu-plagiarism-check': { number: '04', title: '洛谷题单查重', text: '分析题解相似和提交互相相似的风险线索。', target: '洛谷题单链接或题单 ID', accent: '#fff0db' },
  'vjudge-plagiarism-check': { number: '05', title: 'VJudge 比赛查重', text: '生成用于教师人工复核的比赛代码风险报告。', target: 'VJudge 比赛链接或比赛 ID', accent: '#f4e6e4' },
};

document.addEventListener('DOMContentLoaded', boot);

async function boot() {
  bindStaticEvents();
  try { state.user = (await api('/api/v1/me')).user; await loadSessionData(); }
  catch { setGuest(); }
  render();
}

function bindStaticEvents() {
  $('#loginButton').addEventListener('click', () => openDialog('loginDialog'));
  $('#brandButton').addEventListener('click', () => navigate('home'));
  $('#logoutButton').addEventListener('click', logout);
  $('#refreshJobsButton').addEventListener('click', () => refreshJobs(true));
  $('#openCreateStudentButton').addEventListener('click', () => openDialog('createStudentDialog'));
  $('#loginForm').addEventListener('submit', login);
  $('#runForm').addEventListener('submit', submitJob);
  $('#passwordForm').addEventListener('submit', changePassword);
  $('#modelForm').addEventListener('submit', saveModels);
  $('#cookieForm').addEventListener('submit', saveCookies);
  $('#createStudentForm').addEventListener('submit', createStudent);
  $$('[data-page]').forEach(button => button.addEventListener('click', () => navigate(button.dataset.page)));
  $$('[data-settings-panel]').forEach(button => button.addEventListener('click', () => selectSettingsPanel(button.dataset.settingsPanel)));
  $$('#queueFilters [data-filter]').forEach(button => button.addEventListener('click', () => { state.jobFilter = button.dataset.filter; renderJobs(); }));
  $$('[data-guide]').forEach(button => button.addEventListener('click', () => showGuide(button.dataset.guide)));
  $$('[data-close]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
}

async function api(path, options = {}) {
  const response = await fetch(path, { ...options, headers: { 'content-type': 'application/json', ...(options.headers || {}) } });
  let body = {}; try { body = await response.json(); } catch {}
  if (!response.ok) { const error = new Error(body.error?.message || `请求失败 (${response.status})`); error.code = body.error?.code; error.status = response.status; throw error; }
  return body;
}

async function login(event) {
  event.preventDefault(); const form = new FormData(event.currentTarget);
  try {
    state.user = (await api('/api/v1/auth/login', { method: 'POST', body: JSON.stringify(Object.fromEntries(form)) })).user;
    event.currentTarget.reset(); $('#loginDialog').close(); await loadSessionData(); navigate('home'); toast(`欢迎，${state.user.username}`);
  } catch (error) { toast(error.message, true); }
}

async function logout() {
  try { await api('/api/v1/auth/logout', { method: 'POST' }); } catch {}
  clearInterval(state.poll); state.user = null; state.workflows = []; state.jobs = []; state.settings = null; setGuest(); navigate('home'); render();
}

function setGuest() { shell.className = 'shell guest-mode'; $('#instanceStatus').textContent = '等待登录'; $('#instanceHint').textContent = '登录后查看工作流配置状态'; $('.pulse').classList.remove('ready'); }

async function loadSessionData() {
  shell.className = `shell ${state.user.role}-mode`;
  const [workflows, jobs, settings] = await Promise.all([api('/api/v1/workflows'), api('/api/v1/jobs'), api('/api/v1/settings')]);
  state.workflows = workflows.workflows; state.jobs = jobs.jobs; state.settings = settings.settings;
  if (state.user.role === 'admin') state.students = (await api('/api/v1/students')).students;
  else state.quota = (await api(`/api/v1/students/${encodeURIComponent(state.user.username)}/quota`)).quota;
  clearInterval(state.poll); state.poll = setInterval(() => refreshJobs(false), 3000); render();
}

function render() {
  renderIdentity(); renderWorkflows(); renderJobs(); renderSettings(); renderStudents(); renderQuota();
}

function renderIdentity() {
  if (!state.user) return setGuest();
  shell.className = `shell ${state.user.role}-mode`;
  $('#userBadge').textContent = `${state.user.username} · ${state.user.role === 'admin' ? '管理员' : '学生'}`;
  const ready = state.workflows.filter(item => item.ready).length;
  $('#instanceStatus').textContent = `${ready} / ${state.workflows.length} 项能力就绪`;
  $('#instanceHint').textContent = ready === state.workflows.length ? '全部可用' : '请前往“我的”完成缺失设置';
  $('.pulse').classList.toggle('ready', ready === state.workflows.length);
  $('#workflowHeading').textContent = state.user.role === 'admin' ? '订正与查重工作流' : '评测记录订正';
}

function renderWorkflows() {
  const workflows = state.user ? state.workflows : Object.keys(WORKFLOW_COPY).slice(0, 3).map(id => ({ id, ready: false, readinessMessage: '登录后使用' }));
  $('#workflowGrid').innerHTML = workflows.map(item => {
    const copy = WORKFLOW_COPY[item.id]; if (!copy) return '';
    return `<button class="workflow-card accent-${copy.number}" data-workflow="${item.id}" ${state.user && !item.ready ? 'disabled' : ''}><span class="number">${copy.number}</span><h3>${copy.title}</h3><p>${copy.text}</p><footer><span class="${item.ready ? 'state-ready' : 'state-missing'}">${escapeHtml(item.readinessMessage || '登录后使用')}</span><span>→</span></footer></button>`;
  }).join('');
  $$('#workflowGrid [data-workflow]').forEach(button => button.addEventListener('click', () => openWorkflow(button.dataset.workflow)));
}

function openWorkflow(id) {
  if (!state.user) return openDialog('loginDialog');
  const workflow = state.workflows.find(item => item.id === id); if (!workflow?.ready) return toast(workflow?.readinessMessage || '配置未就绪', true);
  const copy = WORKFLOW_COPY[id]; const form = $('#runForm'); form.reset(); form.elements.workflow.value = id;
  $('#runTitle').textContent = copy.title; $('#runHint').textContent = copy.text; $('#targetLabel').firstChild.textContent = `${copy.target} `; openDialog('runDialog');
}

async function submitJob(event) {
  event.preventDefault(); const form = new FormData(event.currentTarget);
  try {
    const result = await api('/api/v1/jobs', { method: 'POST', body: JSON.stringify({ workflow: form.get('workflow'), target: form.get('target') }) });
    state.jobs.unshift(result.job); $('#runDialog').close(); navigate('queue'); renderJobs(); toast('任务已加入队列');
  } catch (error) { toast(error.message, true); }
}

async function refreshJobs(showMessage) {
  if (!state.user) return;
  try { state.jobs = (await api('/api/v1/jobs')).jobs; renderJobs(); if (showMessage) toast('任务状态已刷新'); } catch (error) { if (showMessage) toast(error.message, true); }
}

function renderJobs() {
  const host = $('#jobList'); if (!state.user) { host.innerHTML = ''; return; }
  $$('#queueFilters [data-filter]').forEach(button => button.classList.toggle('active', button.dataset.filter === state.jobFilter));
  const jobs = state.jobs.filter(job => state.jobFilter === 'all' || (state.jobFilter === 'active' ? ['queued','running'].includes(job.status) : ['succeeded','failed'].includes(job.status)));
  host.innerHTML = jobs.length ? jobs.map(job => `<article class="job-card"><div><h3>${escapeHtml(job.title)}</h3><p>${escapeHtml(job.owner)} · ${escapeHtml(job.workflow)}</p></div><div><span class="job-status ${job.status}">${statusText(job.status)}</span></div><div><p>${formatTime(job.submittedAt)}</p></div><div class="card-actions"><button class="button ghost mini" data-detail="${job.id}">详情</button>${['succeeded','failed'].includes(job.status) ? `<button class="button ghost mini danger" data-delete-job="${job.id}">删除</button>` : ''}</div></article>`).join('') : '<div class="empty-state">当前筛选下没有任务。</div>';
  $$('[data-detail]').forEach(button => button.addEventListener('click', () => showJob(button.dataset.detail)));
  $$('[data-delete-job]').forEach(button => button.addEventListener('click', () => deleteJob(button.dataset.deleteJob)));
}

async function showJob(id) {
  try {
    const [jobResult, logResult, artifactResult] = await Promise.all([api(`/api/v1/jobs/${id}`), api(`/api/v1/jobs/${id}/logs`), api(`/api/v1/jobs/${id}/artifacts`)]);
    const job = jobResult.job; $('#detailTitle').textContent = job.title;
    $('#detailMeta').innerHTML = `<span class="job-status ${job.status}">${statusText(job.status)}</span><span class="status-pill">${escapeHtml(job.owner)}</span><span class="status-pill">${formatTime(job.submittedAt)}</span>`;
    $('#detailSummary').textContent = job.error ? `${job.error.code}: ${job.error.message}` : (job.summary || '任务尚未生成摘要。');
    $('#detailLogs').textContent = logResult.logs.length ? logResult.logs.map(item => `[${formatTime(item.at)}] ${item.message}`).join('\n') : '暂无日志';
    $('#detailArtifacts').innerHTML = artifactResult.artifacts.length ? artifactResult.artifacts.map(name => `<a class="button ghost mini" href="/api/v1/jobs/${encodeURIComponent(id)}/artifacts/${encodeURIComponent(name)}">下载 ${escapeHtml(name)}</a>`).join('') : '';
    openDialog('jobDetailDialog');
  } catch (error) { toast(error.message, true); }
}

async function deleteJob(id) {
  if (!confirm('确定删除这个已结束任务及其本地产物吗？')) return;
  try { await api(`/api/v1/jobs/${encodeURIComponent(id)}`, { method: 'DELETE' }); state.jobs = state.jobs.filter(item => item.id !== id); renderJobs(); toast('任务已删除'); } catch (error) { toast(error.message, true); }
}

function renderSettings() {
  if (!state.user || !state.settings) return;
  const credentials = state.settings.credentials || {}; setSaved('luoguSavedStatus', credentials.luoguSaved); setSaved('vjudgeSavedStatus', credentials.vjudgeSaved); setSaved('atcoderSavedStatus', credentials.atcoderSaved);
  $('#cookieOwnerHint').textContent = state.user.role === 'student' ? '这里保存的是你的个人 Cookie，不会使用管理员 Cookie。' : '这里保存管理员运行任务时使用的全局 Cookie。';
  if (state.user.role === 'admin') {
    const ai = state.settings.ai || {}; $('#modelForm').elements.aiBaseUrl.value = ai.baseUrl || ''; $('#modelForm').elements.recordFixModel.value = ai.recordFixModel || ''; $('#modelForm').elements.plagiarismModel.value = ai.plagiarismModel || ''; setSaved('aiSavedStatus', ai.apiKeySaved, 'API Key');
  }
}

async function saveModels(event) {
  event.preventDefault(); const f = event.currentTarget.elements; const payload = { aiBaseUrl: f.aiBaseUrl.value, recordFixModel: f.recordFixModel.value, plagiarismModel: f.plagiarismModel.value };
  if (f.aiApiKey.value) payload.aiApiKey = f.aiApiKey.value; if (f.clearAiApiKey.checked) payload.clearFields = ['aiApiKey'];
  try { state.settings = (await api('/api/v1/settings', { method: 'PATCH', body: JSON.stringify(payload) })).settings; event.currentTarget.reset(); renderSettings(); await reloadWorkflows(); toast('模型设置已保存'); } catch (error) { toast(error.message, true); }
}

async function saveCookies(event) {
  event.preventDefault(); const f = event.currentTarget.elements; const payload = {}; const fields = ['luoguClientId','luoguUid','vjudgeJsessionId','atcoderRevelSession']; fields.forEach(name => { if (f[name].value) payload[name] = f[name].value; });
  payload.clearFields = []; if (f.clearLuogu.checked) payload.clearFields.push('luoguClientId','luoguUid'); if (f.clearVjudge.checked) payload.clearFields.push('vjudgeJsessionId'); if (f.clearAtcoder.checked) payload.clearFields.push('atcoderRevelSession');
  const url = state.user.role === 'admin' ? '/api/v1/settings' : '/api/v1/me/credentials';
  try { state.settings = (await api(url, { method: 'PATCH', body: JSON.stringify(payload) })).settings; event.currentTarget.reset(); renderSettings(); await reloadWorkflows(); toast('平台凭据状态已更新'); } catch (error) { toast(error.message, true); }
}

async function reloadWorkflows() { state.workflows = (await api('/api/v1/workflows')).workflows; renderIdentity(); renderWorkflows(); }

async function changePassword(event) {
  event.preventDefault(); const payload = Object.fromEntries(new FormData(event.currentTarget));
  try { await api('/api/v1/me/password', { method: 'PATCH', body: JSON.stringify(payload) }); event.currentTarget.reset(); toast('密码已更新'); } catch (error) { toast(error.message, true); }
}

function renderStudents() {
  const host = $('#studentList'); if (state.user?.role !== 'admin') { host.innerHTML = ''; return; }
  host.innerHTML = state.students.length ? state.students.map(item => `<article class="student-card"><div><h3>${escapeHtml(item.username)}</h3><p>创建于 ${formatTime(item.createdAt)}</p></div><div class="student-controls"><label>日额度<input type="number" min="0" value="${item.quota?.daily?.limit ?? 0}" data-daily="${escapeHtml(item.username)}"></label><label>周额度<input type="number" min="0" value="${item.quota?.weekly?.limit ?? 0}" data-weekly="${escapeHtml(item.username)}"></label><label>增加临时额度<input type="number" min="0" value="0" data-temporary="${escapeHtml(item.username)}"></label></div><div class="card-actions"><button class="button ghost mini" data-save-student="${escapeHtml(item.username)}">保存额度</button><button class="button ghost mini" data-password-student="${escapeHtml(item.username)}">改密</button><button class="button ghost mini danger" data-delete-student="${escapeHtml(item.username)}">删除</button></div></article>`).join('') : '<div class="empty-state">还没有学生账号。</div>';
  $$('[data-save-student]').forEach(button => button.addEventListener('click', () => saveStudentQuota(button.dataset.saveStudent)));
  $$('[data-password-student]').forEach(button => button.addEventListener('click', () => changeStudentPassword(button.dataset.passwordStudent)));
  $$('[data-delete-student]').forEach(button => button.addEventListener('click', () => deleteStudent(button.dataset.deleteStudent)));
}

async function createStudent(event) {
  event.preventDefault(); const payload = Object.fromEntries(new FormData(event.currentTarget)); payload.daily = Number(payload.daily); payload.weekly = Number(payload.weekly);
  try { await api('/api/v1/students', { method: 'POST', body: JSON.stringify(payload) }); state.students = (await api('/api/v1/students')).students; renderStudents(); event.currentTarget.reset(); $('#createStudentDialog').close(); toast('学生账号已创建'); } catch (error) { toast(error.message, true); }
}

async function saveStudentQuota(username) {
  const payload = { daily: Number(document.querySelector(`[data-daily="${cssEscape(username)}"]`).value), weekly: Number(document.querySelector(`[data-weekly="${cssEscape(username)}"]`).value), temporary: Number(document.querySelector(`[data-temporary="${cssEscape(username)}"]`).value) };
  try { await api(`/api/v1/students/${encodeURIComponent(username)}/quota`, { method: 'PATCH', body: JSON.stringify(payload) }); state.students = (await api('/api/v1/students')).students; renderStudents(); toast('额度已保存'); } catch (error) { toast(error.message, true); }
}

async function changeStudentPassword(username) { const password = prompt(`输入 ${username} 的新密码（至少 8 位）`); if (!password) return; try { await api(`/api/v1/students/${encodeURIComponent(username)}`, { method: 'PATCH', body: JSON.stringify({ password }) }); toast('学生密码已更新'); } catch (error) { toast(error.message, true); } }
async function deleteStudent(username) { if (!confirm(`确定删除学生 ${username} 吗？`)) return; try { await api(`/api/v1/students/${encodeURIComponent(username)}`, { method: 'DELETE' }); state.students = state.students.filter(item => item.username !== username); renderStudents(); toast('学生已删除'); } catch (error) { toast(error.message, true); } }

function renderQuota() {
  if (state.user?.role !== 'student' || !state.quota) return;
  $('#quotaGrid').innerHTML = [['临时额度',state.quota.temporary.remaining,'每日清空'],['日额度',`${state.quota.daily.remaining} / ${state.quota.daily.limit}`,'每日刷新'],['周额度',`${state.quota.weekly.remaining} / ${state.quota.weekly.limit}`,'每周一刷新']].map(([label,value,hint]) => `<article class="quota-card"><span>${label}</span><strong>${value}</strong><small>${hint}</small></article>`).join('');
}

function navigate(page) { if (!state.user && page !== 'home') return openDialog('loginDialog'); state.page = page; $$('.page').forEach(item => item.classList.toggle('active', item.id === `${page}Page`)); $$('[data-page]').forEach(button => button.classList.toggle('active', button.dataset.page === page)); if (page === 'queue') refreshJobs(false); }
function selectSettingsPanel(panel) { $$('[data-settings-panel]').forEach(button => button.classList.toggle('active', button.dataset.settingsPanel === panel)); $$('[data-panel]').forEach(item => item.classList.toggle('active', item.dataset.panel === panel)); }
function showGuide(platform) { const names = { luogu: '洛谷 Cookie 获取指南', vjudge: 'VJudge Cookie 获取指南', atcoder: 'AtCoder Cookie 获取指南' }; $('#guideTitle').textContent = names[platform]; $('#guideImage').src = `/${platform}-cookie-guide.svg`; openDialog('cookieGuideDialog'); }
function setSaved(id, saved, label = '') { const element = $(`#${id}`); element.textContent = saved ? `${label}已保存` : `${label}未保存`; element.classList.toggle('saved', Boolean(saved)); }
function openDialog(id) { const dialog = $(`#${id}`); if (!dialog.open) dialog.showModal(); }
function toast(message, error = false) { const box = $('#toast'); box.textContent = message; box.classList.toggle('error', error); box.classList.add('show'); clearTimeout(box.timer); box.timer = setTimeout(() => box.classList.remove('show'), 3400); }
function statusText(status) { return ({ queued: '排队中', running: '运行中', succeeded: '已完成', failed: '失败' })[status] || status; }
function formatTime(value) { try { return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)); } catch { return String(value || ''); } }
function escapeHtml(value) { return String(value ?? '').replace(/[&<>'"]/g, char => ({ '&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;' })[char]); }
function cssEscape(value) { return globalThis.CSS?.escape ? CSS.escape(value) : String(value).replace(/[^A-Za-z0-9_-]/g, '\\$&'); }
