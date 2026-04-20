import { calculateTDEE, ACTIVITY_LEVELS } from '../utils/tdee';

const DEFAULT_PROFILE = {
  gender: 'male',
  age: '',
  heightCm: '',
  weightKg: '',
  activityLevel: 1.55,
};

export default function Profile({ profile, setProfile }) {
  const handleChange = (field, value) => {
    setProfile((prev) => ({ ...prev, [field]: value }));
  };

  const isComplete =
    profile.age && profile.heightCm && profile.weightKg && profile.gender;

  const tdee = isComplete
    ? calculateTDEE(
        profile.gender,
        parseFloat(profile.weightKg),
        parseFloat(profile.heightCm),
        parseInt(profile.age),
        parseFloat(profile.activityLevel)
      )
    : null;

  return (
    <div>
      {/* TDEEバナー */}
      {tdee ? (
        <div className="tdee-banner">
          <div>
            <div className="tdee-label">1日の推定消費カロリー（TDEE）</div>
            <div>
              <span className="tdee-main">{tdee.toLocaleString()}</span>
              <span className="tdee-unit"> kcal/日</span>
            </div>
            <div className="tdee-label" style={{ marginTop: 4 }}>
              週間目標: {(tdee * 7).toLocaleString()} kcal
            </div>
          </div>
          <div style={{ fontSize: '3rem' }}>🔥</div>
        </div>
      ) : (
        <div className="alert alert-info">
          プロフィールを入力すると、あなたの推定消費カロリーが表示されます。
        </div>
      )}

      <div className="card">
        <div className="card-title">基本情報</div>

        <div className="form-group">
          <label className="form-label">性別</label>
          <div className="flex flex-gap">
            {[
              { value: 'male',   label: '男性' },
              { value: 'female', label: '女性' },
            ].map((opt) => (
              <button
                key={opt.value}
                className={`btn ${profile.gender === opt.value ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1 }}
                onClick={() => handleChange('gender', opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">年齢</label>
            <input
              type="number"
              className="form-input"
              placeholder="例: 30"
              min="1"
              max="120"
              value={profile.age}
              onChange={(e) => handleChange('age', e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">体重 (kg)</label>
            <input
              type="number"
              className="form-input"
              placeholder="例: 65"
              min="20"
              max="300"
              step="0.1"
              value={profile.weightKg}
              onChange={(e) => handleChange('weightKg', e.target.value)}
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">身長 (cm)</label>
          <input
            type="number"
            className="form-input"
            placeholder="例: 170"
            min="100"
            max="250"
            step="0.1"
            value={profile.heightCm}
            onChange={(e) => handleChange('heightCm', e.target.value)}
          />
        </div>

        <div className="form-group">
          <label className="form-label">活動レベル</label>
          <select
            className="form-select"
            value={profile.activityLevel}
            onChange={(e) => handleChange('activityLevel', parseFloat(e.target.value))}
          >
            {ACTIVITY_LEVELS.map((al) => (
              <option key={al.value} value={al.value}>
                {al.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {tdee && (
        <div className="card">
          <div className="card-title">計算内訳</div>
          <div style={{ fontSize: '0.88rem', color: 'var(--color-muted)', lineHeight: 2 }}>
            <div>計算式: Harris-Benedict式</div>
            <div>
              BMR =&nbsp;
              {profile.gender === 'male'
                ? `88.362 + (13.397 × ${profile.weightKg}) + (4.799 × ${profile.heightCm}) - (5.677 × ${profile.age})`
                : `447.593 + (9.247 × ${profile.weightKg}) + (3.098 × ${profile.heightCm}) - (4.330 × ${profile.age})`}
            </div>
            <div>活動係数: × {profile.activityLevel}</div>
            <div style={{ fontWeight: 700, color: 'var(--color-primary)', marginTop: 4 }}>
              TDEE ≈ {tdee.toLocaleString()} kcal/日
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { DEFAULT_PROFILE };
