import { google } from 'googleapis';

export interface DailyAttendanceRecord {
  date: string;
  status: string;
}

export interface StudentAttendance {
  contractNumber: string;
  fullName: string;
  overallAttendance: string;
  monthlyAttendance: string;
  onlineCount: string;
  presentCount: string;
  lateCount: string;
  excusedCount: string;
  absentCount: string;
  currentMonthName: string;
  shiftName?: string;
  dailyLogs: DailyAttendanceRecord[];
}

const CACHE_TTL = 15 * 60 * 1000; // 15 minutes in milliseconds

interface SheetCache {
  rows: (string | number)[][];
  time: number;
}

const memoryCache: Record<string, SheetCache> = {};

async function fetchSheetRows(sheetName: string, bypassCache = false): Promise<(string | number)[][] | null> {
  const now = Date.now();
  const cached = memoryCache[sheetName];

  if (!bypassCache && cached && (now - cached.time < CACHE_TTL)) {
    return cached.rows;
  }

  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  const clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
  const rawPrivateKey = process.env.GOOGLE_PRIVATE_KEY;

  let privateKey = rawPrivateKey;
  if (privateKey) {
    privateKey = privateKey.trim();
    if ((privateKey.startsWith('"') && privateKey.endsWith('"')) || (privateKey.startsWith("'") && privateKey.endsWith("'"))) {
      privateKey = privateKey.substring(1, privateKey.length - 1);
    }
    privateKey = privateKey.replace(/\\n/g, '\n');
  }

  // 1. Google Sheets API
  if (spreadsheetId && clientEmail && privateKey) {
    try {
      const auth = new google.auth.JWT({
        email: clientEmail,
        key: privateKey,
        scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
      });

      const sheets = google.sheets({ version: 'v4', auth });
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range: `${sheetName}!1:1000`,
      });

      const rows = response.data.values as (string | number)[][];
      if (rows && rows.length >= 1) {
        memoryCache[sheetName] = { rows, time: Date.now() };
        return rows;
      }
    } catch (err) {
      console.error(`Google Sheets API error for ${sheetName}, trying CSV:`, err);
    }
  }

  // 2. Fallback CSV
  if (spreadsheetId) {
    try {
      const csvUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`;
      const res = await fetch(csvUrl, { cache: 'no-store' });

      if (res.ok) {
        const text = await res.text();
        if (!text.includes('<!DOCTYPE html>') && !text.includes('<html')) {
          const rows = parseCSV(text);
          if (rows.length >= 1) {
            memoryCache[sheetName] = { rows, time: Date.now() };
            return rows;
          }
        }
      }
    } catch (err) {
      console.error(`CSV fetch error for ${sheetName}:`, err);
    }
  }

  return memoryCache[sheetName]?.rows || null;
}

export async function getStudentAttendance(contractInput: string, all = false): Promise<StudentAttendance | null> {
  let cleanInput = contractInput.trim().toUpperCase();
  if (!cleanInput.startsWith('PS290MQ')) {
    cleanInput = `PS290MQ${cleanInput}`;
  }

  // 1. Fetch Dashboard data for overall and monthly percentages
  const dashboardRows = await fetchSheetRows('Dashboard', all);
  if (!dashboardRows || dashboardRows.length < 2) return null;

  const headerRow = dashboardRows[0] || [];
  const monthIndices = findMonthColumnIndices(headerRow);

  let dashboardData: StudentAttendance | null = null;
  for (let i = 1; i < dashboardRows.length; i++) {
    const row = dashboardRows[i];
    const rowContract = (row[1] || '').toString().trim().toUpperCase();
    if (rowContract === cleanInput) {
      dashboardData = parseStudentRow(row, monthIndices);
      break;
    }
  }

  if (!dashboardData) return null;

  // 2. Search Morning, Afternoon, Evening sheets for detailed daily lesson logs
  const shiftNames = ['Morning', 'Afternoon', 'Evening'];
  let dailyLogs: DailyAttendanceRecord[] = [];
  let detectedShift = '';

  for (const shift of shiftNames) {
    const shiftRows = await fetchSheetRows(shift, all);
    if (!shiftRows || shiftRows.length < 2) continue;

    const shiftHeader = shiftRows[0] || [];

    for (let i = 1; i < shiftRows.length; i++) {
      const row = shiftRows[i];
      // Contract is in Column A (index 0) in Shift sheets
      const rowContract = (row[0] || '').toString().trim().toUpperCase();

      if (rowContract === cleanInput) {
        detectedShift = shift;
        dailyLogs = extractDailyLogs(shiftHeader, row, all);
        break;
      }
    }

    if (detectedShift) break;
  }

  return {
    ...dashboardData,
    shiftName: detectedShift || 'Müəyyən edilməyib',
    dailyLogs,
  };
}

// Extract daily lesson attendance status from date headers (e.g. 1-Jul-2026)
// Filters to return ONLY current month and previous month records, unless all is true
function extractDailyLogs(headerRow: (string | number)[], studentRow: (string | number)[], all = false): DailyAttendanceRecord[] {
  const logs: DailyAttendanceRecord[] = [];

  const now = new Date();
  const currentMonth = now.getMonth(); // 0-indexed (e.g. 6 = July)
  const currentYear = now.getFullYear();

  // Calculate previous month and its year
  const prevDate = new Date(currentYear, currentMonth - 1, 1);
  const prevMonth = prevDate.getMonth();
  const prevMonthYear = prevDate.getFullYear();

  const monthNamesShort = [
    'jan', 'feb', 'mar', 'apr', 'may', 'jun',
    'jul', 'aug', 'sep', 'oct', 'nov', 'dec'
  ];

  const currentMonthStr = monthNamesShort[currentMonth];
  const prevMonthStr = monthNamesShort[prevMonth];

  for (let c = 4; c < headerRow.length; c++) {
    const dateHeader = (headerRow[c] || '').toString().trim();
    if (!dateHeader) continue;

    const statusVal = (studentRow[c] || '').toString().trim();
    if (!statusVal) continue;

    if (all) {
      logs.push({
        date: dateHeader,
        status: statusVal,
      });
    } else {
      const lowerHeader = dateHeader.toLowerCase();

      // Check if the date string belongs to current month or previous month
      const isCurrentMonth = lowerHeader.includes(currentMonthStr) && (lowerHeader.includes(currentYear.toString()) || !lowerHeader.includes('202'));
      const isPrevMonth = lowerHeader.includes(prevMonthStr) && (lowerHeader.includes(prevMonthYear.toString()) || !lowerHeader.includes('202'));

      if (isCurrentMonth || isPrevMonth) {
        logs.push({
          date: dateHeader,
          status: statusVal,
        });
      }
    }
  }

  return logs;
}


interface MonthColumnIndices {
  monthName: string;
  monthlyPercentIdx: number;
  onlineIdx: number;
  presentIdx: number;
  lateIdx: number;
  excusedIdx: number;
  absentIdx: number;
}

function findMonthColumnIndices(headerRow: (string | number)[]): MonthColumnIndices {
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const now = new Date();
  const currentMonthName = monthNames[now.getMonth()];
  const currentYear = now.getFullYear();

  let targetIdx = -1;
  let matchedMonthName = `${currentMonthName} ${currentYear}`;

  for (let c = 0; c < headerRow.length; c++) {
    const cellVal = (headerRow[c] || '').toString().trim().toLowerCase();
    if (cellVal.includes(currentMonthName.toLowerCase()) && cellVal.includes(currentYear.toString())) {
      targetIdx = c;
      matchedMonthName = headerRow[c].toString().trim();
      break;
    }
  }

  if (targetIdx === -1) {
    for (let c = 0; c < headerRow.length; c++) {
      const cellVal = (headerRow[c] || '').toString().trim().toLowerCase();
      if (cellVal.includes(currentMonthName.toLowerCase())) {
        targetIdx = c;
        matchedMonthName = headerRow[c].toString().trim();
        break;
      }
    }
  }

  if (targetIdx === -1) {
    for (let c = headerRow.length - 1; c >= 0; c--) {
      const cellVal = (headerRow[c] || '').toString().trim();
      for (const mName of monthNames) {
        if (cellVal.toLowerCase().includes(mName.toLowerCase())) {
          targetIdx = c;
          matchedMonthName = cellVal;
          break;
        }
      }
      if (targetIdx !== -1) break;
    }
  }

  if (targetIdx === -1) {
    targetIdx = 76;
    matchedMonthName = 'Cari Ay';
  }

  return {
    monthName: matchedMonthName,
    monthlyPercentIdx: targetIdx,
    onlineIdx: targetIdx + 1,
    presentIdx: targetIdx + 2,
    lateIdx: targetIdx + 3,
    excusedIdx: targetIdx + 4,
    absentIdx: targetIdx + 5,
  };
}

function parseStudentRow(row: (string | number)[], monthIdx: MonthColumnIndices): StudentAttendance {
  const getVal = (idx: number, fallback = '0') => {
    const val = row[idx];
    if (val === undefined || val === null || val === '') return fallback;
    return val.toString().trim();
  };

  return {
    contractNumber: getVal(1, 'N/A'),
    fullName: getVal(2, 'Naməlum Tələbə'),
    overallAttendance: getVal(4, '0%'),
    monthlyAttendance: getVal(monthIdx.monthlyPercentIdx, '0%'),
    onlineCount: getVal(monthIdx.onlineIdx, '0'),
    presentCount: getVal(monthIdx.presentIdx, '0'),
    lateCount: getVal(monthIdx.lateIdx, '0'),
    excusedCount: getVal(monthIdx.excusedIdx, '0'),
    absentCount: getVal(monthIdx.absentIdx, '0'),
    currentMonthName: monthIdx.monthName,
    dailyLogs: [],
  };
}

function parseCSV(text: string): string[][] {
  const lines = text.split('\n');
  return lines.map((line) => {
    const regex = /(?:^|,)("(?:[^"]|"")*"|[^,]*)/g;
    const row: string[] = [];
    let match;
    while ((match = regex.exec(line)) !== null) {
      if (match.index === regex.lastIndex) regex.lastIndex++;
      let val = match[1] || '';
      if (val.startsWith('"') && val.endsWith('"')) {
        val = val.substring(1, val.length - 1).replace(/""/g, '"');
      }
      row.push(val);
    }
    return row;
  });
}
