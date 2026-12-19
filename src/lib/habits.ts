/**
 * Regras de agendamento de hábitos, compartilhadas entre a página e o service
 * worker.
 *
 * O lembrete precisa funcionar com a nova aba fechada, então quem dispara é o
 * `chrome.alarms` no service worker — e ele precisa aplicar exatamente a mesma
 * regra de "esse hábito é pra hoje?" que a UI aplica, senão o usuário recebe
 * lembrete de hábito já concluído.
 */

export type FrequencyType = "daily" | "weekly" | "custom";

export interface HabitScheduleInfo {
  id: string;
  name: string;
  frequency: FrequencyType;
  customDays?: string[];
  completedDates: string[];
  duration: number;
  period: "days" | "weeks" | "months";
  reminderTime?: string;
  reminderEnabled?: boolean;
}

/** Chave usada no chrome.storage.local para espelhar os hábitos. */
export const HABITS_MIRROR_KEY = "habits";

export function shouldCompleteToday(
  habit: HabitScheduleInfo,
  now: Date = new Date()
): boolean {
  const today = now;
  const dayOfWeek = today
    .toLocaleDateString("en-US", { weekday: "short" })
    .toLowerCase();

  let isValidDay = false;
  if (habit.frequency === "daily") {
    isValidDay = true;
  } else if (habit.frequency === "weekly") {
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay());

    isValidDay = !habit.completedDates.some((date) => {
      const completedDate = new Date(date);
      return completedDate >= startOfWeek && completedDate <= today;
    });
  } else if (habit.frequency === "custom" && habit.customDays) {
    isValidDay = habit.customDays.includes(dayOfWeek.substring(0, 3));
  }

  if (!isValidDay) return false;

  const periodStart = new Date(today);
  switch (habit.period) {
    case "days":
      periodStart.setDate(today.getDate() - habit.duration + 1);
      break;
    case "weeks":
      periodStart.setDate(today.getDate() - habit.duration * 7 + 1);
      break;
    case "months":
      periodStart.setMonth(today.getMonth() - habit.duration + 1);
      break;
  }

  const completionsInPeriod = habit.completedDates.filter((date) => {
    const completedDate = new Date(date);
    return completedDate >= periodStart && completedDate <= today;
  }).length;

  return completionsInPeriod < habit.duration;
}

/**
 * Próxima ocorrência de "HH:MM": hoje se ainda não passou, senão amanhã.
 */
export function nextOccurrence(
  reminderTime: string,
  now: Date = new Date()
): number | null {
  const [hourStr, minuteStr] = reminderTime.split(":");
  const hour = Number.parseInt(hourStr, 10);
  const minute = Number.parseInt(minuteStr, 10);

  if (Number.isNaN(hour) || Number.isNaN(minute)) return null;

  const next = new Date(now);
  next.setHours(hour, minute, 0, 0);

  if (next.getTime() <= now.getTime()) {
    next.setDate(next.getDate() + 1);
  }

  return next.getTime();
}
