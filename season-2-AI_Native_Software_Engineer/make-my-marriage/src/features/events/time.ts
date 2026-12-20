export function zoneLabel(zone: string) {
  const names: Record<string, string> = {
    "Asia/Kolkata": "India Standard Time (IST)",
    "Asia/Dubai": "Gulf Standard Time (GST)",
    "America/New_York": "Eastern Time (New York)",
    "Europe/London": "United Kingdom time (London)",
  };
  return names[zone] ?? zone.replaceAll("_", " ");
}
