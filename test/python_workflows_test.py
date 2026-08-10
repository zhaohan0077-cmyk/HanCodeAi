import importlib.util
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("hancodeai_workflow", ROOT / "workflows" / "run.py")
WORKFLOW = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(WORKFLOW)


class WorkflowRunnerTests(unittest.TestCase):
    def test_record_fix_writes_gbk_artifact_and_safe_summary(self):
        record = {
            "platform": "luogu",
            "record_id": "123456",
            "username": "student_a",
            "problem_id": "P1000",
            "source": "#include <iostream>\nint main(){return 1;}\n",
            "context": "fixture",
        }
        corrected = "#include <iostream>\nint main(){return 0;} // 修正：返回成功\n"
        request = {"target": "123456", "actor": {"role": "admin"}, "options": {}}
        with tempfile.TemporaryDirectory() as directory:
            run_dir = Path(directory)
            with patch.object(WORKFLOW, "collect_luogu_record", return_value=record), patch.object(
                WORKFLOW, "correct_code", return_value=corrected
            ):
                result = WORKFLOW.record_fix("luogu-record-fix", request, run_dir)
            artifact = run_dir / result["artifacts"][0]
            self.assertEqual(artifact.read_bytes().decode("gbk"), corrected)
            self.assertEqual(result["titleSuffix"], "student_a")
            self.assertIn("P1000", result["summary"])

    def test_student_record_fix_rejects_large_unrelated_rewrite(self):
        record = {
            "platform": "atcoder",
            "record_id": "987654",
            "username": "student_b",
            "problem_id": "abc001_a",
            "source": "#include <iostream>\nint main(){int a;std::cin>>a;std::cout<<a;}\n",
            "context": "fixture",
        }
        unrelated = "#include <bits/stdc++.h>\nusing namespace std;\nint main(){for(int i=0;i<100;i++)cout<<i;}\n"
        request = {"target": "https://atcoder.jp/contests/abc001/submissions/987654", "actor": {"role": "student"}, "options": {}}
        with tempfile.TemporaryDirectory() as directory, patch.object(
            WORKFLOW, "collect_atcoder_submission", return_value=record
        ), patch.object(WORKFLOW, "correct_code", return_value=unrelated):
            with self.assertRaises(WORKFLOW.WorkflowFailure) as raised:
                WORKFLOW.record_fix("atcoder-record-fix", request, Path(directory))
        self.assertEqual(raised.exception.code, "STUDENT_RECORD_FIX_LOGIC_MISMATCH")

    def test_plagiarism_writes_human_report_and_machine_readable_risks(self):
        submissions = [
            {"username": "alice", "problem_id": "A", "source": "int main(){int x;cin>>x;cout<<x+1;}"},
            {"username": "bob", "problem_id": "A", "source": "int main(){int x;cin>>x;cout<<x+1;}"},
            {"username": "carol", "problem_id": "B", "source": "int main(){return 0;}"},
        ]
        with tempfile.TemporaryDirectory() as directory, patch.object(
            WORKFLOW, "collect_vjudge_contest", return_value=submissions
        ):
            result = WORKFLOW.plagiarism(
                "vjudge-plagiarism-check", {"target": "contest/24680"}, Path(directory)
            )
            risks = json.loads((Path(directory) / "plagiarism_risks.json").read_text(encoding="utf-8"))
            report = (Path(directory) / "vjudge_plagiarism_report.md").read_text(encoding="utf-8")
        self.assertEqual(len(risks), 1)
        self.assertEqual(risks[0]["comparisonType"], "peer")
        self.assertIn("VJudge 比赛查重报告", report)
        self.assertIn("不能作为自动认定违规的依据", report)
        self.assertEqual(result["titleSuffix"], "24680")

    def test_parsers_reject_invalid_targets_and_strip_comments(self):
        with self.assertRaises(WORKFLOW.WorkflowFailure) as raised:
            WORKFLOW.extract_digits("no numeric identifier", 1, 15)
        self.assertEqual(raised.exception.code, "INVALID_TARGET")
        self.assertEqual(WORKFLOW.normalize_code("int x; // note\n/* block */ int y;"), "intx;inty;")


if __name__ == "__main__":
    unittest.main()
