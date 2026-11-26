import { useEffect, useState } from 'react';
import { api, getToken, setToken, User } from './api';
import Login from './Login';
import Users from './Users';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(!!getToken());

  // Si hay un token guardado, se valida al abrir la aplicación
  useEffect(() => {
    if (!getToken()) return;
    api
      .me()
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setChecking(false));
  }, []);

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  if (checking) return <p className="status">Cargando…</p>;
  if (!user) return <Login onLogin={setUser} />;

  return (
    <div className="shell">
      <header className="topbar">
        <strong className="brand">Gestión de usuarios</strong>
        <div className="session">
          <span data-testid="session-info">
            {user.email} ({user.role === 'admin' ? 'administrador' : 'usuario'})
          </span>
          <button className="btn ghost" onClick={logout}>
            Cerrar sesión
          </button>
        </div>
      </header>
      <main className="content">
        <Users current={user} onUnauthorized={logout} />
      </main>
    </div>
  );
}
