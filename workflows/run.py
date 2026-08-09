#!/usr/bin/env python3
"""Standalone HanCodeAi workflow runner. Secrets are read from the environment only."""
from __future__ import annotations

import difflib
import html
import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

import requests

UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36"
TIMEOUT = 30


class WorkflowFailure(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code


def main() -> int:
    if len(sys.argv) != 3:
        print("usage: run.py input.json output.json", file=sys.stderr)
        return 2
    input_path, output_path = map(Path, sys.argv[1:])
    try:
        request = json.loads(input_path.read_text(encoding="utf-8"))
        workflow = request["workflow"]
        if workflow.endswith("record-fix"):
            result = record_fix(workflow, request, output_path.parent)
        elif workflow.endswith("plagiarism-check"):
            result = plagiarism(workflow, request, output_path.parent)
        else:
            raise WorkflowFailure("UNKNOWN_WORKFLOW", "Unknown workflow")
        response = {"ok": True, "result": result}
    except WorkflowFailure as exc:
        response = {"ok": False, "error": {"code": exc.code, "message": str(exc)}}
    except Exception:
        response = {"ok": False, "error": {"code": "WORKFLOW_FAILED", "message": "Workflow failed while processing remote data"}}
    output_path.write_text(json.dumps(response, ensure_ascii=False, indent=2), encoding="utf-8")
    return 0


def record_fix(workflow: str, request: dict, run_dir: Path) -> dict:
    target = str(request.get("target", "")).strip()
    if workflow == "luogu-record-fix":
        data = collect_luogu_record(target)
    elif workflow == "vjudge-record-fix":
        data = collect_vjudge_solution(target)
    else:
        data = collect_atcoder_submission(target)
    corrected = correct_code(data, str(request.get("options", {}).get("prompt", "")))
    if request.get("actor", {}).get("role") == "student" and change_ratio(data["source"], corrected) >= 0.5:
        raise WorkflowFailure("STUDENT_RECORD_FIX_LOGIC_MISMATCH", "The corrected program differs too much from the original program")
    filename = safe_name(f"{data['platform']}_{data['record_id']}_fixed.cpp")
    (run_dir / filename).write_bytes(corrected.encode("gbk", errors="replace"))
    summary = f"{data['platform']} {data['record_id']} · {data.get('problem_id', 'unknown')} · {data['username']}"
    return {"titleSuffix": data["username"] or data["record_id"], "artifacts": [filename], "summary": summary}


def collect_luogu_record(target: str) -> dict:
    record_id = extract_digits(target, 6, 12)
    response = session_luogu().get(f"https://www.luogu.com.cn/record/{record_id}", timeout=TIMEOUT)
    if response.status_code in (401, 403) or "login" in response.url:
        raise WorkflowFailure("LUOGU_CREDENTIAL_INVALID", "Luogu credentials are invalid or cannot access this record")
    payload = hydration_json(response.text)
    record = find_mapping(payload, lambda item: "sourceCode" in item and ("id" in item or "record" in item))
    if not record:
        record = find_mapping(payload, lambda item: "sourceCode" in item)
    if not record or not record.get("sourceCode"):
        raise WorkflowFailure("RECORD_SOURCE_UNAVAILABLE", "Luogu record source code is unavailable")
    user = record.get("user") if isinstance(record.get("user"), dict) else {}
    problem = record.get("problem") if isinstance(record.get("problem"), dict) else {}
    return {"platform": "luogu", "record_id": record_id, "username": str(user.get("name") or user.get("username") or record.get("userName") or "unknown"), "problem_id": str(problem.get("pid") or record.get("problemId") or "unknown"), "source": str(record["sourceCode"]), "context": json.dumps(record, ensure_ascii=False)[:30000]}


def collect_vjudge_solution(target: str) -> dict:
    solution_id = extract_digits(target, 4, 15)
    cookie = require_env("HANCODEAI_VJUDGE_JSESSIONID", "VJUDGE_CREDENTIAL_MISSING")
    response = requests.get(f"https://vjudge.net/solution/data/{solution_id}", headers={"User-Agent": UA}, cookies={"JSESSIONID": cookie}, timeout=TIMEOUT)
    if response.status_code in (401, 403):
        raise WorkflowFailure("VJUDGE_CREDENTIAL_INVALID", "VJudge credentials are invalid")
    try:
        payload = response.json()
    except ValueError as exc:
        raise WorkflowFailure("VJUDGE_RESPONSE_INVALID", "VJudge returned invalid solution data") from exc
    source = payload.get("source") or payload.get("sourceCode") or payload.get("code")
    if not source:
        raise WorkflowFailure("RECORD_SOURCE_UNAVAILABLE", "VJudge solution source code is unavailable")
    return {"platform": "vjudge", "record_id": solution_id, "username": str(payload.get("author") or payload.get("username") or payload.get("userId") or "unknown"), "problem_id": str(payload.get("problemId") or payload.get("probNum") or "unknown"), "source": str(source), "context": json.dumps(payload, ensure_ascii=False)[:30000]}


def collect_atcoder_submission(target: str) -> dict:
    match = re.search(r"atcoder\.jp/contests/([a-zA-Z0-9_-]+)/submissions/(\d+)", target)
    if not match:
        raise WorkflowFailure("INVALID_TARGET", "AtCoder record correction requires a complete submission URL")
    contest, submission_id = match.groups()
    cookies = {}
    if os.getenv("HANCODEAI_ATCODER_REVEL_SESSION"):
        cookies["REVEL_SESSION"] = os.environ["HANCODEAI_ATCODER_REVEL_SESSION"]
    response = requests.get(target, headers={"User-Agent": UA}, cookies=cookies, timeout=TIMEOUT)
    if response.status_code in (401, 403):
        raise WorkflowFailure("ATCODER_CREDENTIAL_INVALID", "AtCoder credentials cannot access this submission")
    code_match = re.search(r'<pre[^>]+id="submission-code"[^>]*>(.*?)</pre>', response.text, re.S | re.I)
    if not code_match:
        raise WorkflowFailure("RECORD_SOURCE_UNAVAILABLE", "AtCoder submission source code is unavailable")
    username = first_group(response.text, [r'/users/([^"/]+)', r'User.*?<td[^>]*>([^<]+)']) or "unknown"
    problem_id = first_group(response.text, [rf'/contests/{re.escape(contest)}/tasks/([^"/]+)']) or "unknown"
    return {"platform": "atcoder", "record_id": submission_id, "username": html.unescape(username).strip(), "problem_id": problem_id, "source": html.unescape(code_match.group(1)), "context": strip_html(response.text)[:30000]}


def correct_code(data: dict, preference: str) -> str:
    base_url = require_env("HANCODEAI_AI_BASE_URL", "AI_CONFIG_MISSING").rstrip("/")
    api_key = require_env("HANCODEAI_AI_API_KEY", "AI_CONFIG_MISSING")
    model = require_env("HANCODEAI_RECORD_FIX_MODEL", "AI_CONFIG_MISSING")
    prompt = f"""Correct this competitive-programming C++ submission with the smallest necessary changes. Return JSON only as {{\"code\":\"complete corrected C++\"}}. Preserve structure, add // 修正： comments to changed lines, and finish with a block comment containing 出的问题、修改内容、为什么这样改. Platform: {data['platform']}; problem: {data['problem_id']}; context: {data['context']}; preference: {preference}; source:\n{data['source']}"""
    response = requests.post(f"{base_url}/chat/completions", headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}, json={"model": model, "messages": [{"role": "user", "content": prompt}]}, timeout=180)
    if response.status_code >= 400:
        raise WorkflowFailure("AI_REQUEST_FAILED", f"AI service returned HTTP {response.status_code}")
    content = response.json()["choices"][0]["message"]["content"]
    parsed = parse_json_content(content)
    code = str(parsed.get("code", "")).strip()
    if "#include" not in code or "main" not in code:
        raise WorkflowFailure("AI_RESPONSE_INVALID", "AI response did not contain valid C++")
    return code


def plagiarism(workflow: str, request: dict, run_dir: Path) -> dict:
    target = str(request.get("target", "")).strip()
    submissions = collect_vjudge_contest(target) if workflow.startswith("vjudge") else collect_luogu_training(target)
    if len(submissions) < 2:
        raise WorkflowFailure("SUBMISSIONS_INSUFFICIENT", "At least two readable submissions are required")
    risks = []
    for index, left in enumerate(submissions):
        for right in submissions[index + 1:]:
            ratio = difflib.SequenceMatcher(None, normalize_code(left["source"]), normalize_code(right["source"])).ratio()
            if ratio >= 0.72:
                risks.append({"comparisonType": "peer", "severity": "high" if ratio >= 0.88 else "medium", "left": left["username"], "right": right["username"], "similarity": round(ratio, 4), "problem": left.get("problem_id", "unknown")})
    title = "VJudge 比赛查重" if workflow.startswith("vjudge") else "洛谷题单查重"
    lines = [f"# {title}报告", "", "> 相似度结果仅用于辅助人工复核，不能作为自动认定违规的依据。", "", f"采集提交：{len(submissions)}", f"风险组合：{len(risks)}", "", "## 风险明细", ""]
    lines.extend(f"- **{item['severity']}** · {item['left']} ↔ {item['right']} · {item['problem']} · {item['similarity']:.1%}" for item in risks)
    if not risks:
        lines.append("- 未发现达到当前阈值的学生间相似风险。")
    report_name = "vjudge_plagiarism_report.md" if workflow.startswith("vjudge") else "luogu_plagiarism_report.md"
    detail_name = "plagiarism_risks.json"
    (run_dir / report_name).write_text("\n".join(lines) + "\n", encoding="utf-8")
    (run_dir / detail_name).write_text(json.dumps(risks, ensure_ascii=False, indent=2), encoding="utf-8")
    return {"titleSuffix": extract_digits(target, 1, 15), "artifacts": [report_name, detail_name], "summary": f"提交 {len(submissions)}，风险 {len(risks)}"}


def collect_vjudge_contest(target: str) -> list[dict]:
    contest_id = extract_digits(target, 1, 15)
    cookie = require_env("HANCODEAI_VJUDGE_JSESSIONID", "VJUDGE_CREDENTIAL_MISSING")
    session = requests.Session(); session.headers["User-Agent"] = UA; session.cookies.set("JSESSIONID", cookie)
    response = session.get("https://vjudge.net/status/data", params={"draw": 1, "start": 0, "length": 500, "contestId": contest_id}, timeout=TIMEOUT)
    if response.status_code in (401, 403): raise WorkflowFailure("VJUDGE_CREDENTIAL_INVALID", "VJudge credentials are invalid")
    payload = response.json(); rows = payload.get("data") if isinstance(payload, dict) else []
    result = []
    for row in rows[:200]:
        run_id = row.get("runId") or row.get("id")
        if not run_id: continue
        detail = session.get(f"https://vjudge.net/solution/data/{run_id}", timeout=TIMEOUT).json()
        source = detail.get("source") or detail.get("sourceCode") or detail.get("code")
        if source: result.append({"username": str(row.get("userName") or row.get("author") or "unknown"), "problem_id": str(row.get("probNum") or row.get("problemId") or "unknown"), "source": str(source)})
    return result


def collect_luogu_training(target: str) -> list[dict]:
    training_id = extract_digits(target, 1, 15)
    response = session_luogu().get(f"https://www.luogu.com.cn/training/{training_id}#scoreboard", timeout=TIMEOUT)
    if response.status_code in (401, 403): raise WorkflowFailure("LUOGU_CREDENTIAL_INVALID", "Luogu credentials are invalid")
    payload = hydration_json(response.text)
    record_ids = sorted({str(value) for value in recursive_values(payload, {"recordId", "record_id", "rid"}) if str(value).isdigit()})[:200]
    result = []
    for record_id in record_ids:
        try:
            record = collect_luogu_record(record_id)
            result.append({"username": record["username"], "problem_id": record["problem_id"], "source": record["source"]})
        except WorkflowFailure:
            continue
    return result


def session_luogu() -> requests.Session:
    client_id = require_env("HANCODEAI_LUOGU_CLIENT_ID", "LUOGU_CREDENTIAL_MISSING")
    uid = require_env("HANCODEAI_LUOGU_UID", "LUOGU_CREDENTIAL_MISSING")
    session = requests.Session(); session.headers["User-Agent"] = UA
    session.cookies.update({"__client_id": client_id, "_uid": uid})
    return session


def hydration_json(text: str) -> dict:
    match = re.search(r'window\._feInjection\s*=\s*JSON\.parse\("((?:\\.|[^"\\])*)"\)', text, re.S)
    if match:
        decoded = json.loads(f'"{match.group(1)}"')
        return json.loads(decoded)
    match = re.search(r'window\._feInjection\s*=\s*(\{.*?\})\s*;</script>', text, re.S)
    if match:
        return json.loads(match.group(1))
    raise WorkflowFailure("REMOTE_RESPONSE_INVALID", "Could not parse platform response")


def find_mapping(value, predicate):
    if isinstance(value, dict):
        if predicate(value): return value
        for child in value.values():
            found = find_mapping(child, predicate)
            if found: return found
    elif isinstance(value, list):
        for child in value:
            found = find_mapping(child, predicate)
            if found: return found
    return None


def recursive_values(value, keys: set[str]):
    if isinstance(value, dict):
        for key, child in value.items():
            if key in keys: yield child
            yield from recursive_values(child, keys)
    elif isinstance(value, list):
        for child in value: yield from recursive_values(child, keys)


def parse_json_content(content: str) -> dict:
    text = str(content).strip()
    text = re.sub(r'^```(?:json)?\s*|\s*```$', '', text, flags=re.I)
    text = re.sub(r'^json\s*', '', text, flags=re.I)
    try: return json.loads(text)
    except json.JSONDecodeError as exc: raise WorkflowFailure("AI_RESPONSE_INVALID", "AI response was not valid JSON") from exc


def change_ratio(before: str, after: str) -> float:
    left = [line.strip() for line in before.splitlines() if line.strip()]
    right = [line.strip() for line in after.splitlines() if line.strip() and "// 修正：" not in line]
    changed = sum(max(block[2] - block[1], block[4] - block[3]) for block in difflib.SequenceMatcher(None, left, right).get_opcodes() if block[0] != "equal")
    return changed / max(1, len(right))


def normalize_code(source: str) -> str:
    source = re.sub(r'//.*?$|/\*.*?\*/', '', source, flags=re.M | re.S)
    return re.sub(r'\s+', '', source)


def extract_digits(value: str, minimum: int, maximum: int) -> str:
    matches = re.findall(rf'(?<!\d)(\d{{{minimum},{maximum}}})(?!\d)', value)
    if not matches: raise WorkflowFailure("INVALID_TARGET", "Target does not contain a valid numeric identifier")
    return matches[-1]


def require_env(name: str, code: str) -> str:
    value = os.getenv(name, "").strip()
    if not value: raise WorkflowFailure(code, f"Required local configuration {name} is missing")
    return value


def safe_name(value: str) -> str:
    return re.sub(r'[^A-Za-z0-9_.-]+', '_', value)[:120]


def first_group(text: str, patterns: list[str]):
    for pattern in patterns:
        match = re.search(pattern, text, re.S | re.I)
        if match: return match.group(1)
    return None


def strip_html(text: str) -> str:
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', text))).strip()


if __name__ == "__main__":
    raise SystemExit(main())
