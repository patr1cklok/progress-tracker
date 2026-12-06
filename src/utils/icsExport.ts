import type { TrackerItem } from '../types/tracker';
import { getTodayKey } from './dateUtils';

const ICS_WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function buildDtStart(dateKey: string, timeStr: string): string {
  const dateCompact = dateKey.replace(/-/g, '');
  const [hh, mm] = (timeStr || '09:00').split(':').map((v) => Number(v) || 0);
  return `${dateCompact}T${pad2(hh)}${pad2(mm)}00`;
}

function buildDtEnd(dateKey: string, timeStr: string): string {
  const dateCompact = dateKey.replace(/-/g, '');
  const [hh, mm] = (timeStr || '09:00').split(':').map((v) => Number(v) || 0);
  const endMinutes = hh * 60 + mm + 15;
  const endH = Math.floor(endMinutes / 60) % 24;
  const endM = endMinutes % 60;
  return `${dateCompact}T${pad2(endH)}${pad2(endM)}00`;
}

export function generateIcsContent(items: TrackerItem[], todayKey: string = getTodayKey()): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PulseTrack//Progress Habit Tracker//ZH-TW',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  for (const item of items) {
    const startDate = item.deadline && item.itemType !== 'habit' ? item.deadline : todayKey;
    const reminderTime = item.reminder.enabled
      ? item.reminder.time
      : item.scheduledTime || '09:00';
    const dtStart = buildDtStart(startDate, reminderTime);
    const dtEnd = buildDtEnd(startDate, reminderTime);

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:pulsetrack-${item.id}@local`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART:${dtStart}`);
    lines.push(`DTEND:${dtEnd}`);
    lines.push(`SUMMARY:${escapeIcsText(item.title)}`);
    if (item.description.trim()) {
      lines.push(`DESCRIPTION:${escapeIcsText(item.description)}`);
    }

    if (item.itemType === 'habit') {
      if (item.recurrence.type === 'daily') {
        lines.push('RRULE:FREQ=DAILY');
      } else if (item.recurrence.type === 'weekdays' && item.recurrence.weekdays?.length) {
        const byDay = item.recurrence.weekdays
          .map((d) => ICS_WEEKDAYS[d])
          .filter(Boolean)
          .join(',');
        if (byDay) {
          lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${byDay}`);
        }
      }
    }

    lines.push('BEGIN:VALARM');
    lines.push('TRIGGER:-PT0M');
    lines.push('ACTION:DISPLAY');
    lines.push(`DESCRIPTION:${escapeIcsText(`提醒：${item.title}`)}`);
    lines.push('END:VALARM');
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadIcsForItems(items: TrackerItem[], filename = 'pulsetrack-reminders.ics'): void {
  if (items.length === 0) return;
  const content = generateIcsContent(items);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
