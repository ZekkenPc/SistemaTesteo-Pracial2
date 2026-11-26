import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api, ApiError, User, UserInput } from './api';

interface Props {
  current: User;
  onUnauthorized: () => void;
}

const emptyForm: UserInput = { name: '', email: '', password: '', role: 'user' };

export default function Users({ current, onUnauthorized }: Props) {
  const isAdmin = current.role === 'admin';
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<User | 'new' | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);

  const handle = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) return onUnauthorized();
      setError((err as Error).message);
    },
    [onUnauthorized]
  );

  const load = useCallback(async () => {
    try {
      setUsers(await api.listUsers());
      setError('');
    } catch (err) {
      handle(err);
    } finally {
      setLoading(false);
    }
  }, [handle]);

  useEffect(() => {
    load();
  }, [load]);

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await api.deleteUser(deleting.id);
      setDeleting(null);
      await load();
    } catch (err) {
      setDeleting(null);
      handle(err);
    }
  };

  return (
    <section>
      <div className="section-head">
        <h2>Usuarios</h2>
        {isAdmin && (
          <button className="btn primary" onClick={() => setEditing('new')}>
            Nuevo usuario
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {loading ? (
        <p className="status">Cargando usuarios…</p>
      ) : users.length === 0 ? (
        <p className="status">Aún no hay usuarios registrados.</p>
      ) : (
        <div className="table-wrap">
          <table data-testid="users-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Rol</th>
                <th>Creado</th>
                {isAdmin && <th aria-label="Acciones" />}
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} data-testid={`user-row-${u.email}`}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>
                    <span className={`badge ${u.role}`}>{u.role === 'admin' ? 'Administrador' : 'Usuario'}</span>
                  </td>
                  <td>{new Date(u.created_at).toLocaleDateString('es-MX')}</td>
                  {isAdmin && (
                    <td className="actions">
                      <button className="btn ghost" onClick={() => setEditing(u)} aria-label={`Editar ${u.email}`}>
                        Editar
                      </button>
                      <button
                        className="btn danger"
                        onClick={() => setDeleting(u)}
                        disabled={u.id === current.id}
                        aria-label={`Eliminar ${u.email}`}
                      >
                        Eliminar
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <UserModal
          user={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await load();
          }}
          onUnauthorized={onUnauthorized}
        />
      )}

      {deleting && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="Confirmar eliminación">
          <div className="modal">
            <h3>Eliminar usuario</h3>
            <p>
              Se eliminará la cuenta de <strong>{deleting.email}</strong>. Esta acción no se puede deshacer.
            </p>
            <div className="modal-actions">
              <button className="btn ghost" onClick={() => setDeleting(null)}>
                Cancelar
              </button>
              <button className="btn danger solid" onClick={confirmDelete}>
                Eliminar usuario
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function UserModal(props: {
  user: User | null;
  onClose: () => void;
  onSaved: () => void;
  onUnauthorized: () => void;
}) {
  const { user } = props;
  const [form, setForm] = useState<UserInput>(
    user ? { name: user.name, email: user.email, password: '', role: user.role } : emptyForm
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const payload: UserInput = { ...form };
      if (!payload.password) delete payload.password;
      if (user) await api.updateUser(user.id, payload);
      else await api.createUser(payload);
      props.onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return props.onUnauthorized();
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={user ? 'Editar usuario' : 'Nuevo usuario'}>
      <form className="modal" onSubmit={submit}>
        <h3>{user ? 'Editar usuario' : 'Nuevo usuario'}</h3>
        <label>
          Nombre
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </label>
        <label>
          Correo electrónico
          <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        </label>
        <label>
          {user ? 'Nueva contraseña (opcional)' : 'Contraseña'}
          <input
            type="password"
            value={form.password}
            minLength={6}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required={!user}
          />
        </label>
        <label>
          Rol
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserInput['role'] })}>
            <option value="user">Usuario</option>
            <option value="admin">Administrador</option>
          </select>
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={props.onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn primary" disabled={busy}>
            {user ? 'Guardar cambios' : 'Crear usuario'}
          </button>
        </div>
      </form>
    </div>
  );
}
