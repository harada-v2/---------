/**
 * Harris-Benedict式でBMRを計算する
 * 男性: 88.362 + (13.397 × kg) + (4.799 × cm) − (5.677 × 年齢)
 * 女性: 447.593 + (9.247 × kg) + (3.098 × cm) − (4.330 × 年齢)
 */
export function calculateBMR(gender, weightKg, heightCm, age) {
  if (gender === 'male') {
    return 88.362 + (13.397 * weightKg) + (4.799 * heightCm) - (5.677 * age);
  }
  return 447.593 + (9.247 * weightKg) + (3.098 * heightCm) - (4.330 * age);
}

/**
 * TDEE（1日の総消費カロリー）を計算する
 */
export function calculateTDEE(gender, weightKg, heightCm, age, activityLevel) {
  const bmr = calculateBMR(gender, weightKg, heightCm, age);
  return Math.round(bmr * activityLevel);
}

export const ACTIVITY_LEVELS = [
  { value: 1.2,   label: '座りがち（運動ほぼなし）' },
  { value: 1.375, label: '軽い運動（週1〜3日）' },
  { value: 1.55,  label: '中程度の運動（週3〜5日）' },
  { value: 1.725, label: '激しい運動（週6〜7日）' },
  { value: 1.9,   label: '非常に激しい運動（肉体労働等）' },
];
