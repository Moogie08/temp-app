const { createRequire } = require('node:module');
const { resolve, join } = require('node:path');
const { writeFileSync } = require('node:fs');
const project = resolve(process.argv[3] || join(__dirname, '..'));
const ExcelJS = createRequire(join(project, 'package.json'))('exceljs');
function scalar(value) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (value && typeof value === 'object') {
    if ('result' in value) return scalar(value.result);
    if (value.richText) return value.richText.map(item => item.text).join('');
    return null;
  }
  return value ?? null;
}
(async () => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(resolve(process.argv[2] || join(__dirname, 'pcc-fake-dataset.xlsx')));
  const tables = workbook.worksheets.map(sheet => {
    const headers = sheet.getRow(1).values.slice(1).map(scalar);
    const rows = [];
    sheet.eachRow((row, index) => {
      if (index === 1) return;
      const values = headers.map((_, column) => scalar(row.getCell(column + 1).value));
      if (values.some(value => value !== null && value !== '')) rows.push({ excelRow: index, values });
    });
    return { name: sheet.name, headers, rows };
  });
  writeFileSync(join(__dirname, 'workbook-data.json'), JSON.stringify(tables, null, 2));
  console.log('Extracted workbook values; formulas use their cached results, blanks remain null.');
})().catch(() => { console.error('Workbook extraction failed. Install the app dependencies and check the workbook path.'); process.exitCode = 1; });
