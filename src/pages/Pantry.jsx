export default function Pantry({ pantry, pantryStatus }) {
  if (pantryStatus === 'loading') {
    return <div className="empty-state">読み込み中...</div>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-primary)' }}>
          食品棚 ({pantry.length}品)
        </h2>
      </div>

      {pantry.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🛒</div>
          <div>食品がまだ登録されていません</div>
          <div className="text-muted" style={{ marginTop: 8 }}>
            Claude Code に食品を追加するよう依頼してください
          </div>
        </div>
      ) : (
        pantry.map((item) => (
          <div key={item.id} className="food-card">
            <div>
              <div className="food-card-name">{item.name}</div>
              <div className="food-card-meta">
                {item.servingLabel} = {item.servingGrams}g
              </div>
              <div className="food-card-calories">
                {Math.round((item.nutrients.calories * item.servingGrams) / 100)} kcal/{item.servingLabel} ·
                タンパク質 {((item.nutrients.protein * item.servingGrams) / 100).toFixed(1)}g
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
