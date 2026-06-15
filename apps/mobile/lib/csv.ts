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
  const key = raw.trim().toLowerCase().replace(/\s+/g, '_');
  return HEADER_ALIASES[key] ?? key;
}

function splitLine(line: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      out.push(current);
      current = '';
    } else {
      current += char;
    }
  }

  out.push(current);
  return out.map((value) => value.trim());
}

export function parseInvitesCsv(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return { headers: [], rows: [] };

  const headers = splitLine(lines[0]!).map(normalizeKey);
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = splitLine(lines[i]!);
    const row: Record<string, string> = {};
    headers.forEach((header, index) => {
      const value = cells[index] ?? '';
      if (value) row[header] = value;
    });
    if (Object.keys(row).length > 0) rows.push(row);
  }

  return { headers, rows };
}
