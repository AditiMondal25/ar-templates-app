import * as XLSX from 'xlsx';

const DB_NAME = 'ar-excel-local';
const DB_VERSION = 1;
const STORE_SHEETS = 'sheets';
const STORE_ROWS = 'rows';

const LS_LAST_SHEET_TYPE = 'ar_last_sheet_type_v1';
const LS_COLUMN_MAPPINGS = 'ar_sheet_mappings_v1';

export const EXCEL_FIELDS = [
  { key: 'accountNumber', label: 'Account # *', required: true },
  { key: 'customerName', label: 'Customer Name', required: false },
  { key: 'balance', label: 'Balance / Amount Due', required: false },
  { key: 'aging30', label: '30 Days Aging', required: false },
  { key: 'aging60', label: '60 Days Aging', required: false },
  { key: 'aging90', label: '90 Days Aging', required: false },
  { key: 'address', label: 'Service Address', required: false },
  { key: 'invoiceNumber', label: 'Invoice #', required: false }
];

const HEADER_PATTERNS = {
  accountNumber: [/^(account|acct|cust|customer)\s*(#|no\.?|num|number|id)?$/i, /^acct\s*#?$/i, /^account\s*no/i],
  customerName: [/^(customer|client|account|company)\s*name$/i, /^name$/i, /^customer$/i],
  balance: [/^(total\s*)?(balance|amount\s*due|amt\s*due|open\s*balance|total\s*due|current\s*balance)$/i, /^amount$/i],
  aging30: [/^(30|1-30|30\s*days?|aging\s*30|past\s*due\s*30)$/i, /\b30\b.*(day|aging)/i],
  aging60: [/^(60|31-60|60\s*days?|aging\s*60|past\s*due\s*60)$/i, /\b60\b.*(day|aging)/i],
  aging90: [/^(90|61-90|90\+?|90\s*days?|aging\s*90|past\s*due\s*90)$/i, /\b90\b.*(day|aging)/i],
  address: [/^(service\s*)?address$/i, /^street(\s*address)?$/i, /^location$/i],
  invoiceNumber: [/^(invoice|inv)\s*(#|no\.?|num|number)?$/i]
};

export function getDefaultMonthLabel() {
  return new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function getRememberedSheetType() {
  return localStorage.getItem(LS_LAST_SHEET_TYPE) || 'Aging report';
}

export function saveRememberedSheetType(sheetType) {
  if (sheetType) localStorage.setItem(LS_LAST_SHEET_TYPE, sheetType);
}

function getSavedMappings() {
  try {
    return JSON.parse(localStorage.getItem(LS_COLUMN_MAPPINGS) || '{}');
  } catch {
    return {};
  }
}

export function saveMappingForType(sheetType, mapping) {
  const all = getSavedMappings();
  all[sheetType.trim().toLowerCase()] = mapping;
  localStorage.setItem(LS_COLUMN_MAPPINGS, JSON.stringify(all));
}

export function getMappingForType(sheetType) {
  const all = getSavedMappings();
  return all[sheetType.trim().toLowerCase()] || null;
}

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SHEETS)) {
        db.createObjectStore(STORE_SHEETS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_ROWS)) {
        const rows = db.createObjectStore(STORE_ROWS, { keyPath: 'id', autoIncrement: true });
        rows.createIndex('by_sheet', 'sheetId', { unique: false });
        rows.createIndex('by_account', 'accountKey', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function normalizeAccountKey(val) {
  return String(val ?? '').trim().toUpperCase();
}

export function formatMoneyValue(val) {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  const str = String(val).trim();
  const stripped = str.replace(/^\$/, '').replace(/,/g, '');
  const num = Number(stripped);
  if (stripped !== '' && Number.isFinite(num)) {
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  return str.replace(/^\$/, '');
}

export async function parseSpreadsheetFile(file) {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('The selected file has no readable worksheets.');
  }
  const ws = wb.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json(ws, { defval: '' });
  if (!rawRows.length) {
    throw new Error('The selected worksheet is empty.');
  }
  const headers = Object.keys(rawRows[0]);
  return { headers, rawRows };
}

export function autoDetectColumns(headers, sheetType) {
  const saved = getMappingForType(sheetType);
  if (saved && saved.accountNumber && headers.includes(saved.accountNumber)) {
    return { mapping: saved, needsConfirmation: false };
  }

  const mapping = {};
  const usedHeaders = new Set();

  for (const field of EXCEL_FIELDS) {
    const patterns = HEADER_PATTERNS[field.key] || [];
    for (const header of headers) {
      if (usedHeaders.has(header)) continue;
      const cleanHeader = header.trim();
      if (patterns.some((rx) => rx.test(cleanHeader))) {
        mapping[field.key] = header;
        usedHeaders.add(header);
        break;
      }
    }
  }

  const needsConfirmation = !mapping.accountNumber || (!mapping.balance && !mapping.customerName);
  return { mapping, needsConfirmation };
}

export async function storeParsedSheet({ fileName, sheetType, month, rawRows, mapping }) {
  const db = await openDb();
  const sheetId = `sheet_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const loadedAt = new Date().toISOString();

  const mappedRows = [];
  for (const raw of rawRows) {
    const acctRaw = mapping.accountNumber ? raw[mapping.accountNumber] : '';
    const accountKey = normalizeAccountKey(acctRaw);
    if (!accountKey) continue;
    mappedRows.push({
      sheetId,
      accountKey,
      accountNumber: String(acctRaw).trim(),
      customerName: mapping.customerName ? String(raw[mapping.customerName] ?? '').trim() : '',
      balance: mapping.balance ? formatMoneyValue(raw[mapping.balance]) : '',
      aging30: mapping.aging30 ? formatMoneyValue(raw[mapping.aging30]) : '',
      aging60: mapping.aging60 ? formatMoneyValue(raw[mapping.aging60]) : '',
      aging90: mapping.aging90 ? formatMoneyValue(raw[mapping.aging90]) : '',
      address: mapping.address ? String(raw[mapping.address] ?? '').trim() : '',
      invoiceNumber: mapping.invoiceNumber ? String(raw[mapping.invoiceNumber] ?? '').trim() : ''
    });
  }

  const sheetMeta = {
    id: sheetId,
    fileName,
    sheetType: sheetType.trim() || 'Aging report',
    month: month.trim() || getDefaultMonthLabel(),
    rowCount: mappedRows.length,
    loadedAt
  };

  await new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_SHEETS, STORE_ROWS], 'readwrite');
    tx.objectStore(STORE_SHEETS).put(sheetMeta);
    const rowStore = tx.objectStore(STORE_ROWS);
    for (const row of mappedRows) {
      rowStore.add(row);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return sheetMeta;
}

export async function listLoadedSheets() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SHEETS, 'readonly');
    const req = tx.objectStore(STORE_SHEETS).getAll();
    req.onsuccess = () => {
      const items = req.result || [];
      items.sort((a, b) => (b.loadedAt || '').localeCompare(a.loadedAt || ''));
      resolve(items);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function removeLoadedSheet(sheetId) {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_SHEETS, STORE_ROWS], 'readwrite');
    tx.objectStore(STORE_SHEETS).delete(sheetId);
    const rowStore = tx.objectStore(STORE_ROWS);
    const index = rowStore.index('by_sheet');
    const cursorReq = index.openCursor(IDBKeyRange.only(sheetId));
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        cursor.delete();
        cursor.continue();
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllLoadedSheets() {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_SHEETS, STORE_ROWS], 'readwrite');
    tx.objectStore(STORE_SHEETS).clear();
    tx.objectStore(STORE_ROWS).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function lookupAccountInLocalSheets(accountInput) {
  const key = normalizeAccountKey(accountInput);
  if (!key) return null;
  const db = await openDb();
  const sheets = await listLoadedSheets();
  const sheetMap = new Map(sheets.map((s) => [s.id, s]));

  const matches = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ROWS, 'readonly');
    const idx = tx.objectStore(STORE_ROWS).index('by_account');
    const req = idx.getAll(IDBKeyRange.only(key));
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });

  if (!matches.length) return null;

  // Prefer the most recently loaded sheet
  matches.sort((a, b) => {
    const sa = sheetMap.get(a.sheetId)?.loadedAt || '';
    const sb = sheetMap.get(b.sheetId)?.loadedAt || '';
    return sb.localeCompare(sa);
  });

  const best = matches[0];
  const sheet = sheetMap.get(best.sheetId);
  return {
    row: best,
    sheetType: sheet?.sheetType || 'Sheet',
    month: sheet?.month || ''
  };
}
