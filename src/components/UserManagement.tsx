import React, { useState, useEffect } from 'react';
import { 
  User as UserIcon, 
  Plus, 
  Trash2, 
  Edit2, 
  Shield, 
  Key,
  UserPlus,
  Search,
  AlertCircle,
  Settings,
  Check,
  X
} from 'lucide-react';
import { User, Role } from '../types';
import { cn } from '../lib/utils';
import { CustomModal } from './ui/CustomModal';

interface UserManagementProps {
  user: User;
  token: string;
}

export const UserManagement: React.FC<UserManagementProps> = ({ user, token }) => {
  const [activeSubTab, setActiveSubTab] = useState<'users' | 'roles'>('users');
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // User Modal State
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [userFormData, setUserFormData] = useState({
    username: '',
    password: '',
    name: '',
    role_id: ''
  });

  // Role Modal State
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [roleFormData, setRoleFormData] = useState<Partial<Role>>({
    name: '',
    description: '',
    can_manage_users: 0,
    can_manage_teachers: 0,
    can_manage_courses: 0,
    can_manage_rooms: 0,
    can_manage_schedule: 0,
    can_manage_licenses: 0,
    can_view_reports: 1
  });

  const [error, setError] = useState('');

  const fetchWithAuth = async (url: string, options: RequestInit = {}) => {
    const headers = {
      ...options.headers,
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    return fetch(url, { ...options, headers });
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [usersRes, rolesRes] = await Promise.all([
        fetchWithAuth('/api/users'),
        fetchWithAuth('/api/roles')
      ]);
      
      if (usersRes.ok) setUsers(await usersRes.json());
      if (rolesRes.ok) setRoles(await rolesRes.json());
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // --- User Handlers ---
  const handleUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const url = editingUser ? `/api/users/${editingUser.id}` : '/api/users';
    const method = editingUser ? 'PUT' : 'POST';

    try {
      const response = await fetchWithAuth(url, {
        method,
        body: JSON.stringify(userFormData)
      });

      if (response.ok) {
        setShowUserModal(false);
        setEditingUser(null);
        fetchData();
      } else {
        const data = await response.json();
        setError(data.error || 'Error al procesar la solicitud');
      }
    } catch (err) {
      setError('Error de conexión');
    }
  };

  const handleUserDelete = async (id: number) => {
    if (id === user.id) {
      alert('No puedes eliminar tu propio usuario');
      return;
    }

    if (confirm('¿Estás seguro de eliminar este usuario?')) {
      try {
        const response = await fetchWithAuth(`/api/users/${id}`, { method: 'DELETE' });
        if (response.ok) {
          fetchData();
        } else {
          const data = await response.json();
          alert(data.error || 'Error al eliminar');
        }
      } catch (err) {
        console.error('Error deleting user:', err);
      }
    }
  };

  // --- Role Handlers ---
  const handleRoleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const url = editingRole ? `/api/roles/${editingRole.id}` : '/api/roles';
    const method = editingRole ? 'PUT' : 'POST';

    try {
      const response = await fetchWithAuth(url, {
        method,
        body: JSON.stringify(roleFormData)
      });

      if (response.ok) {
        setShowRoleModal(false);
        setEditingRole(null);
        fetchData();
      } else {
        const data = await response.json();
        setError(data.error || 'Error al procesar la solicitud');
      }
    } catch (err) {
      setError('Error de conexión');
    }
  };

  const handleRoleDelete = async (id: number) => {
    if (confirm('¿Estás seguro de eliminar este rol? Solo podrás hacerlo si no hay usuarios asignados.')) {
      try {
        const response = await fetchWithAuth(`/api/roles/${id}`, { method: 'DELETE' });
        if (response.ok) {
          fetchData();
        } else {
          const data = await response.json();
          alert(data.error || 'Error al eliminar');
        }
      } catch (err) {
        console.error('Error deleting role:', err);
      }
    }
  };

  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.username.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const PermissionToggle = ({ label, field }: { label: string, field: keyof Role }) => (
    <div className="flex items-center justify-between rounded-xl border border-white/5 bg-white/5 p-3">
      <span className="text-xs font-medium text-white/70">{label}</span>
      <button
        type="button"
        onClick={() => setRoleFormData({ ...roleFormData, [field]: roleFormData[field] === 1 ? 0 : 1 })}
        className={cn(
          "flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none",
          roleFormData[field] === 1 ? "bg-blue-600" : "bg-white/10"
        )}
      >
        <div className={cn(
          "h-4 w-4 rounded-full bg-white transition-transform",
          roleFormData[field] === 1 ? "translate-x-6" : "translate-x-1"
        )} />
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Sub Tabs */}
      <div className="flex border-b border-white/5">
        <button
          onClick={() => setActiveSubTab('users')}
          className={cn(
            "px-6 py-3 text-sm font-bold transition-all border-b-2",
            activeSubTab === 'users' ? "border-blue-500 text-blue-400" : "border-transparent text-white/40 hover:text-white"
          )}
        >
          Usuarios
        </button>
        <button
          onClick={() => setActiveSubTab('roles')}
          className={cn(
            "px-6 py-3 text-sm font-bold transition-all border-b-2",
            activeSubTab === 'roles' ? "border-blue-500 text-blue-400" : "border-transparent text-white/40 hover:text-white"
          )}
        >
          Roles y Permisos
        </button>
      </div>

      {activeSubTab === 'users' ? (
        <>
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
              <input 
                type="text"
                placeholder="Buscar usuarios..."
                className="w-full rounded-xl border border-white/10 bg-white/5 py-2 pl-10 pr-4 text-sm text-white outline-none focus:ring-2 focus:ring-blue-500"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
            </div>

            <button
              onClick={() => {
                setEditingUser(null);
                setUserFormData({ username: '', password: '', name: '', role_id: roles[0]?.id.toString() || '' });
                setShowUserModal(true);
              }}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition-all hover:bg-blue-500"
            >
              <UserPlus className="h-4 w-4" />
              Nuevo Usuario
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {loading ? (
              <div className="col-span-full py-12 text-center text-white/40">Cargando usuarios...</div>
            ) : filteredUsers.length === 0 ? (
              <div className="col-span-full py-12 text-center text-white/40">No se encontraron usuarios</div>
            ) : (
              filteredUsers.map(u => (
                <div 
                  key={u.id}
                  className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-5 transition-all hover:bg-white/10"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-500/10 text-blue-400">
                        <UserIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <h4 className="font-bold text-white">{u.name}</h4>
                        <p className="text-xs text-white/40">@{u.username}</p>
                      </div>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => {
                          setEditingUser(u);
                          setUserFormData({ username: u.username, password: '', name: u.name, role_id: u.role_id.toString() });
                          setShowUserModal(true);
                        }}
                        className="p-1.5 hover:bg-white/10 rounded-lg text-white/60 hover:text-white"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button 
                        onClick={() => handleUserDelete(u.id)}
                        className="p-1.5 hover:bg-red-500/10 rounded-lg text-white/60 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <span className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                      u.role === 'Dirección' ? "bg-purple-500/10 text-purple-400" :
                      u.role === 'Administrativo' ? "bg-blue-500/10 text-blue-400" :
                      "bg-emerald-500/10 text-emerald-400"
                    )}>
                      {u.role}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        <>
          <div className="flex justify-end">
            <button
              onClick={() => {
                setEditingRole(null);
                setRoleFormData({
                  name: '',
                  description: '',
                  can_manage_users: 0,
                  can_manage_teachers: 0,
                  can_manage_courses: 0,
                  can_manage_rooms: 0,
                  can_manage_schedule: 0,
                  can_manage_licenses: 0,
                  can_view_reports: 1
                });
                setShowRoleModal(true);
              }}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition-all hover:bg-blue-500"
            >
              <Plus className="h-4 w-4" />
              Nuevo Rol
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {loading ? (
              <div className="col-span-full py-12 text-center text-white/40">Cargando roles...</div>
            ) : roles.map(r => (
              <div 
                key={r.id}
                className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-5 transition-all hover:bg-white/10"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-purple-500/10 text-purple-400">
                      <Shield className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-white">{r.name}</h4>
                      <p className="text-xs text-white/40">{r.description || 'Sin descripción'}</p>
                    </div>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={() => {
                        setEditingRole(r);
                        setRoleFormData(r);
                        setShowRoleModal(true);
                      }}
                      className="p-1.5 hover:bg-white/10 rounded-lg text-white/60 hover:text-white"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button 
                      onClick={() => handleRoleDelete(r.id)}
                      className="p-1.5 hover:bg-red-500/10 rounded-lg text-white/60 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="flex items-center gap-2 text-[10px] text-white/40">
                    {r.can_manage_schedule ? <Check className="h-3 w-3 text-emerald-400" /> : <X className="h-3 w-3 text-red-400" />}
                    Horarios
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-white/40">
                    {r.can_manage_users ? <Check className="h-3 w-3 text-emerald-400" /> : <X className="h-3 w-3 text-red-400" />}
                    Usuarios
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-white/40">
                    {r.can_manage_teachers ? <Check className="h-3 w-3 text-emerald-400" /> : <X className="h-3 w-3 text-red-400" />}
                    Docentes
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-white/40">
                    {r.can_view_reports ? <Check className="h-3 w-3 text-emerald-400" /> : <X className="h-3 w-3 text-red-400" />}
                    Reportes
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* User Modal */}
      <CustomModal
        isOpen={showUserModal}
        onClose={() => setShowUserModal(false)}
        title={editingUser ? 'Editar Usuario' : 'Nuevo Usuario'}
        type="custom"
      >
        <form onSubmit={handleUserSubmit} className="space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-red-500/10 p-3 text-xs text-red-400">
              <AlertCircle className="h-4 w-4" />
              {error}
            </div>
          )}

          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-white/40">Nombre Completo</label>
            <input 
              required
              type="text"
              className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-white outline-none focus:ring-2 focus:ring-blue-500"
              value={userFormData.name}
              onChange={e => setUserFormData({ ...userFormData, name: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-white/40">Nombre de Usuario</label>
            <input 
              required
              type="text"
              className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-white outline-none focus:ring-2 focus:ring-blue-500"
              value={userFormData.username}
              onChange={e => setUserFormData({ ...userFormData, username: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-white/40">
              {editingUser ? 'Contraseña (dejar en blanco para no cambiar)' : 'Contraseña'}
            </label>
            <div className="relative">
              <Key className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
              <input 
                required={!editingUser}
                type="password"
                className="w-full rounded-xl border border-white/10 bg-white/5 py-3 pl-10 pr-4 text-sm text-white outline-none focus:ring-2 focus:ring-blue-500"
                value={userFormData.password}
                onChange={e => setUserFormData({ ...userFormData, password: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-white/40">Rol</label>
            <div className="relative">
              <Shield className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
              <select 
                required
                className="w-full appearance-none rounded-xl border border-white/10 bg-white/5 py-3 pl-10 pr-4 text-sm text-white outline-none focus:ring-2 focus:ring-blue-500"
                value={userFormData.role_id}
                onChange={e => setUserFormData({ ...userFormData, role_id: e.target.value })}
              >
                <option value="" className="bg-[#1a1a1a]">Seleccionar rol...</option>
                {roles.map(r => (
                  <option key={r.id} value={r.id} className="bg-[#1a1a1a]">{r.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button 
              type="button"
              onClick={() => setShowUserModal(false)}
              className="flex-1 rounded-xl border border-white/10 bg-white/5 py-3 text-sm font-bold text-white hover:bg-white/10"
            >
              Cancelar
            </button>
            <button 
              type="submit"
              className="flex-1 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500"
            >
              {editingUser ? 'Guardar Cambios' : 'Crear Usuario'}
            </button>
          </div>
        </form>
      </CustomModal>

      {/* Role Modal */}
      <CustomModal
        isOpen={showRoleModal}
        onClose={() => setShowRoleModal(false)}
        title={editingRole ? 'Editar Rol' : 'Nuevo Rol'}
        type="custom"
      >
        <form onSubmit={handleRoleSubmit} className="space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-red-500/10 p-3 text-xs text-red-400">
              <AlertCircle className="h-4 w-4" />
              {error}
            </div>
          )}

          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-white/40">Nombre del Rol</label>
            <input 
              required
              type="text"
              className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-white outline-none focus:ring-2 focus:ring-blue-500"
              value={roleFormData.name}
              onChange={e => setRoleFormData({ ...roleFormData, name: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-white/40">Descripción</label>
            <textarea 
              className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-white outline-none focus:ring-2 focus:ring-blue-500"
              value={roleFormData.description}
              onChange={e => setRoleFormData({ ...roleFormData, description: e.target.value })}
            />
          </div>

          <div className="space-y-3">
            <label className="text-xs font-bold uppercase tracking-widest text-white/40">Permisos</label>
            <div className="grid gap-2 sm:grid-cols-2">
              <PermissionToggle label="Gestionar Usuarios" field="can_manage_users" />
              <PermissionToggle label="Gestionar Docentes" field="can_manage_teachers" />
              <PermissionToggle label="Gestionar Cursos" field="can_manage_courses" />
              <PermissionToggle label="Gestionar Aulas" field="can_manage_rooms" />
              <PermissionToggle label="Gestionar Horarios" field="can_manage_schedule" />
              <PermissionToggle label="Gestionar Licencias" field="can_manage_licenses" />
              <PermissionToggle label="Ver Reportes" field="can_view_reports" />
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button 
              type="button"
              onClick={() => setShowRoleModal(false)}
              className="flex-1 rounded-xl border border-white/10 bg-white/5 py-3 text-sm font-bold text-white hover:bg-white/10"
            >
              Cancelar
            </button>
            <button 
              type="submit"
              className="flex-1 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500"
            >
              {editingRole ? 'Guardar Cambios' : 'Crear Rol'}
            </button>
          </div>
        </form>
      </CustomModal>
    </div>
  );
};
