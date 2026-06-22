import { NavLink, Outlet } from 'react-router-dom';
import { APP_TITLE } from '../config/branding';
import { useAuth } from '../hooks/useAuth';

export default function AppLayout() {
  const { session, signOut } = useAuth();

  return (
    <div className="app">
      <header className="topnav">
        <div className="brand">{APP_TITLE}</div>
        <div className="topnav-right">
          <span className="email">{session?.user?.email}</span>
          <button className="link" type="button" onClick={signOut}>Sign out</button>
        </div>
      </header>
      <nav className="tabs">
        <NavLink to="/" end>Dashboard</NavLink>
        <NavLink to="/plan">Plan</NavLink>
        <NavLink to="/races">Races</NavLink>
        <NavLink to="/strava">Strava</NavLink>
        <NavLink to="/settings">Settings</NavLink>
      </nav>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
