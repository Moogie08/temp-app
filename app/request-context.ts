export const DEFAULT_TIME_ZONE = "Pacific/Honolulu";

function resolveTimeZone(requestedTimeZone: unknown) {
  let timeZone = DEFAULT_TIME_ZONE;
  if (typeof requestedTimeZone === "string" && requestedTimeZone.length <= 100) {
    try {
      timeZone = new Intl.DateTimeFormat("en-US", { timeZone: requestedTimeZone }).resolvedOptions().timeZone;
    } catch { /* An invalid or missing time zone uses the PCC location. */ }
  }
  return timeZone;
}

function localClock(requestedTimeZone: unknown, now: Date) {
  const timeZone = resolveTimeZone(requestedTimeZone);
  const localDate = new Intl.DateTimeFormat("en-US", {
    timeZone, weekday: "long", year: "numeric", month: "long", day: "numeric",
  }).format(now);
  const localTime = new Intl.DateTimeFormat("en-US", {
    timeZone, hour: "numeric", minute: "2-digit", second: "2-digit", timeZoneName: "short",
  }).format(now);
  return { timeZone, localDate, localTime };
}

export function clockReply(question: string, requestedTimeZone: unknown, now = new Date()): string | null {
  const normalized = question.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/[?!.]+$/g, "").replace(/\s+/g, " ").trim().replace(/^please /, "").replace(/ please$/, "");
  const match = /^(?:(?:what(?: is|'s)?|tell me|give me) )?(?:the )?(?:(?:today's|current) )?(day(?: and date| of the week)?|date|time)(?: (?:is it|is today|is it today|today|now|right now))?$/.exec(normalized);
  if (!match) return null;
  const { localDate, localTime } = localClock(requestedTimeZone, now);
  return match[1] === "time" ? `The current time is ${localTime}.` : `Today is ${localDate}.`;
}

export function clockContext(requestedTimeZone: unknown, now = new Date()) {
  const { timeZone, localDate, localTime } = localClock(requestedTimeZone, now);
  return `TRUSTED CURRENT CLOCK (refreshed for this request):
UTC instant: ${now.toISOString()}
User time zone: ${timeZone}
Today's local date and weekday: ${localDate}
Current local time: ${localTime}
Use this clock to answer today's date, weekday, current time, and relative-date questions directly. This is live clock information, so do not say you cannot know today's date. Use the user's time zone unless they explicitly ask about another location. Never use dates from old conversation messages as today's date.`;
}
