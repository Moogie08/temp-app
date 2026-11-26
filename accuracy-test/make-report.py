from pathlib import Path
import json
import html
import csv

root = Path(__file__).parent
reference = json.loads((root / 'reference-answers.json').read_text())
sources = [
    ('Requested primary model', 'gemini-results.json'),
    ('Website fallback model', 'fallback-results.json'),
    ('Upgrade trial: Gemini 4 Argon', 'argon-results.json'),
    ('Upgrade trial: Gemini 3.1 Pro', 'pro-results.json'),
    ('Upgrade trial: Gemini 3.8 Flash', 'flash-38-results.json'),
    ('Gemini 3.8 Flash retry: free daily quota', 'flash-38-retry-results.json'),
]
esc = lambda value: html.escape(str(value))
def display(value):
    if value is None:
        return 'Not derivable / undefined'
    number = value['value']
    text = f'{number:,.2f}'.rstrip('0').rstrip('.') if isinstance(number, float) else f'{number:,}' if isinstance(number, int) else 'Not derivable / undefined'
    return text + (' · ' + str(value['label']) if value.get('label') else '')

sections = []
csv_rows = []
overview = []
for title, filename in sources:
    path = root / filename
    if not path.exists():
        continue
    run = json.loads(path.read_text())
    answers = {answer['id']: answer for batch in run['batches'] for answer in batch.get('answers', [])}
    batches = {id: batch for batch in run['batches'] for id in batch['ids']}
    passed = sum(answer['passed'] for answer in answers.values())
    score = f'{passed} / {len(answers)} ({passed/len(answers)*100:.1f}%)' if answers else 'Not measurable — no completed analysis responses'
    versions = sorted({batch.get('modelVersion') for batch in run['batches'] if batch.get('modelVersion')})
    numerical = [answer for answer in answers.values() if answer['expected']['value'] is not None]
    limits = [answer for answer in answers.values() if answer['expected']['value'] is None]
    breakdown = f'Numeric checks: {sum(a["passed"] for a in numerical)}/{len(numerical)}. Undefined or unavailable-data checks: {sum(a["passed"] for a in limits)}/{len(limits)}.' if answers else 'No arithmetic accuracy percentage can be assigned.'
    overview.append(f'<li><strong>{esc(title)}:</strong> {esc(score)}. {esc(breakdown)}</li>')
    rows = []
    for test in reference['tests']:
        answer = answers.get(test['id'])
        batch = batches.get(test['id'], {})
        if answer:
            actual = display(answer['actual']) if answer.get('actual') else 'Missing or invalid answer'
            state = 'PASS' if answer['passed'] else 'FAIL'
            explanation = answer.get('actual', {}).get('explanation', '') if answer.get('actual') else ''
        else:
            actual = batch.get('error', 'Not attempted')
            state = 'NOT SCORED'
            explanation = batch.get('errorMessage', 'No generated answer available to compare.')
        rows.append(f'<tr><td><strong>{esc(test["id"])}</strong><br><small>{esc(test["group"])}</small></td><td>{esc(test["question"])}<details><summary>Reference calculation</summary>{esc(test["calculation"])}</details></td><td>{esc(display(test["expected"]))}</td><td>{esc(actual)}<details><summary>Model explanation / service error</summary>{esc(explanation)}</details></td><td class="{state.lower().replace(" ","-")}">{state}</td></tr>')
        csv_rows.append([title, run['requestedModel'], ', '.join(versions), test['id'], test['question'], test['expected']['value'], test['expected']['label'], answer.get('actual', {}).get('value') if answer and answer.get('actual') else '', answer.get('actual', {}).get('label') if answer and answer.get('actual') else '', state, explanation])
    tokens = sum(batch.get('usage', {}).get('totalTokenCount', 0) for batch in run['batches'])
    sections.append(f'<section><h2>{esc(title)}</h2><p>Requested: <code>{esc(run["requestedModel"])}</code> · Reported response model: <strong>{esc(", ".join(versions) or "No completed analysis response")}</strong></p><div class="score">{esc(score)}</div><p>{esc(breakdown)}</p><p>{len(answers)} of {len(reference["tests"])} checks received scoreable answers. Service failures are not counted as incorrect arithmetic. Usage reported for successful responses: {tokens:,} tokens.</p><p><small>{esc(run.get("method", ""))}<br>Run: {esc(run["startedAt"])} to {esc(run.get("finishedAt", "in progress"))}</small></p><div class="table-wrap"><table><thead><tr><th>Check</th><th>Question</th><th>Independent reference</th><th>Gemini result</th><th>Result</th></tr></thead><tbody>{"".join(rows)}</tbody></table></div></section>')

quality = ''.join(f'<li>{esc(item)}</li>' for item in reference['dataQuality'])
reconciliation = ''.join(f'<tr><td>{esc(row["month"])}</td><td>{row["calculated"]["gateAttendance"]:,}</td><td>${row["calculated"]["onSiteRevenue"]:,.2f}</td><td>{"Match" if row["matchesWithinOneCent"] else "Mismatch"}</td></tr>' for row in reference['summaryReconciliation'])
page = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PCC fake-data Gemini accuracy report</title><style>
*{{box-sizing:border-box}}body{{margin:0;background:#f8f5ee;color:#24312f;font:15px/1.65 system-ui,sans-serif}}main{{max-width:1450px;margin:auto;padding:42px 25px}}h1{{font-size:clamp(28px,4vw,43px);line-height:1.2;margin:12px 0}}h2{{font-size:24px;margin:0 0 12px}}h3{{font-size:18px}}.eyebrow{{color:#93641f;letter-spacing:.12em;font-size:12px;font-weight:700}}section,.intro{{background:#fffefa;border:1px solid #e5ddcf;border-radius:14px;padding:25px;margin:24px 0}}.score{{padding:16px;background:#eef5f1;border-radius:9px;font-size:22px;font-weight:650}}.notice{{padding:16px;background:#fff2d9;border-left:4px solid #b8863e}}.table-wrap{{overflow-x:auto}}table{{width:100%;border-collapse:collapse;font-size:13px;margin-top:18px}}th,td{{padding:13px 12px;border-bottom:1px solid #e6e1d6;vertical-align:top;text-align:left}}th{{background:#f4eddf}}td:nth-child(2){{min-width:230px}}details{{font-size:12px;margin-top:9px;max-width:420px}}summary{{cursor:pointer;color:#78623d}}small{{color:#65736b}}.pass{{color:#187253;font-weight:700}}.fail{{color:#a73c2e;font-weight:700}}.not-scored{{color:#8b6930;font-weight:700}}code{{font-size:13px;background:#eee8dc;padding:2px 5px;border-radius:4px}}li{{margin:8px 0}}a{{color:#946325}}@media print{{body{{background:white}}main{{padding:0}}section{{break-inside:auto}}details{{display:block}}}}
</style></head><body><main><span class="eyebrow">PCC · FICTIONAL DATA · MODEL EVALUATION</span><h1>Gemini accuracy on the PCC workbook</h1><p>Source: PCC Analytics Department — 4-Month Dataset (June–Oct 2026). All data was declared fake by the user.</p>
<div class="intro"><h2>How to read the results</h2><p>Reference answers were calculated independently with Python from the workbook rows. Gemini received raw rows and questions, without the executive summary or reference answers. Each normal benchmark run uses six fresh API requests with four checks per request.</p><p class="notice">This is a standalone benchmark. The workbook has not been connected to the live website. Tests use a benchmark JSON schema rather than the website’s chat response schema. Small connectivity probes do not count as accuracy evidence.</p><p>Integer and label checks require exact matches. Rounded money, percentage, and ROAS results allow a tolerance of 0.005. Unanswerable questions require null answers; explanations are retained for review. Scores describe only this small test set and do not establish overall reliability. Four checks in a request are correlated, and no repeated-run confidence interval was measured.</p><p>The app requests <code>gemini-3.5-flash</code>; Google’s <a href="https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash">model documentation</a> says it routes to <code>gemini-3.6-flash</code>. Actual response model versions are shown per run. The fallback is evaluated separately.</p></div>
<section><h2>Observed results</h2><ul>{''.join(overview)}</ul><p>The fallback explanations were reviewed: it correctly identified absent visitor-country data, absent 2025 data, missing village dates, and unavailable unique-person counts. It incorrectly returned a partial October number when asked for actual full-month October attendance.</p><p>This benchmark measures structured raw-data answers. It does not test chart rendering, file-upload UI, or production chat behavior. The original six primary requests and the additional alias retry used an 8,192-token output cap. The direct 3.6 data-analysis probe and the fallback used the app’s 4,096-token cap. The alias requests and the direct 3.6 probe returned 503. See the separate diagnostic JSON files.</p></section>
{''.join(sections)}<section><h2>Workbook quality and interpretation</h2><ul>{quality}</ul><h3>Independent monthly reconciliation</h3><p>Raw daily attendance and on-site revenue, and weekly digital revenue grouped by Week Starting month, agree with the cached executive summary within one cent. Full monthly values are not implied for the partial months.</p><table><thead><tr><th>Month</th><th>Gate attendance</th><th>On-site revenue</th><th>Cached summary reconciliation</th></tr></thead><tbody>{reconciliation}</tbody></table></section>
<section><h2>Using this dataset in an analyst website</h2><p>For dependable financial totals, calculate filters, sums, weighted ratios, and date coverage in code. Give Gemini those verified results with their source and limits, then use it to explain the analysis. Keep missing visitor-country and historical comparisons explicitly unavailable. That workflow needs a separate end-to-end evaluation; this raw-row benchmark does not measure it.</p><p>All inputs, reference calculations, requests’ prompt hashes, model outputs, model versions, and request failures are saved beside this report. No API credentials are included in the artifacts.</p></section></main></body></html>'''
(root / 'accuracy-report.html').write_text(page)
with (root / 'accuracy-results.csv').open('w', newline='') as file:
    writer=csv.writer(file)
    writer.writerow(['Run','Requested model','Response model','Check','Question','Expected value','Expected label','Actual value','Actual label','Result','Explanation'])
    writer.writerows(csv_rows)
print(root / 'accuracy-report.html')
