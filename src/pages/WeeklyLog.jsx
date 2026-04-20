import { useState, useEffect } from 'react';
import {
  getISOWeekKey,
  formatWeekRange,
  getPrevWeekKey,
  getNextWeekKey,
  getWeekStartDate,
} from '../utils/weekUtils';

function buildWeekRecord(weekKey, pantry) {
  const start = getWeekStartDate(weekKey);
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);

  const items = pantry.map((p) => ({ pantryItemId: p.id, purchased: 0 }));

  return {
    weekKey,
    startDate: start.toISOString().slice(0, 10),
    endDate:   end.toISOString().slice(0, 10),
    items,
  };
}

export default function WeeklyLog({ pantry, weeks, setWeeks }) {
  const [currentWeekKey, setCurrentWeekKey] = useState(getISOWeekKey());

  const getOrCreateWeekRecord = (weekKey) => {
    if (weeks[weekKey]) return weeks[weekKey];
    if (pantry.length === 0) return null;
    const newRecord = buildWeekRecord(weekKey, pantry);
    setWeeks((prev) => ({ ...prev, [weekKey]: newRecord }));
    return newRecord;
  };

  const weekRecord = weeks[currentWeekKey] || getOrCreateWeekRecord(currentWeekKey);

  // 食品棚に新しいアイテムが追加された場合、週レコードに追加
  useEffect(() => {
    if (!weeks[currentWeekKey] || pantry.length === 0) return;
    const record = weeks[currentWeekKey];
    const missingItems = pantry.filter(
      (p) => !record.items.find((i) => i.pantryItemId === p.id)
    );
    if (missingItems.length > 0) {
      setWeeks((prev) => ({
        ...prev,
        [currentWeekKey]: {
          ...record,
          items: [
            ...record.items,
            ...missingItems.map((p) => ({ pantryItemId: p.id, purchased: 0 })),
          ],
        },
      }));
    }
  }, [pantry, currentWeekKey]);

  const updateItem = (pantryItemId, rawValue) => {
    const purchased = Math.max(0, parseInt(rawValue) || 0);
    setWeeks((prev) => {
      const record = prev[currentWeekKey];
      const items = record.items.map((item) =>
        item.pantryItemId === pantryItemId ? { pantryItemId, purchased } : item
      );
      return { ...prev, [currentWeekKey]: { ...record, items } };
    });
  };

  const navigateWeek = (direction) => {
    const newKey = direction === 'prev'
      ? getPrevWeekKey(currentWeekKey)
      : getNextWeekKey(currentWeekKey);
    setCurrentWeekKey(newKey);
  };

  const isCurrentWeek = currentWeekKey === getISOWeekKey();

  const totalCalories = weekRecord
    ? weekRecord.items.reduce((sum, item) => {
        const p = pantry.find((p) => p.id === item.pantryItemId);
        if (!p || item.purchased <= 0) return sum;
        return sum + (item.purchased * p.servingGrams * p.nutrients.calories) / 100;
      }, 0)
    : 0;

  return (
    <div>
      {/* 週ナビゲーション */}
      <div className="week-nav">
        <button className="btn btn-secondary btn-sm" onClick={() => navigateWeek('prev')}>
          ← 前週
        </button>
        <div className="text-center">
          <div className="week-nav-label">{currentWeekKey}</div>
          <div className="week-nav-sub">{formatWeekRange(currentWeekKey)}</div>
          {isCurrentWeek && (
            <span
              style={{
                fontSize: '0.72rem',
                background: 'var(--color-accent)',
                color: 'white',
                padding: '1px 8px',
                borderRadius: 99,
              }}
            >
              今週
            </span>
          )}
        </div>
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => navigateWeek('next')}
          disabled={isCurrentWeek}
        >
          次週 →
        </button>
      </div>

      {/* 週間消費カロリーサマリー */}
      {totalCalories > 0 && (
        <div className="card" style={{ marginBottom: 16, background: 'linear-gradient(135deg, #2c3e50, #34495e)', color: 'white' }}>
          <div style={{ fontSize: '0.85rem', opacity: 0.8 }}>今週の摂取カロリー</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, marginTop: 4 }}>
            {Math.round(totalCalories).toLocaleString()} <span style={{ fontSize: '1rem', fontWeight: 400 }}>kcal</span>
          </div>
        </div>
      )}

      {pantry.length === 0 ? (
        <div className="alert alert-warning">
          食品棚に食品がありません。Claude Code に食品を追加するよう依頼してください。
        </div>
      ) : (
        <div className="card">
          <div className="card-title">購入数の記録</div>
          <div className="alert alert-info" style={{ fontSize: '0.82rem', marginBottom: 16 }}>
            今週購入・消費した数量を入力してください。購入数がそのまま消費量になります。
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="weekly-table">
              <thead>
                <tr>
                  <th style={{ textAlign: 'left' }}>食品名</th>
                  <th>購入数</th>
                  <th>消費量</th>
                </tr>
              </thead>
              <tbody>
                {weekRecord && weekRecord.items.map((item) => {
                  const p = pantry.find((p) => p.id === item.pantryItemId);
                  if (!p) return null;
                  return (
                    <tr key={item.pantryItemId}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{p.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)' }}>
                          {p.servingLabel} = {p.servingGrams}g
                        </div>
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          value={item.purchased}
                          onChange={(e) => updateItem(item.pantryItemId, e.target.value)}
                        />
                        <span style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginLeft: 4 }}>
                          {p.unit}
                        </span>
                      </td>
                      <td className="consumed-cell">
                        {item.purchased}
                        <span style={{ fontSize: '0.75rem', fontWeight: 400, marginLeft: 2 }}>{p.unit}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
