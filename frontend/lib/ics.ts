export function downloadDailyReminder(hour = 19, courseName = "Language") {
  const pad = (n: number) => String(n).padStart(2, "0");
  const now = new Date();
  const y = now.getFullYear();
  const m = pad(now.getMonth() + 1);
  const d = pad(now.getDate());
  const start = `${y}${m}${d}T${pad(hour)}0000`;
  const end = `${y}${m}${d}T${pad(hour)}1500`;
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Lingovia//Daily Practice//EN",
    "BEGIN:VEVENT",
    `UID:lingovia-reminder-${Date.now()}@lingovia`,
    `DTSTAMP:${y}${m}${d}T000000Z`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    "RRULE:FREQ=DAILY",
    `SUMMARY:Lingovia ${courseName} Practice`,
    "DESCRIPTION:Complete 1 quick lesson or Timed Sprint to protect your daily streak!",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "lingovia-daily-reminder.ics";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
