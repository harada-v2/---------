import { getNutrientColor } from '../utils/nutritionRefs';

export default function NutrientBar({ label, value, unit, weeklyRef }) {
  if (weeklyRef === null || weeklyRef === undefined) {
    return (
      <div className="nutrient-bar-row">
        <span className="nutrient-label">{label}</span>
        <div className="bar-track">
          <div className="bar-fill" style={{ width: '100%', background: '#ccc' }} />
        </div>
        <span className="nutrient-value">
          {value.toFixed(1)}{unit}（目安なし）
        </span>
      </div>
    );
  }

  const pct = weeklyRef > 0 ? (value / weeklyRef) * 100 : 0;
  const barWidth = Math.min(pct, 100);
  const color = getNutrientColor(pct);

  return (
    <div className="nutrient-bar-row">
      <span className="nutrient-label">{label}</span>
      <div className="bar-track">
        <div
          className="bar-fill"
          style={{ width: `${barWidth}%`, background: color }}
        />
        <div className="bar-100-mark" />
      </div>
      <span className="nutrient-value">
        {value.toFixed(1)}{unit}
        <span
          className="nutrient-pct-badge"
          style={{ background: color }}
        >
          {Math.round(pct)}%
        </span>
      </span>
    </div>
  );
}
