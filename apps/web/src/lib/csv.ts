/**
 * Minimal CSV parser. Handles quoted fields, escaped quotes ("") and commas inside quotes.
 * Returns array of records keyed by the first row's headers (lowercased + camelCase-mapped).
 */
const HEADER_ALIASES: Record<string, string> = {
  full_name: 'fullName',
  fullname: 'fullName',
  name: 'fullName',
  email: 'email',
  e_mail: 'email',
  phone: 'phone',
  phone_number: 'phone',
  role: 'role',
  department: 'department',
  shift: 'shiftTime',
  shift_time: 'shiftTime',
  shift_start: 'shiftStartTime',
  shift_start_time: 'shiftStartTime',
  start_time: 'shiftStartTime',
  shift_end: 'shiftEndTime',
  shift_end_time: 'shiftEndTime',
  end_time: 'shiftEndTime',
  send_at: 'scheduledFor',
  scheduled_for: 'scheduledFor',
  scheduledfor: 'scheduledFor',
};

function normalizeKey(raw: string): string {
  const k = raw.trim().toLowerCase().replace(/\s+/g, '_');
  return HEADER_ALIASES[k] ?? k;
}

function splitLine(line: string): string[] {
  const out: string[] = [];
  let buf = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (inQuotes && line[i + 1] === '"') {
        buf += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (c === ',' && !inQuotes) {
      out.push(buf);
      buf = '';
    } else {
      buf += c;
    }
  }
  out.push(buf);
  return out.map((s) => s.trim());
}

export function parseInvitesCsv(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { headers: [], rows: [] };
  const headersRaw = splitLine(lines[0]!);
  const headers = headersRaw.map(normalizeKey);
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = splitLine(lines[i]!);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      const v = cells[idx] ?? '';
      if (v) row[h] = v;
    });
    if (Object.keys(row).length > 0) rows.push(row);
  }
  return { headers, rows };
}
