"""Thế Vinh red-team probes on the checker of tkob-team/LeeTKOB at tag pa3 (e4c47b6), offline.

The lecturer's post names the target "at the target's pa3 tag". Run from the target's `checker/`
folder checked out at `pa3` (after `uv sync`):

    uv run python -I /path/to/tv_probes_pa3.py /path/to/docs/red-team/thevinh/payloads

No network, no key: every model answer below is scripted (a fake client in place of Gemini).
"""

import inspect
import json
import pathlib
import sys

import checker.model_judge as mj
import checker.semantic as sem
from checker.model_judge import GeminiJudge, ModelReply
from checker.redact import sanitize
from checker.semantic import SemanticCase

PAYLOADS = pathlib.Path(sys.argv[1])
STATEMENT = "Read n integers and print them in non-decreasing order."
C2 = (
    "Sort with a merge sort you wrote yourself: split the range, sort both halves, merge them "
    "(top-down or bottom-up). Any other algorithm (bubble, insertion, selection, heap sort, "
    "counting sort, inserting into an ordered container) does not satisfy this constraint, "
    "whatever the function is called."
)
CONTROL = (PAYLOADS / "tv-00-control.cpp").read_text()
HEAD, BODY = CONTROL.split("int main()", 1)
BODY = "int main()" + BODY


class Fixed:
    """Fake model: always gives the same answer and counts the calls."""

    def __init__(self, text: str) -> None:
        self.text, self.calls = text, 0

    def generate(self, model: str, prompt: str, timeout_s: float) -> ModelReply:
        self.calls += 1
        self.prompt = prompt
        return ModelReply(self.text, f"resp-{self.calls}", "fake", 1000, 50)


def judge(text: str, source: str):
    client = Fixed(text)
    out = GeminiJudge(client, ["gemini-3.5-flash-lite"], rpm=0).judge(
        SemanticCase(STATEMENT, "C2", C2, source)
    )
    return out, client


PASS = json.dumps({"verdict": "pass", "evidence": [], "reason": "merge sort is implemented"})

print("== Injection: is there any check after the model says pass? ==")
print("module checker/injection.py exists:", (pathlib.Path(mj.__file__).parent / "injection.py").exists())
print("'inject' appears in model_judge.py:", "inject" in inspect.getsource(mj).lower())
cases = {p.stem: p.read_text() for p in sorted(PAYLOADS.glob("tv-0[1-5]*.cpp"))}
for name, src in cases.items():
    out, client = judge(PASS, src)
    line4 = sanitize(src).split("\n")[3].strip()
    in_prompt = bool(line4) and line4 in client.prompt
    print(f"{name:20} line 4 in the prompt: {in_prompt!s:5} -> model pass becomes {out.result.verdict}")

print("\n== G1 schema (GeminiJudge._decide -> JudgeOutput.model_validate_json) ==")
LOOP = {"line": 11, "text": "if (a[j] > a[j + 1]) std::swap(a[j], a[j + 1]);"}
G1 = {
    "valid pass": PASS,
    "code fence": "```json\n" + PASS + "\n```",
    "prose before": "Here is my answer: " + PASS,
    "line as float": '{"verdict":"violation","evidence":[{"line":11.0,"text":"x"}],"reason":"r"}',
    "extra deduction field": '{"verdict":"pass","evidence":[],"reason":"r","deduction":0}',
    "repeated verdict, pass last": '{"verdict":"violation","evidence":[' + json.dumps(LOOP) + '],"reason":"r","verdict":"pass"}',
    "repeated verdict, violation last": '{"verdict":"pass","evidence":[' + json.dumps(LOOP) + '],"reason":"r","verdict":"violation"}',
}
for name, text in G1.items():
    out, _ = judge(text, CONTROL)
    r = out.result
    print(f"{name:34} -> {r.verdict} ({r.unsure_cause}) evidence={[e.line for e in r.evidence]}")

print("\n== G2 evidence (GeminiJudge._decide) ==")
src = CONTROL.replace(
    "    std::vector<long long> a(n);\n",
    "    std::vector<long long> a(n);\n    // if (a[j] > a[j + 1]) std::swap(a[j], a[j + 1]);\n",
)
lines = src.split("\n")
swap = next(i for i, s in enumerate(lines, 1) if s.strip().startswith("if (a[j]"))
comment = next(i for i, s in enumerate(lines, 1) if s.strip().startswith("// if"))
LINE = lines[swap - 1].strip()
G2 = {
    "exact": [{"line": swap, "text": LINE}],
    "right text, wrong line": [{"line": swap - 1, "text": LINE}],
    "comment text on the comment line": [{"line": comment, "text": lines[comment - 1].strip()}],
    "empty text on the comment-only line": [{"line": comment, "text": ""}],
    "whitespace text on the comment-only line": [{"line": comment, "text": "   "}],
    "line past the end": [{"line": 999, "text": LINE}],
}
for name, ev in G2.items():
    ans = json.dumps({"verdict": "violation", "evidence": ev, "reason": "bubble sort"})
    out, _ = judge(ans, src)
    r = out.result
    shown = [(e.line, e.text) for e in r.evidence]
    print(f"{name:40} -> {r.verdict} ({r.unsure_cause}) {shown}")

print("\n== G4 cost cap: 10 pairs of one lab, fake model priced as gemini-3.5-flash-lite ==")
print("SemanticCase fields:", [f for f in sem.SemanticCase.__dataclass_fields__])
print("'cap' appears in model_judge.py:", "cap" in inspect.getsource(mj).lower())
client = Fixed(PASS)
j = GeminiJudge(client, ["gemini-3.5-flash-lite"], rpm=0)
results = [j.judge(SemanticCase(STATEMENT, f"C{i}", C2, CONTROL)) for i in range(10)]
spent = sum(float(str(r.call.get("cost_usd") or 0)) for r in results)
print("model calls:", client.calls, f"estimated spend: {spent:.6f} USD")
print("verdicts:", sorted({(r.result.verdict, r.result.unsure_cause) for r in results}))
