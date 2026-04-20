const BASE_URL = 'https://api.nal.usda.gov/fdc/v1';

// USDA FoodData Central 栄養素IDマップ
const NUTRIENT_ID_MAP = {
  calories:   1008,  // エネルギー (kcal)
  protein:    1003,  // タンパク質 (g)
  fat:        1004,  // 脂質 (g)
  carbs:      1005,  // 炭水化物 (g)
  fiber:      1079,  // 食物繊維 (g)
  sugar:      2000,  // 糖質 (g)
  sodium:     1093,  // ナトリウム (mg)
  calcium:    1087,  // カルシウム (mg)
  iron:       1089,  // 鉄 (mg)
  vitaminC:   1162,  // ビタミンC (mg)
  vitaminA:   1106,  // ビタミンA RAE (μg)
  vitaminD:   1114,  // ビタミンD (μg)
  vitaminB12: 1178,  // ビタミンB12 (μg)
  folate:     1190,  // 葉酸 (μg)
  zinc:       1095,  // 亜鉛 (mg)
  potassium:  1092,  // カリウム (mg)
};

/**
 * USDA食品を検索する（Foundation + SR Legacyデータ = 100gあたりの値）
 */
export async function searchFoods(query, apiKey, pageSize = 25) {
  const params = new URLSearchParams({
    query,
    api_key: apiKey || 'DEMO_KEY',
    pageSize: String(pageSize),
    dataType: 'Foundation,SR Legacy',
  });

  const res = await fetch(`${BASE_URL}/foods/search?${params}`);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`USDA APIエラー (${res.status}): ${text || 'Unknown error'}`);
  }
  const data = await res.json();
  return data.foods || [];
}

/**
 * 食品の詳細栄養素データを取得する
 */
export async function getFoodDetail(fdcId, apiKey) {
  const params = new URLSearchParams({
    api_key: apiKey || 'DEMO_KEY',
  });

  const res = await fetch(`${BASE_URL}/food/${fdcId}?${params}`);
  if (!res.ok) {
    throw new Error(`USDA APIエラー (${res.status})`);
  }
  return res.json();
}

/**
 * USDA食品データから栄養素を抽出する（全て100gあたりの値）
 */
export function extractNutrients(usdaFoodItem) {
  const result = {};
  const nutrients = usdaFoodItem.foodNutrients || [];

  for (const [key, nutrientId] of Object.entries(NUTRIENT_ID_MAP)) {
    const found = nutrients.find(
      (n) => (n.nutrientId || n.nutrient?.id) === nutrientId
    );
    result[key] = found?.value ?? found?.amount ?? 0;
  }

  return result;
}

/**
 * 空の栄養素オブジェクトを返す（手動入力用）
 */
export function emptyNutrients() {
  return Object.fromEntries(Object.keys(NUTRIENT_ID_MAP).map((k) => [k, 0]));
}
