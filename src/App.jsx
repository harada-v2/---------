import { useState, useEffect } from 'react';
import Navigation from './components/Navigation';
import Profile, { DEFAULT_PROFILE } from './pages/Profile';
import Pantry from './pages/Pantry';
import WeeklyLog from './pages/WeeklyLog';
import Analysis from './pages/Analysis';
import { useLocalStorage } from './hooks/useLocalStorage';

export default function App() {
  const [currentPage, setCurrentPage] = useState('profile');
  const [profile, setProfile] = useLocalStorage('calorie_app_profile', DEFAULT_PROFILE);
  const [weeks, setWeeks]     = useLocalStorage('calorie_app_weeks', {});

  const [pantry, setPantry]         = useState([]);
  const [pantryStatus, setPantryStatus] = useState('loading');
  const [pantryError, setPantryError]   = useState('');

  useEffect(() => {
    fetch('/pantry.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setPantry(data.products || []);
        setPantryStatus('ready');
      })
      .catch((err) => {
        console.error('pantry.json の読み込みに失敗しました:', err);
        setPantryError(err.message);
        setPantryStatus('error');
        setPantry([]);
      });
  }, []);

  return (
    <div className="app-wrapper">
      <header className="app-header">
        <span className="header-icon">🥗</span>
        <h1>カロリー管理アプリ</h1>
      </header>

      {pantryStatus === 'loading' && (
        <div className="alert alert-info" style={{ margin: '8px 16px' }}>
          食品データを読み込み中...
        </div>
      )}
      {pantryStatus === 'error' && (
        <div className="alert alert-warning" style={{ margin: '8px 16px' }}>
          食品データの読み込みに失敗しました: {pantryError}
        </div>
      )}

      <Navigation currentPage={currentPage} onNavigate={setCurrentPage} />

      <main className="app-content">
        {currentPage === 'profile' && (
          <Profile profile={profile} setProfile={setProfile} />
        )}
        {currentPage === 'pantry' && (
          <Pantry pantry={pantry} pantryStatus={pantryStatus} />
        )}
        {currentPage === 'weekly' && (
          <WeeklyLog pantry={pantry} weeks={weeks} setWeeks={setWeeks} />
        )}
        {currentPage === 'analysis' && (
          <Analysis profile={profile} pantry={pantry} weeks={weeks} />
        )}
      </main>
    </div>
  );
}
