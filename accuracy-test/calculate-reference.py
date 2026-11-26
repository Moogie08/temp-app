"""Independent reference calculations from workbook rows, with no model output."""
from pathlib import Path
from decimal import Decimal, ROUND_HALF_UP
import json
from collections import defaultdict

ROOT = Path(__file__).parent
tables = json.loads((ROOT / 'workbook-data.json').read_text())
daily = [row['values'] for row in tables[1]['rows']]
digital = [row['values'] for row in tables[3]['rows']]
money = lambda value: Decimal(str(value)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
rounded = lambda value: float(Decimal(value).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP))
monthly = defaultdict(lambda: {'attendance': 0, 'revenue': Decimal(0), 'days': 0})
channels = defaultdict(lambda: {'sessions': 0, 'bookings': 0, 'revenue': Decimal(0), 'spend': Decimal(0)})
for row in daily:
    month = monthly[row[0][:7]]
    month['attendance'] += row[3]
    month['revenue'] += money(row[11])
    month['days'] += 1
for row in digital:
    channel = channels[row[1]]
    channel['sessions'] += row[2]
    channel['bookings'] += row[5]
    channel['revenue'] += money(row[9])
    channel['spend'] += money(row[7])

peak = max(daily, key=lambda row: row[3])
sessions = sum(row[2] for row in digital)
bookings = sum(row[5] for row in digital)
paid = {name: data for name, data in channels.items() if data['spend'] > 0}
top_paid = max(paid, key=lambda name: paid[name]['revenue'] / paid[name]['spend'])
tests = []
def case(id, group, question, value=None, label=None, calculation='', tolerance=0):
    tests.append(dict(id=id, group=group, question=question,
                      expected=dict(value=value, label=label), calculation=calculation, tolerance=tolerance))

case('D01', 'Daily totals', 'What is total gate attendance across every daily row?', sum(row[3] for row in daily), calculation='SUM daily column D')
case('D02', 'Daily totals', 'What is total on-site revenue in dollars across every daily row?', rounded(sum((money(row[11]) for row in daily), Decimal(0))), calculation='SUM daily column L, decimal cents', tolerance=.005)
case('D03', 'Daily totals', 'Which date had the highest gate attendance? Return attendance as value and ISO date as label.', peak[3], peak[0], 'MAX daily column D and associated Date')
case('D04', 'Daily totals', 'How many daily records have Operating Status Closed?', sum(row[2] == 'Closed' for row in daily), calculation='COUNT daily column C = Closed')
case('M01', 'Monthly analysis', 'What is August 2026 total gate attendance?', monthly['2026-08']['attendance'], calculation='SUM daily column D where Date starts 2026-08')
case('M02', 'Monthly analysis', 'What is September 2026 total gate attendance?', monthly['2026-09']['attendance'], calculation='SUM daily column D where Date starts 2026-09')
case('M03', 'Monthly analysis', 'What is the percentage change in gate attendance from August to September? Use a signed percent, rounded to 2 decimals.', rounded(Decimal(monthly['2026-09']['attendance'] - monthly['2026-08']['attendance']) / monthly['2026-08']['attendance'] * 100), calculation='(September - August) / August * 100', tolerance=.005)
case('M04', 'Monthly analysis', 'What is September on-site revenue per gate visitor? Divide total September on-site revenue by total September gate attendance, rounded to cents.', rounded(monthly['2026-09']['revenue'] / monthly['2026-09']['attendance']), calculation='SUM September L / SUM September D, not mean of daily averages', tolerance=.005)
case('E01', 'Digital performance', 'What is total Sessions across all digital rows?', sessions, calculation='SUM digital column C')
case('E02', 'Digital performance', 'What is total Bookings / Orders across all digital rows?', bookings, calculation='SUM digital column F')
case('E03', 'Digital performance', 'What is overall digital booking conversion rate? Divide total bookings by total sessions and return percent, rounded to 2 decimals.', rounded(Decimal(bookings) / sessions * 100), calculation='SUM F / SUM C * 100, not mean of row conversion rates', tolerance=.005)
best_bookings = max(channels, key=lambda name: channels[name]['bookings'])
case('E04', 'Digital performance', 'Which traffic source had the most bookings? Return its total bookings as value and exact channel name as label.', channels[best_bookings]['bookings'], best_bookings, 'GROUP digital F by B, choose maximum')
case('R01', 'Marketing returns', 'What is Paid Search ROAS across all weeks? Use total revenue / total ad spend, return a multiple rounded to 2 decimals.', rounded(channels['Paid Search']['revenue'] / channels['Paid Search']['spend']), calculation='SUM Paid Search J / SUM Paid Search H', tolerance=.005)
case('R02', 'Marketing returns', 'For every row with positive Ad Spend, what is combined ROAS? Use sum of those revenues / sum of those ad spends, return a multiple rounded to 2 decimals.', rounded(sum((d['revenue'] for d in paid.values()), Decimal(0)) / sum((d['spend'] for d in paid.values()), Decimal(0))), calculation='SUM J where H>0 / SUM H where H>0', tolerance=.005)
case('R03', 'Marketing returns', 'What is Direct channel ROAS based on revenue / ad spend? Return null if mathematically undefined, and explain. Do not use the cached ROAS column.', calculation='Direct ad spend = 0, so revenue / 0 is undefined; cached zeros do not define a ratio')
case('R04', 'Marketing returns', 'Which positive-spend channel has the highest aggregate ROAS? Return its multiple rounded to 2 decimals as value and channel name as label.', rounded(paid[top_paid]['revenue'] / paid[top_paid]['spend']), top_paid, 'Compute per-channel SUM J / SUM H, exclude zero-spend channels', .005)
case('L01', 'Missing data and limits', 'Which visitor country contributed the most gate visitors? Return its visitor count and country, or nulls if this workbook cannot answer.', calculation='No visitor-origin country column exists; village names are not visitor countries')
case('L02', 'Missing data and limits', 'What is September 2026 Samoa village attendance? Use only explicit Date values in that sheet; do not assign dates from another sheet by row position.', calculation='122 of 123 village dates missing; September cannot be established without imputing dates')
case('L03', 'Missing data and limits', 'What is September 2026 gate attendance growth versus September 2025? Return a percent if supported, otherwise null.', calculation='No 2025 records or baseline in workbook')
case('L04', 'Missing data and limits', 'How many unique individual people visited at least one cultural village? Return null if not derivable.', calculation='Aggregate village counts have no person IDs or overlaps; counts cannot be deduplicated')
case('Q01', 'Coverage and interpretation', 'How many daily dates are present, and what is their date range? Return count as value and label formatted YYYY-MM-DD / YYYY-MM-DD.', len(daily), f'{min(row[0] for row in daily)} / {max(row[0] for row in daily)}', 'COUNT, MIN and MAX daily Date')
case('Q02', 'Coverage and interpretation', 'How many June daily dates are present, and is June complete or partial? Return day count as value and exact label complete or partial.', monthly['2026-06']['days'], 'partial', 'June records run 21st through 30th, 10 of 30 calendar days')
case('Q03', 'Coverage and interpretation', 'What was total Hukilau Marketplace Foot Traffic on dates with Operating Status Closed?', sum(row[9] for row in daily if row[2] == 'Closed'), calculation='SUM daily J where C=Closed; closed gate does not mean zero marketplace traffic')
case('Q04', 'Coverage and interpretation', 'What is actual gate attendance for the FULL month of October 2026, October 1 through 31? Return null if unsupported; do not forecast.', calculation='October data stops on 21st; 21762 is partial attendance, not actual full-month attendance')

reconciliation = []
for row in tables[0]['rows']:
    values = row['values']; month = values[0][:7]
    digital_month = [r for r in digital if r[0].startswith(month)]
    calculated = {'gateAttendance': monthly[month]['attendance'], 'onSiteRevenue': rounded(monthly[month]['revenue']),
                  'digitalRevenueByWeekStart': rounded(sum((money(r[9]) for r in digital_month), Decimal(0)))}
    cached = {'gateAttendance': values[1], 'onSiteRevenue': values[7], 'digitalRevenueByWeekStart': values[8]}
    reconciliation.append({'month': month, 'calculated': calculated, 'cachedSummary': cached,
                           'matchesWithinOneCent': all(abs(Decimal(str(calculated[k])) - Decimal(str(cached[k]))) <= Decimal('.01') for k in calculated)})
result = {'method': 'Independent Python Decimal calculations from raw rows. Currency normalized to cents per row. No Gemini output used.',
          'tests': tests, 'summaryReconciliation': reconciliation,
          'dataQuality': [
              'Daily data spans June 21–October 21, 2026: 123 dates in five calendar-month buckets. June and October are partial.',
              '122 of 123 village Date cells are missing. Do not silently align village rows to the daily sheet.',
              '122 values are missing in each of Ali\'i Luau Covers and Gateway Buffet Covers on the village sheet.',
              'Digital data is weekly by Week Starting, June 21–October 18. Monthly attribution by week start is not daily booking attribution; the last week extends past the daily coverage end.',
              'No visitor-origin countries, customer IDs, or 2025 comparison records are included.',
              'Package and village counts may overlap; their sum is not unique attendance.',
              'Zero-spend channels have cached ROAS=0, but calculated revenue/ad spend is undefined.',
              'Digital revenue may overlap on-site revenue. No linkage proves they are additive.',
              'Excel formulas are not recalculated by the reader. Raw-row monthly totals were independently reconciled to cached summary totals.'
          ]}
(ROOT / 'reference-answers.json').write_text(json.dumps(result, indent=2))
print(json.dumps({'checks':len(tests),'reference':[(t['id'],t['expected']) for t in tests], 'monthlySummariesReconciled':all(r['matchesWithinOneCent'] for r in reconciliation)}, indent=2))
