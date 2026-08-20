const fs = require('fs');
const path = require('path');

function ensureDir(filePath) {
  const dir = path.extname(filePath) ? path.dirname(filePath) : filePath;
  fs.mkdirSync(dir, { recursive: true });
}

function readJson(filePath, fallback = null) {
  if (!fs.existsSync(filePath)) return fallback;
  const raw = fs.readFileSync(filePath, 'utf8');
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(filePath, data) {
  ensureDir(filePath);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function appendLine(filePath, line) {
  ensureDir(filePath);
  fs.appendFileSync(filePath, `${line}\n`, 'utf8');
}

function escapeCsvField(value) {
  if (value === null || value === undefined) return '';
  const s = String(value);
  if (!/[",\n]/.test(s)) return s;
  return `"${s.replace(/"/g, '""')}"`;
}

function writeCsv(filePath, rows, headers) {
  ensureDir(filePath);
  const lines = [headers.join(',')];
  for (const row of rows) {
    const values = headers.map((header) => escapeCsvField(row[header]));
    lines.push(values.join(','));
  }
  fs.writeFileSync(filePath, lines.join('\n'), 'utf8');
}

module.exports = {
  ensureDir,
  readJson,
  writeJson,
  appendLine,
  writeCsv,
};
