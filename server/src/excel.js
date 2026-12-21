import ExcelJS from 'exceljs';
import { safeTz } from './utils.js';

const STATUS_META = {
  created: { label: 'Created', fg: '4B5563', bg: 'F3F4F6' },
  visited: { label: 'Visited', fg: '6D28D9', bg: 'F3E8FF' },
  contacted: { label: 'Contacted', fg: '1D4ED8', bg: 'DBEAFE' },
  interested: { label: 'Interested', fg: '15803D', bg: 'DCFCE7' },
  not_interested: { label: 'Not interested', fg: 'C2410C', bg: 'FFEDD5' },
  closed: { label: 'Closed', fg: '0F766E', bg: 'CCFBF1' },
};

const BORDER = {
  top: { style: 'thin', color: { argb: 'FFD0DDD5' } },
  left: { style: 'thin', color: { argb: 'FFD0DDD5' } },
  bottom: { style: 'thin', color: { argb: 'FFD0DDD5' } },
  right: { style: 'thin', color: { argb: 'FFD0DDD5' } },
};

const HEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF08745F' } };
const ZEBRA_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF6FAF7' } };
const WHITE_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };

const fmtInTz = (iso, tz) => {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: tz,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

export const safeFilenamePart = (v = '') =>
  String(v).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'leads';

export async function buildLeadsWorkbook(leads, { tz: rawTz, title = 'Sales Leads Report', subtitle = '', includeSalesman = false } = {}) {
  const tz = safeTz(rawTz);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'LeadDesk';
  wb.created = new Date();

  const ws = wb.addWorksheet('Leads', {
    views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  const cols = [
    { key: 'sl', name: 'Sl No', min: 7, max: 9, align: 'center' },
    { key: 'company', name: 'Company Name', min: 18, max: 30 },
    { key: 'name', name: 'Name', min: 16, max: 26 },
    { key: 'designation', name: 'Designation', min: 14, max: 24 },
    { key: 'phone', name: 'Phone', min: 15, max: 18 },
    { key: 'status', name: 'Status', min: 14, max: 17, align: 'center' },
    { key: 'scheduled', name: 'Scheduled Date & Time', min: 22, max: 26 },
    { key: 'created', name: 'Created Date & Time', min: 22, max: 26 },
    { key: 'requirement', name: 'Requirement', min: 22, max: 36, wrap: true },
    { key: 'address', name: 'Address', min: 20, max: 34, wrap: true },
    { key: 'remarks', name: 'Latest Remarks', min: 24, max: 42, wrap: true },
    { key: 'followups', name: 'Follow-ups', min: 11, max: 13, align: 'center' },
  ];
  if (includeSalesman) {
    cols.splice(5, 0, { key: 'salesman', name: 'Salesman', min: 15, max: 24 });
  }

  const lastColLetter = ws.getColumn(cols.length).letter;
  const nowStr = fmtInTz(new Date().toISOString(), tz);

  // Title banner (rows 1-2)
  ws.mergeCells(`A1:${lastColLetter}1`);
  const titleCell = ws.getCell('A1');
  titleCell.value = title;
  titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF07201A' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
  ws.getRow(1).height = 26;

  ws.mergeCells(`A2:${lastColLetter}2`);
  const subCell = ws.getCell('A2');
  subCell.value = `${subtitle ? `${subtitle}  |  ` : ''}Total Leads: ${leads.length}  |  Exported: ${nowStr} (${tz})`;
  subCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF52635D' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left' };
  ws.getRow(2).height = 18;
  ws.getRow(3).height = 8;

  const dataRows = leads.map((l, idx) => {
    const st = STATUS_META[l.status] || { label: l.status || 'Created', fg: '374151', bg: 'F3F4F6' };
    const rowObj = {
      sl: idx + 1,
      company: l.company_name || l.email_or_company || '—',
      name: l.customer_name || '—',
      designation: l.designation || '—',
      phone: l.phone || '—',
      salesman: l.salesman?.name || '—',
      status: st.label,
      scheduled: fmtInTz(l.scheduled_at, tz),
      created: fmtInTz(l.created_at, tz),
      requirement: l.requirement || '—',
      address: l.address || '—',
      remarks: l.latest_followup?.note || l.remarks || '—',
      followups: l.followup_count ?? 0,
      _statusMeta: st,
    };
    return rowObj;
  });

  if (dataRows.length > 0) {
    ws.addTable({
      name: 'LeadsExportTable',
      ref: 'A4',
      headerRow: true,
      totalsRow: false,
      style: {
        theme: 'TableStyleMedium2',
        showRowStripes: true,
      },
      columns: cols.map((c) => ({ name: c.name, filterButton: true })),
      rows: dataRows.map((r) => cols.map((c) => r[c.key])),
    });
  } else {
    const headerRow = ws.getRow(4);
    cols.forEach((c, i) => {
      headerRow.getCell(i + 1).value = c.name;
    });
    ws.mergeCells(`A5:${lastColLetter}5`);
    const emptyCell = ws.getCell('A5');
    emptyCell.value = 'No leads found for the selected date / filters.';
    emptyCell.font = { name: 'Calibri', size: 11, italic: true, color: { argb: 'FF62726C' } };
    emptyCell.alignment = { vertical: 'middle', horizontal: 'center' };
    emptyCell.border = BORDER;
    ws.getRow(5).height = 28;
  }

  // Style header row (Row 4)
  const headerRow = ws.getRow(4);
  headerRow.height = 28;
  cols.forEach((c, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.fill = HEADER_FILL;
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { vertical: 'middle', horizontal: c.align || 'left', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF055344' } },
      left: { style: 'thin', color: { argb: 'FF0B836B' } },
      bottom: { style: 'medium', color: { argb: 'FF055344' } },
      right: { style: 'thin', color: { argb: 'FF0B836B' } },
    };
  });

  // Track max text lengths for column widths
  const maxLens = cols.map((c) => c.name.length + 3);
  const statusColIndex = cols.findIndex((c) => c.key === 'status') + 1;

  dataRows.forEach((rowObj, rIdx) => {
    const excelRow = ws.getRow(5 + rIdx);
    const baseFill = rIdx % 2 === 1 ? ZEBRA_FILL : WHITE_FILL;
    let maxLines = 1;

    cols.forEach((c, cIdx) => {
      const val = rowObj[c.key];
      const text = String(val ?? '');
      const cell = excelRow.getCell(cIdx + 1);
      cell.fill = baseFill;
      cell.border = BORDER;
      cell.font = { name: 'Calibri', size: 10.5, color: { argb: 'FF112F29' } };
      cell.alignment = {
        vertical: 'middle',
        horizontal: c.align || 'left',
        wrapText: Boolean(c.wrap),
      };

      if (cIdx + 1 === statusColIndex) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${rowObj._statusMeta.bg}` } };
        cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: `FF${rowObj._statusMeta.fg}` } };
      }

      const longestLine = text.split('\n').reduce((m, line) => Math.max(m, line.length), 0);
      if (longestLine + 2 > maxLens[cIdx]) maxLens[cIdx] = longestLine + 2;

      if (c.wrap) {
        const estLines = Math.max(1, Math.ceil(text.length / Math.max(c.max - 4, 18)));
        if (estLines > maxLines) maxLines = estLines;
      }
    });

    excelRow.height = Math.max(22, Math.min(84, maxLines * 15 + 7));
  });

  // Apply clean clamped column widths
  cols.forEach((c, idx) => {
    ws.getColumn(idx + 1).width = Math.max(c.min, Math.min(c.max, maxLens[idx]));
  });

  return wb.xlsx.writeBuffer();
}

export async function sendLeadsExcel(res, leads, opts = {}) {
  const buffer = await buildLeadsWorkbook(leads, opts);
  const filename = opts.filename || 'leads_export.xlsx';
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(Buffer.from(buffer));
}
