import { useState } from 'react';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, Tooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, ReferenceLine, Cell,
  ResponsiveContainer, PieChart, Pie, Legend,
} from 'recharts';
import { getWeeklyRefs, NUTRIENT_LABELS, getNutrientColor } from '../utils/nutritionRefs';
import { calculateTDEE } from '../utils/tdee';
import { getISOWeekKey, formatWeekRange, getPrevWeekKey, getNextWeekKey } from '../utils/weekUtils';
import NutrientBar from '../components/NutrientBar';

function calcWeekNutrients(weekRecord, pantry) {
  const totals = Object.fromEntries(Object.keys(NUTRIENT_LABELS).map((k) => [k, 0]));
  if (!weekRecord) return totals;

  for (const item of weekRecord.items) {
    const p = pantry.find((p) => p.id === item.pantryItemId);
    if (!p || item.purchased <= 0) continue;
    const consumedGrams = item.purchased * p.servingGrams;
    for (const key of Object.keys(totals)) {
      totals[key] += (consumedGrams / 100) * (p.nutrients[key] || 0);
    }
  }
  return totals;
}

const RADAR_KEYS = ['protein', 'fat', 'carbs', 'fiber', 'sodium', 'calcium', 'iron', 'vitaminC', 'vitaminD', 'zinc'];

export default function Analysis({ profile, pantry, weeks }) {
  const [currentWeekKey, setCurrentWeekKey] = useState(getISOWeekKey());

  const isComplete = profile.age && profile.heightCm && profile.weightKg && profile.gender;

  if (!isComplete) {
    return (
      <div className="empty-state">
        <div className="empty-icon">⚙️</div>
        <div style={{ fontSize: '1rem', fontWeight: 700 }}>プロフィールを設定してください</div>
        <div className="text-muted" style={{ marginTop: 8 }}>
          「プロフィール」タブで性別・年齢・身長・体重を入力すると分析が表示されます
        </div>
      </div>
    );
  }

  const tdee = calculateTDEE(
    profile.gender,
    parseFloat(profile.weightKg),
    parseFloat(profile.heightCm),
    parseInt(profile.age),
    parseFloat(profile.activityLevel)
  );

  const weeklyRefs = getWeeklyRefs(
    profile.gender,
    parseInt(profile.age),
    tdee,
    parseFloat(profile.weightKg)
  );

  const weekRecord = weeks[currentWeekKey];
  const consumed = calcWeekNutrients(weekRecord, pantry);
  const isCurrentWeek = currentWeekKey === getISOWeekKey();

  // レーダーチャート用データ
  const radarData = RADAR_KEYS.map((key) => ({
    subject: NUTRIENT_LABELS[key].label,
    value:   weeklyRefs[key] > 0
      ? Math.min(Math.round((consumed[key] / weeklyRefs[key]) * 100), 150)
      : 0,
    fullMark: 100,
  }));

  // 横棒グラフ用データ（カロリーを先頭に）
  const barData = Object.entries(NUTRIENT_LABELS)
    .filter(([key]) => weeklyRefs[key] !== null && weeklyRefs[key] > 0)
    .map(([key, { label, unit }]) => ({
      key,
      name:  label,
      pct:   Math.round((consumed[key] / weeklyRefs[key]) * 100),
      value: consumed[key],
      ref:   weeklyRefs[key],
      unit,
    }));

  // カロリー達成率
  const caloriePct = Math.round((consumed.calories / weeklyRefs.calories) * 100);

  // マクロ栄養素の内訳（円グラフ）
  const macroData = [
    { name: 'タンパク質', value: Math.round(consumed.protein * 4), fill: '#3498db' },
    { name: '脂質',       value: Math.round(consumed.fat * 9),     fill: '#e74c3c' },
    { name: '炭水化物',   value: Math.round(consumed.carbs * 4),   fill: '#f39c12' },
  ].filter((d) => d.value > 0);

  return (
    <div>
      {/* 週ナビゲーション */}
      <div className="week-nav">
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => setCurrentWeekKey(getPrevWeekKey(currentWeekKey))}
        >
          ← 前週
        </button>
        <div className="text-center">
          <div className="week-nav-label">{currentWeekKey}</div>
          <div className="week-nav-sub">{formatWeekRange(currentWeekKey)}</div>
          {isCurrentWeek && (
            <span style={{ fontSize: '0.72rem', background: 'var(--color-accent)', color: 'white', padding: '1px 8px', borderRadius: 99 }}>
              今週
            </span>
          )}
        </div>
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => setCurrentWeekKey(getNextWeekKey(currentWeekKey))}
          disabled={isCurrentWeek}
        >
          次週 →
        </button>
      </div>

      {/* TDEEバナー */}
      <div className="tdee-banner" style={{ marginBottom: 16 }}>
        <div>
          <div style={{ opacity: 0.7, fontSize: '0.85rem' }}>1日の推定消費カロリー</div>
          <div>
            <span className="tdee-main">{tdee.toLocaleString()}</span>
            <span className="tdee-unit"> kcal</span>
          </div>
          <div style={{ opacity: 0.7, fontSize: '0.82rem', marginTop: 2 }}>
            週間目標: {weeklyRefs.calories.toLocaleString()} kcal
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '0.85rem', opacity: 0.7 }}>今週の摂取</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800 }}>
            {Math.round(consumed.calories).toLocaleString()}
            <span style={{ fontSize: '0.9rem', fontWeight: 400 }}> kcal</span>
          </div>
          <div
            style={{
              fontSize: '0.85rem',
              fontWeight: 700,
              color: getNutrientColor(caloriePct),
              background: 'rgba(255,255,255,0.15)',
              padding: '2px 10px',
              borderRadius: 99,
              marginTop: 4,
              display: 'inline-block',
            }}
          >
            {caloriePct}%
          </div>
        </div>
      </div>

      {!weekRecord ? (
        <div className="alert alert-warning">
          この週のデータがありません。「週間記録」タブで消費量を入力してください。
        </div>
      ) : (
        <>
          {/* 凡例 */}
          <div className="legend">
            {[
              { color: 'var(--color-red)',    label: '不足 (<60%)' },
              { color: 'var(--color-yellow)', label: 'やや不足 (60-79%)' },
              { color: 'var(--color-green)',  label: '十分 (80-120%)' },
              { color: 'var(--color-purple)', label: '過剰 (>120%)' },
            ].map((l) => (
              <div key={l.label} className="legend-item">
                <div className="legend-dot" style={{ background: l.color }} />
                {l.label}
              </div>
            ))}
          </div>

          {/* レーダーチャート */}
          <div className="card">
            <div className="card-title">栄養バランス（レーダー）</div>
            <ResponsiveContainer width="100%" height={320}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="#dde3ec" />
                <PolarAngleAxis
                  dataKey="subject"
                  tick={{ fontSize: 11, fill: '#7f8c8d' }}
                />
                <Radar
                  dataKey="value"
                  stroke="#3498db"
                  fill="#3498db"
                  fillOpacity={0.35}
                  strokeWidth={2}
                />
                <Tooltip formatter={(v) => `${v}%`} />
              </RadarChart>
            </ResponsiveContainer>
            <div className="text-muted text-center" style={{ fontSize: '0.78rem', marginTop: 4 }}>
              ※ 100%が推奨摂取量。150%以上はグラフ上限で表示
            </div>
          </div>

          {/* マクロ栄養素円グラフ */}
          {macroData.length > 0 && (
            <div className="card">
              <div className="card-title">エネルギー源内訳（kcal換算）</div>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={macroData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {macroData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => `${v} kcal`} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* 全栄養素バーチャート */}
          <div className="card">
            <div className="card-title">栄養素の達成率（週間）</div>
            <ResponsiveContainer width="100%" height={Math.max(300, barData.length * 32)}>
              <BarChart data={barData} layout="vertical" margin={{ top: 0, right: 60, left: 80, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" domain={[0, 150]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={80} />
                <ReferenceLine x={100} stroke="#333" strokeDasharray="4 4" label={{ value: '100%', position: 'right', fontSize: 10 }} />
                <Tooltip
                  formatter={(value, name, props) =>
                    [`${value}% (${props.payload.value.toFixed(1)}${props.payload.unit} / ${props.payload.ref.toFixed(1)}${props.payload.unit})`, '達成率']
                  }
                />
                <Bar dataKey="pct" radius={[0, 4, 4, 0]}>
                  {barData.map((entry) => (
                    <Cell key={entry.key} fill={getNutrientColor(entry.pct)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* 栄養素詳細リスト */}
          <div className="card">
            <div className="card-title">栄養素詳細（バー表示）</div>
            {Object.entries(NUTRIENT_LABELS).map(([key, { label, unit }]) => (
              <NutrientBar
                key={key}
                label={label}
                value={consumed[key] || 0}
                unit={unit}
                weeklyRef={weeklyRefs[key]}
              />
            ))}
          </div>

          {/* サマリーグリッド */}
          <div className="card">
            <div className="card-title">週間サマリー</div>
            <div className="analysis-summary-grid">
              {barData.map((d) => {
                const color = getNutrientColor(d.pct);
                return (
                  <div key={d.key} className="summary-tile">
                    <div className="tile-label">{d.name}</div>
                    <div className="tile-value" style={{ fontSize: '1.1rem', color }}>
                      {d.value.toFixed(1)}
                      <span style={{ fontSize: '0.7rem', fontWeight: 400, color: 'var(--color-muted)' }}>{d.unit}</span>
                    </div>
                    <span className="tile-pct" style={{ background: color }}>
                      {d.pct}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
