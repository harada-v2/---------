/**
 * 日本人の食事摂取基準（2020年版）をベースにした1日の栄養素推奨量
 * tdeeはカロリー目標として使用
 */
export function getDailyRefs(gender, age, tdee, weightKg) {
  const isMale = gender === 'male';
  const isFemalePreMeno = !isMale && age < 50;

  return {
    calories:   tdee,
    protein:    Math.max(isMale ? 65 : 50, Math.round(weightKg * 0.9)),
    fat:        Math.round((tdee * 0.25) / 9),      // 25%のエネルギーを脂質から（9kcal/g）
    carbs:      Math.round((tdee * 0.575) / 4),     // 57.5%のエネルギーを炭水化物から（4kcal/g）
    fiber:      isMale ? 21 : 18,
    sugar:      null,                                // 糖質は上限として情報表示のみ
    sodium:     2500,                                // mg（目標量）
    calcium:    age < 50 ? (isMale ? 800 : 650) : 750,
    iron:       isFemalePreMeno ? 10.5 : (isMale ? 7.5 : 6.5),
    vitaminC:   100,
    vitaminA:   isMale ? 850 : 650,                 // μg RAE
    vitaminD:   8.5,                                // μg
    vitaminB12: 2.4,                                // μg
    folate:     240,                                // μg
    zinc:       isMale ? 11 : 8,
    potassium:  isMale ? 3000 : 2600,
  };
}

export function getWeeklyRefs(gender, age, tdee, weightKg) {
  const daily = getDailyRefs(gender, age, tdee, weightKg);
  return Object.fromEntries(
    Object.entries(daily).map(([k, v]) => [k, v !== null ? v * 7 : null])
  );
}

export const NUTRIENT_LABELS = {
  calories:   { label: 'カロリー',     unit: 'kcal', showInRadar: false },
  protein:    { label: 'タンパク質',   unit: 'g',    showInRadar: true },
  fat:        { label: '脂質',         unit: 'g',    showInRadar: true },
  carbs:      { label: '炭水化物',     unit: 'g',    showInRadar: true },
  fiber:      { label: '食物繊維',     unit: 'g',    showInRadar: true },
  sugar:      { label: '糖質',         unit: 'g',    showInRadar: false },
  sodium:     { label: 'ナトリウム',   unit: 'mg',   showInRadar: true },
  calcium:    { label: 'カルシウム',   unit: 'mg',   showInRadar: true },
  iron:       { label: '鉄分',         unit: 'mg',   showInRadar: true },
  vitaminC:   { label: 'ビタミンC',   unit: 'mg',   showInRadar: true },
  vitaminA:   { label: 'ビタミンA',   unit: 'μg',   showInRadar: false },
  vitaminD:   { label: 'ビタミンD',   unit: 'μg',   showInRadar: true },
  vitaminB12: { label: 'ビタミンB12', unit: 'μg',   showInRadar: false },
  folate:     { label: '葉酸',         unit: 'μg',   showInRadar: false },
  zinc:       { label: '亜鉛',         unit: 'mg',   showInRadar: true },
  potassium:  { label: 'カリウム',     unit: 'mg',   showInRadar: false },
};

/**
 * 達成率（%）に基づく色を返す
 * 緑: 80-120%, 黄: 60-79%, 赤: <60%, 紫: >120%（過剰）
 */
export function getNutrientColor(pct) {
  if (pct > 120) return '#9b59b6';  // 紫: 過剰
  if (pct >= 80)  return '#27ae60'; // 緑: 十分
  if (pct >= 60)  return '#f39c12'; // 黄: やや不足
  return '#e74c3c';                  // 赤: 不足
}
