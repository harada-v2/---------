const TABS = [
  { key: 'profile', label: 'プロフィール', icon: '👤' },
  { key: 'pantry',  label: '食品棚',       icon: '🛒' },
  { key: 'weekly',  label: '週間記録',     icon: '📋' },
  { key: 'analysis',label: '栄養分析',     icon: '📊' },
];

export default function Navigation({ currentPage, onNavigate }) {
  return (
    <nav className="nav-tabs">
      {TABS.map((tab) => (
        <button
          key={tab.key}
          className={`nav-tab${currentPage === tab.key ? ' active' : ''}`}
          onClick={() => onNavigate(tab.key)}
        >
          <span>{tab.icon}</span>
          <span style={{ marginLeft: 4 }}>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}
