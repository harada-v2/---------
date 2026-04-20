/**
 * 日付からISO週キーを生成（例: "2026-W16"）
 */
export function getISOWeekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * 週キーから月曜日のDateを取得
 */
export function getWeekStartDate(weekKey) {
  const [year, week] = weekKey.split('-W').map(Number);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const weekStart = new Date(jan4);
  weekStart.setUTCDate(jan4.getUTCDate() - (jan4.getUTCDay() || 7) + 1 + (week - 1) * 7);
  return weekStart;
}

/**
 * 週キーから「YYYY年MM月DD日〜MM月DD日」の表示文字列を生成
 */
export function formatWeekRange(weekKey) {
  const start = getWeekStartDate(weekKey);
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);

  const fmt = (d) => `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日`;
  const fmtShort = (d) => `${d.getUTCMonth() + 1}月${d.getUTCDate()}日`;

  return `${fmt(start)}〜${fmtShort(end)}`;
}

/**
 * 前の週のキーを取得
 */
export function getPrevWeekKey(weekKey) {
  const start = getWeekStartDate(weekKey);
  start.setUTCDate(start.getUTCDate() - 7);
  return getISOWeekKey(start);
}

/**
 * 次の週のキーを取得
 */
export function getNextWeekKey(weekKey) {
  const start = getWeekStartDate(weekKey);
  start.setUTCDate(start.getUTCDate() + 7);
  return getISOWeekKey(start);
}
