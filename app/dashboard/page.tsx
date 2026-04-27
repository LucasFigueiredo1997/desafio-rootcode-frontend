'use client';

import { API_URL } from '@/lib/api';
import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  DndContext, DragEndEvent, DragOverlay, DragStartEvent,
  PointerSensor, useSensor, useSensors,
} from '@dnd-kit/core';
import { useDroppable } from '@dnd-kit/core';
import { useDraggable } from '@dnd-kit/core';

type Task = {
  id: number;
  title: string;
  description: string;
  status: 'pendente' | 'em_andamento' | 'em_revisao' | 'concluido';
  difficulty: 'facil' | 'medio' | 'dificil';
  due_date: string;
  assigned_to: number | null;
  team_id: number | null;
  reviewer_id: number | null;
  documentation_url: string | null;
  completed_at: string | null;
  deleted_at?: string | null;
};

type Comment = {
  id: number;
  content: string;
  created_at: string;
  user: { id: number; name: string; role: string };
};

type Attachment = {
  id: number;
  filename: string;
  path: string;
  mime_type: string;
  size: number;
  created_at: string;
  user: { id: number; name: string };
};

type Usuario = { id: number; name: string; email: string; role: string; avatar?: string | null };
type Gestor = { id: number; name: string; email: string };
type Time = { id: number; name: string };
type Client = { id: number; name: string; type: string; segment: string; };

function normalizeDate(date: string): string { return date.split('T')[0]; }

function formatDate(date: string): string {
  const [year, month, day] = normalizeDate(date).split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('pt-BR');
}

function getDueDateColor(due_date: string): string {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const [year, month, day] = normalizeDate(due_date).split('-').map(Number);
  const due = new Date(year, month - 1, day);
  const diff = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diff <= 0) return 'bg-red-500';
  if (diff <= 3) return 'bg-yellow-400';
  return 'bg-blue-500';
}

function sortByDueDate(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => normalizeDate(a.due_date).localeCompare(normalizeDate(b.due_date)));
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function Avatar({ user }: { user: Usuario | undefined }) {
  if (!user) return null;
  return (
    <div className="flex items-center gap-1.5 mt-1">
      <div className="w-5 h-5 rounded-full overflow-hidden bg-gray-200 flex items-center justify-center flex-shrink-0">
        {user.avatar ? (
          <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
        ) : (
          <span className="text-xs font-bold text-gray-500">{user.name.charAt(0).toUpperCase()}</span>
        )}
      </div>
      <span className="text-xs text-gray-500">{user.name}</span>
    </div>
  );
}

function DashboardMetricas({ tasks }: { tasks: Task[] }) {
  const now = new Date();
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  startOfWeek.setHours(0, 0, 0, 0);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const concluidas = tasks.filter(t => t.status === 'concluido');
  const semana = concluidas.filter(t => t.completed_at && new Date(t.completed_at) >= startOfWeek).length;
  const mes = concluidas.filter(t => t.completed_at && new Date(t.completed_at) >= startOfMonth).length;
  const ano = concluidas.filter(t => t.completed_at && new Date(t.completed_at) >= startOfYear).length;
  const maxEntregas = Math.max(semana, mes, ano) || 1;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-end justify-center gap-12 h-48 pt-4">
        {[
          { label: 'Esta Semana', valor: semana, bg: 'bg-blue-500' },
          { label: 'Este Mês', valor: mes, bg: 'bg-green-500' },
          { label: 'Este Ano', valor: ano, bg: 'bg-yellow-500' },
        ].map((b, i) => (
          <div key={i} className="flex flex-col items-center gap-2">
            <span className="text-xl font-bold text-gray-800">{b.valor}</span>
            <div className="w-20 bg-gray-100 rounded-t-xl flex items-end" style={{ height: '150px' }}>
              <div className={`w-full rounded-t-xl transition-all duration-500 ${b.bg}`}
                style={{ height: `${(b.valor / maxEntregas) * 100}%`, minHeight: b.valor > 0 ? '8px' : '0' }} />
            </div>
            <span className="text-sm text-gray-500">{b.label}</span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-blue-50 rounded-2xl p-5 text-center"><p className="text-4xl font-bold text-blue-600">{semana}</p><p className="text-sm text-blue-500 mt-2">Esta Semana</p></div>
        <div className="bg-green-50 rounded-2xl p-5 text-center"><p className="text-4xl font-bold text-green-600">{mes}</p><p className="text-sm text-green-500 mt-2">Este Mês</p></div>
        <div className="bg-yellow-50 rounded-2xl p-5 text-center"><p className="text-4xl font-bold text-yellow-600">{ano}</p><p className="text-sm text-yellow-500 mt-2">Este Ano</p></div>
      </div>
      <div className="bg-gray-50 rounded-2xl p-4 text-center">
        <p className="text-sm text-gray-500">Total concluídas: <strong className="text-gray-800">{concluidas.length}</strong> de <strong className="text-gray-800">{tasks.length}</strong></p>
      </div>
    </div>
  );
}

function TasksAtivas({ tasks }: { tasks: Task[] }) {
  const ativas = tasks.filter(t => t.status !== 'concluido');
  const pd = {
    facil: ativas.filter(t => t.difficulty === 'facil').length,
    medio: ativas.filter(t => t.difficulty === 'medio').length,
    dificil: ativas.filter(t => t.difficulty === 'dificil').length,
  };
  const totalDificuldade = pd.facil + pd.medio + pd.dificil || 1;
  const cx = 100, cy = 100, r = 65;
  const circunferencia = 2 * Math.PI * r;
  const fatias = [
    { label: 'Fácil', valor: pd.facil, cor: '#10b981' },
    { label: 'Médio', valor: pd.medio, cor: '#f59e0b' },
    { label: 'Difícil', valor: pd.dificil, cor: '#ef4444' },
  ];
  let offsetAcumulado = 0;

  return (
    <div className="flex flex-col md:flex-row items-center gap-8">
      <svg width="160" height="160" viewBox="0 0 200 200">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#e5e7eb" strokeWidth="16" />
        {fatias.map((fatia, i) => {
          const pct = fatia.valor / totalDificuldade;
          const dash = pct * circunferencia;
          const gap = circunferencia - dash;
          const offset = -(offsetAcumulado / 360) * circunferencia;
          offsetAcumulado += pct * 360;
          return <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={fatia.cor} strokeWidth="16"
            strokeDasharray={`${dash} ${gap}`} strokeDashoffset={offset} strokeLinecap="butt"
            style={{ transform: 'rotate(-90deg)', transformOrigin: '100px 100px' }} />;
        })}
        <text x={cx} y={cy - 8} textAnchor="middle" fontSize="24" fontWeight="bold" fill="#1f2937">{pd.facil + pd.medio + pd.dificil}</text>
        <text x={cx} y={cy + 12} textAnchor="middle" fontSize="11" fill="#6b7280">ativas</text>
      </svg>
      <div className="grid grid-cols-3 gap-4 flex-1 w-full">
        <div className="bg-green-50 rounded-2xl p-4 text-center"><p className="text-3xl font-bold text-green-600">{pd.facil}</p><p className="text-sm text-green-500 mt-1">Fáceis</p></div>
        <div className="bg-yellow-50 rounded-2xl p-4 text-center"><p className="text-3xl font-bold text-yellow-600">{pd.medio}</p><p className="text-sm text-yellow-500 mt-1">Médias</p></div>
        <div className="bg-red-50 rounded-2xl p-4 text-center"><p className="text-3xl font-bold text-red-600">{pd.dificil}</p><p className="text-sm text-red-500 mt-1">Difíceis</p></div>
      </div>
    </div>
  );
}

const today = new Date().toISOString().split('T')[0];

function TaskCard({ task, onClick, difficultyColor, usuarios }: {
  task: Task; onClick: () => void; difficultyColor: Record<string, string>; usuarios: Usuario[];
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, opacity: isDragging ? 0.4 : 1 } : undefined;
  const responsavel = usuarios.find(u => u.id === task.assigned_to);

  return (
    <div ref={setNodeRef} style={style} {...attributes} className="rounded-lg border border-gray-200 p-3 bg-white hover:shadow-md transition flex flex-col gap-2">
      <div {...listeners} className="flex items-center gap-2 cursor-grab active:cursor-grabbing">
        <div className={`w-3 h-3 rounded-sm flex-shrink-0 ${getDueDateColor(task.due_date)}`} />
        <p className={`font-medium text-sm text-gray-800 ${task.status === 'concluido' ? 'line-through' : ''}`}>{task.title}</p>
      </div>
      <div onClick={onClick} className="cursor-pointer flex flex-col gap-1">
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium w-fit ${difficultyColor[task.difficulty]}`}>{task.difficulty}</span>
        <p className="text-xs text-gray-400">Prazo: {formatDate(task.due_date)}</p>
        {responsavel && <Avatar user={responsavel} />}
      </div>
    </div>
  );
}

function KanbanColumn({ col, tasks, onTaskClick, difficultyColor, columnHeaderColor, usuarios }: {
  col: { key: Task['status']; label: string }; tasks: Task[];
  onTaskClick: (task: Task) => void; difficultyColor: Record<string, string>;
  columnHeaderColor: Record<string, string>; usuarios: Usuario[];
}) {
  const { setNodeRef, isOver } = useDroppable({ id: col.key });
  return (
    <div ref={setNodeRef} className={`bg-white rounded-xl shadow p-4 border-t-4 ${columnHeaderColor[col.key]} transition ${isOver ? 'ring-2 ring-blue-400' : ''}`}>
      <h3 className="font-semibold text-gray-700 mb-4 text-sm">
        {col.label}
        <span className="ml-2 text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">{tasks.length}</span>
      </h3>
      <div className="flex flex-col gap-3 min-h-[100px]">
        {tasks.map(task => <TaskCard key={task.id} task={task} onClick={() => onTaskClick(task)} difficultyColor={difficultyColor} usuarios={usuarios} />)}
        {tasks.length === 0 && <p className="text-xs text-gray-400 text-center py-4">Nenhuma tarefa</p>}
      </div>
    </div>
  );
}

const segmentLabel: Record<string, string> = {
  corporativo: '💼 Corporativo', lazer: '🏖️ Lazer', grupos: '👥 Grupos',
  lua_de_mel: '💍 Lua de Mel', aventura: '🧗 Aventura', cruzeiros: '🚢 Cruzeiros',
};

export default function DashboardPage() {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [tasksLixeira, setTasksLixeira] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [navTab, setNavTab] = useState<'dashboard' | 'concluidas' | 'clientes' | 'lixeira'>('dashboard');
  const [dashTab, setDashTab] = useState<'entregas' | 'ativas'>('entregas');
  const [showModal, setShowModal] = useState(false);
  const [showClientModal, setShowClientModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [activeTab, setActiveTab] = useState<'detalhes' | 'comentarios' | 'anexos'>('detalhes');
  const [editMode, setEditMode] = useState(false);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [user, setUser] = useState<{ id: number; name: string; role: string } | null>(null);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [gestores, setGestores] = useState<Gestor[]>([]);
  const [times, setTimes] = useState<Time[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [newTask, setNewTask] = useState({
    title: '', description: '', difficulty: 'medio',
    due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    assigned_to: '', team_id: '', reviewer_id: '', documentation_url: '', client_id: '',
  });

  const [editTask, setEditTask] = useState({
    title: '', description: '', difficulty: '', due_date: '',
    assigned_to: '', team_id: '', reviewer_id: '', documentation_url: '', client_id: '',
  });

  const [newClient, setNewClient] = useState({
    name: '', type: 'empresa', email: '', phone: '', document: '', notes: '', segment: 'corporativo',
  });

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    if (!token) { router.push('/login'); return; }
    const parsedUser = userData ? JSON.parse(userData) : null;
    setUser(parsedUser);
    fetchTasks(token);
    fetchUsuarios(token);
    fetchGestores(token);
    fetchTimes(token);
    fetchClients(token);
    if (parsedUser?.role === 'gestor') fetchLixeira(token);
    const interval = setInterval(() => {
      const t = localStorage.getItem('token');
      if (t) {
        fetchTasks(t);
        if (parsedUser?.role === 'gestor') fetchLixeira(t);
      }
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  async function fetchTasks(token: string) {
    try {
      const r = await fetch(`${API_URL}/tasks`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.status === 401) { localStorage.clear(); router.push('/login'); return; }
      setTasks(sortByDueDate(await r.json()));
    } finally { setLoading(false); }
  }

  async function fetchLixeira(token: string) {
    const r = await fetch(`${API_URL}/tasks/lixeira`, { headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) setTasksLixeira(await r.json());
  }

  async function fetchClients(token: string) {
    const r = await fetch(`${API_URL}/clients`, { headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) setClients(await r.json());
  }

  async function fetchUsuarios(token: string) {
    const r = await fetch(`${API_URL}/usuarios`, { headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) setUsuarios(await r.json());
  }

  async function fetchGestores(token: string) {
    const r = await fetch(`${API_URL}/gestores`, { headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) setGestores(await r.json());
  }

  async function fetchTimes(token: string) {
    const r = await fetch(`${API_URL}/times`, { headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) setTimes(await r.json());
  }

  async function fetchComments(taskId: number) {
    const token = localStorage.getItem('token');
    const r = await fetch(`${API_URL}/tasks/${taskId}/comments`, { headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) setComments(await r.json());
  }

  async function fetchAttachments(taskId: number) {
    const token = localStorage.getItem('token');
    const r = await fetch(`${API_URL}/tasks/${taskId}/attachments`, { headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) setAttachments(await r.json());
  }

  function openTaskModal(task: Task) {
    setSelectedTask(task);
    setActiveTab('detalhes');
    setEditMode(false);
    fetchComments(task.id);
    fetchAttachments(task.id);
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    const token = localStorage.getItem('token');
    const r = await fetch(`${API_URL}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(newTask),
    });
    if (r.ok) {
      await fetchTasks(token!);
      setShowModal(false);
      setNewTask({ title: '', description: '', difficulty: 'medio', due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], assigned_to: '', team_id: '', reviewer_id: '', documentation_url: '', client_id: '' });
    }
  }

  async function handleCreateClient(e: React.FormEvent) {
    e.preventDefault();
    const token = localStorage.getItem('token');
    const r = await fetch(`${API_URL}/clients`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(newClient),
    });
    if (r.ok) {
      await fetchClients(token!);
      setShowClientModal(false);
      setNewClient({ name: '', type: 'empresa', email: '', phone: '', document: '', notes: '', segment: 'corporativo' });
    }
  }

  async function handleEditTask(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTask) return;
    const token = localStorage.getItem('token');
    const r = await fetch(`${API_URL}/tasks/${selectedTask.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(editTask),
    });
    if (r.ok) {
      await fetchTasks(token!);
      setSelectedTask(prev => prev ? {
        ...prev, title: editTask.title, description: editTask.description,
        difficulty: editTask.difficulty as Task['difficulty'], due_date: editTask.due_date,
        assigned_to: editTask.assigned_to ? Number(editTask.assigned_to) : null,
        team_id: editTask.team_id ? Number(editTask.team_id) : null,
        reviewer_id: editTask.reviewer_id ? Number(editTask.reviewer_id) : null,
        documentation_url: editTask.documentation_url || null,
      } : null);
      setEditMode(false);
    }
  }

  function openEditMode(task: Task) {
    setEditTask({
      title: task.title, description: task.description ?? '', difficulty: task.difficulty,
      due_date: normalizeDate(task.due_date), assigned_to: task.assigned_to?.toString() ?? '',
      team_id: task.team_id?.toString() ?? '', reviewer_id: task.reviewer_id?.toString() ?? '',
      documentation_url: task.documentation_url ?? '', client_id: '',
    });
    setEditMode(true);
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTask || !newComment.trim()) return;
    const token = localStorage.getItem('token');
    const r = await fetch(`${API_URL}/tasks/${selectedTask.id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ content: newComment }),
    });
    if (r.ok) { setComments([...comments, await r.json()]); setNewComment(''); }
  }

  async function handleDeleteComment(commentId: number) {
    const token = localStorage.getItem('token');
    const r = await fetch(`${API_URL}/comments/${commentId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) setComments(comments.filter(c => c.id !== commentId));
  }

  async function handleUploadFile(e: React.ChangeEvent<HTMLInputElement>) {
    if (!selectedTask || !e.target.files?.[0]) return;
    setUploadingFile(true);
    const token = localStorage.getItem('token');
    const formData = new FormData();
    formData.append('file', e.target.files[0]);
    const r = await fetch(`${API_URL}/tasks/${selectedTask.id}/attachments`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: formData,
    });
    if (r.ok) setAttachments([...attachments, await r.json()]);
    setUploadingFile(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleDeleteAttachment(attachmentId: number) {
    const token = localStorage.getItem('token');
    const r = await fetch(`${API_URL}/attachments/${attachmentId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) setAttachments(attachments.filter(a => a.id !== attachmentId));
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveTask(null);
    if (!over) return;
    const taskId = Number(active.id);
    const newStatus = over.id as Task['status'];
    const task = tasks.find(t => t.id === taskId);
    if (!task || task.status === newStatus) return;
    if (!canEdit(task)) return;
    const token = localStorage.getItem('token');
    const r = await fetch(`${API_URL}/tasks/${taskId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status: newStatus }),
    });
    if (r.ok) await fetchTasks(token!);
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveTask(tasks.find(t => t.id === Number(event.active.id)) ?? null);
  }

  async function handleDelete(id: number) {
    const token = localStorage.getItem('token');
    const r = await fetch(`${API_URL}/tasks/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) { await fetchTasks(token!); await fetchLixeira(token!); setSelectedTask(null); }
  }

  async function handleRestaurar(id: number) {
    const token = localStorage.getItem('token');
    const r = await fetch(`${API_URL}/tasks/${id}/restaurar`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}` },
    });
    if (r.ok) { await fetchTasks(token!); await fetchLixeira(token!); }
  }

  function handleLogout() { localStorage.clear(); router.push('/login'); }
  function getUsuarioName(id: number | null) { return usuarios.find(u => u.id === id)?.name ?? '—'; }
  function getGestorName(id: number | null) { return gestores.find(g => g.id === id)?.name ?? '—'; }
  function getTimeName(id: number | null) { return times.find(t => t.id === id)?.name ?? '—'; }
  function getClientName(id: number | null) { return clients.find(c => c.id === id)?.name ?? '—'; }

  const canEdit = (task: Task) => {
    if (!user) return false;
    if (user.role === 'gestor') return true;
    return task.assigned_to === user.id;
  };
  const canDelete = () => user?.role === 'gestor';
  const canCreate = () => user?.role === 'gestor';

  const statusLabel: Record<string, string> = { pendente: 'Pendente', em_andamento: 'Em Andamento', em_revisao: 'Em Revisão', concluido: 'Concluído' };
  const statusColor: Record<string, string> = { pendente: 'bg-gray-100 text-gray-600', em_andamento: 'bg-blue-100 text-blue-700', em_revisao: 'bg-yellow-100 text-yellow-700', concluido: 'bg-green-100 text-green-700' };
  const difficultyColor: Record<string, string> = { facil: 'bg-green-100 text-green-700', medio: 'bg-yellow-100 text-yellow-700', dificil: 'bg-red-100 text-red-700' };
  const columnHeaderColor: Record<string, string> = { pendente: 'border-gray-400', em_andamento: 'border-blue-400', em_revisao: 'border-yellow-400', concluido: 'border-green-400' };
  const columns: { key: Task['status']; label: string }[] = [
    { key: 'pendente', label: 'Pendente' }, { key: 'em_andamento', label: 'Em Andamento' },
    { key: 'em_revisao', label: 'Em Revisão' }, { key: 'concluido', label: 'Concluído' },
  ];
  const inputClass = "w-full border border-gray-300 rounded-lg px-4 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500";
  const labelClass = "block text-sm font-medium text-gray-700 mb-1";
  const tasksConcluidas = tasks.filter(t => t.status === 'concluido');

  const navTabs = [
    { key: 'dashboard', label: '📊 Dashboard Principal', redirect: null },
    { key: 'minhas', label: '📋 Minhas Tarefas', redirect: `/colaboradores/${user?.id}` },
    { key: 'concluidas', label: `✅ Concluídas (${tasksConcluidas.length})`, redirect: null },
    { key: 'clientes', label: '🏢 Visão por Cliente', redirect: null },
    ...(user?.role === 'gestor' ? [{ key: 'lixeira', label: `🗑️ Lixeira (${tasksLixeira.length})`, redirect: null }] : []),
  ];

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-white shadow px-6 py-4 flex justify-between items-center">
        <div>
          <h1 className="text-xl font-bold text-gray-800">Gerenciador de Tarefas</h1>
          {user && <p className="text-sm text-gray-500">Olá, {user.name} · <span className="capitalize">{user.role}</span></p>}
        </div>
        <div className="flex items-center gap-4">
          <button onClick={() => router.push(`/colaboradores/${user?.id}`)} className="text-sm text-blue-600 hover:text-blue-800 font-medium">Meu Perfil</button>
          {user?.role === 'gestor' && (
            <button onClick={() => router.push('/login?tab=register')} className="text-sm text-purple-600 hover:text-purple-800 font-medium" title="Cadastrar novo usuário">
              👤 Novo Usuário
            </button>
          )}
          <button onClick={handleLogout} className="text-sm text-red-500 hover:text-red-700 font-medium">Sair</button>
        </div>
      </header>

      {/* Nav principal */}
      <div className="bg-white border-b px-6">
        <div className="max-w-screen-xl mx-auto flex">
          {navTabs.map(tab => (
            <button key={tab.key}
              onClick={() => tab.redirect ? router.push(tab.redirect) : setNavTab(tab.key as typeof navTab)}
              className={`py-3 px-5 text-sm font-medium border-b-2 transition ${navTab === tab.key && !tab.redirect ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <main className="px-4 py-6 max-w-screen-xl mx-auto">
        {canCreate() && navTab !== 'clientes' && navTab !== 'lixeira' && (
          <div className="flex justify-end mb-4">
            <button onClick={() => setShowModal(true)} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition">+ Nova Tarefa</button>
          </div>
        )}

        {loading ? <p className="text-gray-500 text-center py-12">Carregando tarefas...</p> : (
          <>
            {navTab === 'dashboard' && (
              <>
                <div className="bg-white rounded-2xl shadow mb-6">
                  <div className="flex border-b px-6">
                    {[
                      { key: 'entregas', label: '📈 Entregas Gerais' },
                      { key: 'ativas', label: `⚡ Tasks Ativas (${tasks.filter(t => t.status !== 'concluido').length})` },
                    ].map(tab => (
                      <button key={tab.key} onClick={() => setDashTab(tab.key as typeof dashTab)}
                        className={`py-4 px-5 text-sm font-medium border-b-2 transition ${dashTab === tab.key ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <div className="p-6">
                    {dashTab === 'entregas' && <DashboardMetricas tasks={tasks} />}
                    {dashTab === 'ativas' && <TasksAtivas tasks={tasks} />}
                  </div>
                </div>
                <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    {columns.map(col => (
                      <KanbanColumn key={col.key} col={col} tasks={tasks.filter(t => t.status === col.key)}
                        onTaskClick={openTaskModal} difficultyColor={difficultyColor}
                        columnHeaderColor={columnHeaderColor} usuarios={usuarios} />
                    ))}
                  </div>
                  <DragOverlay>
                    {activeTask && (
                      <div className="rounded-lg border border-gray-200 p-3 bg-white shadow-xl flex flex-col gap-2 opacity-90">
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-sm flex-shrink-0 ${getDueDateColor(activeTask.due_date)}`} />
                          <p className="font-medium text-sm text-gray-800">{activeTask.title}</p>
                        </div>
                        <p className="text-xs text-gray-400">Prazo: {formatDate(activeTask.due_date)}</p>
                      </div>
                    )}
                  </DragOverlay>
                </DndContext>
              </>
            )}

            {navTab === 'clientes' && (
              <div className="flex flex-col gap-4">
                {canCreate() && (
                  <div className="flex justify-end">
                    <button onClick={() => setShowClientModal(true)}
                      className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition">
                      + Novo Cliente
                    </button>
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {clients.map(client => (
                    <div key={client.id} onClick={() => router.push(`/clientes/${client.id}`)}
                      className="bg-white rounded-xl shadow p-5 cursor-pointer hover:shadow-md transition flex items-start gap-4">
                      <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center text-xl flex-shrink-0">
                        {client.type === 'empresa' ? '🏢' : '👤'}
                      </div>
                      <div>
                        <p className="font-semibold text-gray-800">{client.name}</p>
                        <p className="text-xs text-gray-500 mt-1">{segmentLabel[client.segment] ?? client.segment}</p>
                      </div>
                    </div>
                  ))}
                  {clients.length === 0 && <p className="text-gray-400 col-span-3 text-center py-8">Nenhum cliente cadastrado.</p>}
                </div>
              </div>
            )}

            {navTab === 'concluidas' && (
              <div className="flex flex-col gap-3">
                {tasksConcluidas.length === 0 && <p className="text-gray-400 text-center py-12">Nenhuma tarefa concluída ainda.</p>}
                {tasksConcluidas.map(task => (
                  <div key={task.id} onClick={() => openTaskModal(task)}
                    className="bg-white rounded-xl shadow p-4 flex justify-between items-start cursor-pointer hover:shadow-md transition">
                    <div>
                      <p className="font-medium text-gray-800 line-through">{task.title}</p>
                      {task.description && <p className="text-sm text-gray-500 mt-1">{task.description}</p>}
                      <p className="text-xs text-gray-400 mt-1">Prazo: {formatDate(task.due_date)}</p>
                      {task.completed_at && (
                        <p className="text-xs text-green-600 mt-1">
                          ✅ {new Date(task.completed_at).toLocaleDateString('pt-BR')} às {new Date(task.completed_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${difficultyColor[task.difficulty]}`}>{task.difficulty}</span>
                      <Avatar user={usuarios.find(u => u.id === task.assigned_to)} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {navTab === 'lixeira' && (
              <div className="flex flex-col gap-3">
                {tasksLixeira.length === 0 && (
                  <div className="bg-white rounded-2xl shadow p-8 text-center">
                    <p className="text-4xl mb-3">🗑️</p>
                    <p className="text-gray-500">Lixeira vazia! Nenhuma task deletada nas últimas 48hrs.</p>
                  </div>
                )}
                {tasksLixeira.map(task => (
                  <div key={task.id} className="bg-white rounded-xl shadow p-4 flex justify-between items-start">
                    <div>
                      <p className="font-medium text-gray-800 line-through">{task.title}</p>
                      {task.description && <p className="text-sm text-gray-500 mt-1">{task.description}</p>}
                      <p className="text-xs text-gray-400 mt-1">Prazo: {formatDate(task.due_date)}</p>
                      {task.deleted_at && (
                        <p className="text-xs text-red-400 mt-1">
                          🗑️ Deletada em {new Date(task.deleted_at).toLocaleDateString('pt-BR')} às {new Date(task.deleted_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${difficultyColor[task.difficulty]}`}>{task.difficulty}</span>
                      <button onClick={() => handleRestaurar(task.id)}
                        className="text-xs bg-green-100 text-green-700 px-3 py-1 rounded-lg hover:bg-green-200 transition font-medium">
                        ↩️ Restaurar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {/* Pop-up de detalhe da tarefa */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => { setSelectedTask(null); setEditMode(false); }} />
          <div className="relative z-50 bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-start p-6 border-b">
              <div className="flex-1">
                <h2 className="text-lg font-bold text-gray-800">{selectedTask.title}</h2>
                <div className="flex gap-2 mt-2 flex-wrap">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor[selectedTask.status]}`}>{statusLabel[selectedTask.status]}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${difficultyColor[selectedTask.difficulty]}`}>{selectedTask.difficulty}</span>
                </div>
              </div>
              <button onClick={() => { setSelectedTask(null); setEditMode(false); }} className="text-gray-400 hover:text-gray-600 text-xl font-bold ml-4">✕</button>
            </div>

            {!editMode && (
              <div className="flex border-b px-6">
                {(['detalhes', 'comentarios', 'anexos'] as const).map(tab => (
                  <button key={tab} onClick={() => setActiveTab(tab)}
                    className={`py-3 px-4 text-sm font-medium border-b-2 transition ${activeTab === tab ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
                    {tab === 'detalhes' ? 'Detalhes' : tab === 'comentarios' ? `Comentários (${comments.length})` : `Anexos (${attachments.length})`}
                  </button>
                ))}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-6">
              {editMode ? (
                <form onSubmit={handleEditTask} className="flex flex-col gap-4">
                  <div><label className={labelClass}>Título</label><input type="text" value={editTask.title} onChange={e => setEditTask({ ...editTask, title: e.target.value })} className={inputClass} required /></div>
                  <div><label className={labelClass}>Descrição</label><textarea value={editTask.description} onChange={e => setEditTask({ ...editTask, description: e.target.value })} className={inputClass} rows={3} /></div>
                  <div><label className={labelClass}>Dificuldade</label>
                    <select value={editTask.difficulty} onChange={e => setEditTask({ ...editTask, difficulty: e.target.value })} className={inputClass}>
                      <option value="facil">Fácil</option><option value="medio">Médio</option><option value="dificil">Difícil</option>
                    </select>
                  </div>
                  <div><label className={labelClass}>Cliente</label>
                    <select value={editTask.client_id} onChange={e => setEditTask({ ...editTask, client_id: e.target.value })} className={inputClass}>
                      <option value="">Sem cliente</option>
                      {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div><label className={labelClass}>Responsável</label>
                    <select value={editTask.assigned_to} onChange={e => setEditTask({ ...editTask, assigned_to: e.target.value })} className={inputClass}>
                      <option value="">Sem responsável</option>
                      {usuarios.map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
                    </select>
                  </div>
                  <div><label className={labelClass}>Revisor</label>
                    <select value={editTask.reviewer_id} onChange={e => setEditTask({ ...editTask, reviewer_id: e.target.value })} className={inputClass}>
                      <option value="">Sem revisor</option>{gestores.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                    </select>
                  </div>
                  <div><label className={labelClass}>Time</label>
                    <select value={editTask.team_id} onChange={e => setEditTask({ ...editTask, team_id: e.target.value })} className={inputClass}>
                      <option value="">Sem time</option>{times.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </div>
                  <div><label className={labelClass}>Documentação</label><input type="url" placeholder="https://..." value={editTask.documentation_url} onChange={e => setEditTask({ ...editTask, documentation_url: e.target.value })} className={inputClass} /></div>
                  <div><label className={labelClass}>Prazo</label><input type="date" value={editTask.due_date} min={today} onChange={e => setEditTask({ ...editTask, due_date: e.target.value })} className={inputClass} /></div>
                  <div className="flex gap-3 justify-end pt-2">
                    <button type="button" onClick={() => setEditMode(false)} className="text-sm text-gray-500 hover:text-gray-700">Cancelar</button>
                    <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition">Salvar</button>
                  </div>
                </form>
              ) : activeTab === 'detalhes' ? (
                <div className="flex flex-col gap-4">
                  {selectedTask.description && <div><p className="text-xs font-medium text-gray-500 mb-1">Descrição</p><p className="text-sm text-gray-700">{selectedTask.description}</p></div>}
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div><p className="text-xs font-medium text-gray-500 mb-1">Cliente</p><p className="text-gray-800">{getClientName((selectedTask as any).client_id)}</p></div>
                    <div><p className="text-xs font-medium text-gray-500 mb-1">Responsável</p><p className="text-gray-800">{getUsuarioName(selectedTask.assigned_to)}</p></div>
                    <div><p className="text-xs font-medium text-gray-500 mb-1">Revisor</p><p className="text-gray-800">{getGestorName(selectedTask.reviewer_id)}</p></div>
                    <div><p className="text-xs font-medium text-gray-500 mb-1">Time</p><p className="text-gray-800">{getTimeName(selectedTask.team_id)}</p></div>
                    <div><p className="text-xs font-medium text-gray-500 mb-1">Prazo</p><p className="text-gray-800">{formatDate(selectedTask.due_date)}</p></div>
                    {selectedTask.completed_at && (
                      <div className="col-span-2">
                        <p className="text-xs font-medium text-gray-500 mb-1">Concluída em</p>
                        <p className="text-gray-800">{new Date(selectedTask.completed_at).toLocaleDateString('pt-BR')} às {new Date(selectedTask.completed_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p>
                      </div>
                    )}
                  </div>
                  {selectedTask.documentation_url && (
                    <div><p className="text-xs font-medium text-gray-500 mb-1">Documentação</p>
                      <a href={selectedTask.documentation_url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-500 hover:underline">📄 Ver documentação</a>
                    </div>
                  )}
                </div>
              ) : activeTab === 'comentarios' ? (
                <div className="flex flex-col gap-4">
                  {comments.length === 0 && <p className="text-sm text-gray-400 text-center py-4">Nenhum comentário ainda.</p>}
                  {comments.map(comment => (
                    <div key={comment.id} className="bg-gray-50 rounded-lg p-3">
                      <div className="flex justify-between items-start mb-1">
                        <div>
                          <span className="text-sm font-medium text-gray-800">{comment.user.name}</span>
                          <span className="text-xs text-gray-400 ml-2">{new Date(comment.created_at).toLocaleDateString('pt-BR')}</span>
                        </div>
                        {user?.id === comment.user.id && (
                          <button onClick={() => handleDeleteComment(comment.id)} className="text-xs text-red-400 hover:text-red-600">Excluir</button>
                        )}
                      </div>
                      <p className="text-sm text-gray-700">{comment.content}</p>
                    </div>
                  ))}
                  <form onSubmit={handleAddComment} className="flex gap-2 mt-2">
                    <input type="text" value={newComment} onChange={e => setNewComment(e.target.value)} placeholder="Adicionar comentário..." className={`${inputClass} flex-1`} />
                    <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition">Enviar</button>
                  </form>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {attachments.length === 0 && <p className="text-sm text-gray-400 text-center py-4">Nenhum anexo ainda.</p>}
                  {attachments.map(att => (
                    <div key={att.id} className="flex items-center justify-between bg-gray-50 rounded-lg p-3">
                      <div>
                        <p className="text-sm font-medium text-gray-800">{att.filename}</p>
                        <p className="text-xs text-gray-400">{formatFileSize(att.size)} · {att.user.name}</p>
                      </div>
                      <div className="flex gap-2">
                        <a href={`http://127.0.0.1:8000/storage/${att.path}`} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-500 hover:underline">Download</a>
                        {user?.id === att.user.id && (
                          <button onClick={() => handleDeleteAttachment(att.id)} className="text-xs text-red-400 hover:text-red-600">Excluir</button>
                        )}
                      </div>
                    </div>
                  ))}
                  <div className="mt-2">
                    <input ref={fileInputRef} type="file" onChange={handleUploadFile} className="hidden" />
                    <button onClick={() => fileInputRef.current?.click()} disabled={uploadingFile}
                      className="w-full border-2 border-dashed border-gray-300 rounded-lg py-4 text-sm text-gray-500 hover:border-blue-400 hover:text-blue-500 transition disabled:opacity-50">
                      {uploadingFile ? 'Enviando...' : '📎 Clique para anexar um arquivo'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {!editMode && (
              <div className="flex gap-3 p-6 border-t">
                {canEdit(selectedTask) && (
                  <button onClick={() => openEditMode(selectedTask)} className="flex-1 bg-gray-100 text-gray-700 py-2 rounded-lg text-sm font-medium hover:bg-gray-200 transition">✏️ Editar</button>
                )}
                {canDelete() && (
                  <button onClick={() => handleDelete(selectedTask.id)} className="flex-1 bg-red-100 text-red-600 py-2 rounded-lg text-sm font-medium hover:bg-red-200 transition">Excluir</button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal nova tarefa */}
      {showModal && canCreate() && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold text-gray-800 mb-4">Nova Tarefa</h2>
            <form onSubmit={handleCreateTask} className="flex flex-col gap-4">
              <div><label className={labelClass}>Título</label><input type="text" placeholder="Título da tarefa" value={newTask.title} onChange={e => setNewTask({ ...newTask, title: e.target.value })} className={inputClass} required /></div>
              <div><label className={labelClass}>Descrição</label><textarea placeholder="Descrição (opcional)" value={newTask.description} onChange={e => setNewTask({ ...newTask, description: e.target.value })} className={inputClass} rows={3} /></div>
              <div><label className={labelClass}>Dificuldade</label>
                <select value={newTask.difficulty} onChange={e => setNewTask({ ...newTask, difficulty: e.target.value })} className={inputClass}>
                  <option value="facil">Fácil</option><option value="medio">Médio</option><option value="dificil">Difícil</option>
                </select>
              </div>
              <div><label className={labelClass}>Cliente</label>
                <select value={newTask.client_id} onChange={e => setNewTask({ ...newTask, client_id: e.target.value })} className={inputClass}>
                  <option value="">Sem cliente</option>
                  {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div><label className={labelClass}>Responsável</label>
                <select value={newTask.assigned_to} onChange={e => setNewTask({ ...newTask, assigned_to: e.target.value })} className={inputClass}>
                  <option value="">Sem responsável</option>
                  {usuarios.map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
                </select>
              </div>
              <div><label className={labelClass}>Revisor</label>
                <select value={newTask.reviewer_id} onChange={e => setNewTask({ ...newTask, reviewer_id: e.target.value })} className={inputClass}>
                  <option value="">Sem revisor</option>{gestores.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </div>
              <div><label className={labelClass}>Time</label>
                <select value={newTask.team_id} onChange={e => setNewTask({ ...newTask, team_id: e.target.value })} className={inputClass}>
                  <option value="">Sem time</option>{times.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div><label className={labelClass}>Documentação (SharePoint, Notion...)</label><input type="url" placeholder="https://..." value={newTask.documentation_url} onChange={e => setNewTask({ ...newTask, documentation_url: e.target.value })} className={inputClass} /></div>
              <div><label className={labelClass}>Prazo</label><input type="date" value={newTask.due_date} min={today} onChange={e => setNewTask({ ...newTask, due_date: e.target.value })} className={inputClass} /></div>
              <div className="flex gap-3 justify-end">
                <button type="button" onClick={() => setShowModal(false)} className="text-sm text-gray-500 hover:text-gray-700">Cancelar</button>
                <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition">Criar Tarefa</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal novo cliente */}
      {showClientModal && canCreate() && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold text-gray-800 mb-4">Novo Cliente</h2>
            <form onSubmit={handleCreateClient} className="flex flex-col gap-4">
              <div><label className={labelClass}>Nome</label>
                <input type="text" value={newClient.name} onChange={e => setNewClient({ ...newClient, name: e.target.value })}
                  className={inputClass} placeholder="Nome do cliente" required />
              </div>
              <div><label className={labelClass}>Tipo</label>
                <select value={newClient.type} onChange={e => setNewClient({ ...newClient, type: e.target.value })} className={inputClass}>
                  <option value="empresa">Empresa</option>
                  <option value="pessoa_fisica">Pessoa Física</option>
                </select>
              </div>
              <div><label className={labelClass}>Segmento</label>
                <select value={newClient.segment} onChange={e => setNewClient({ ...newClient, segment: e.target.value })} className={inputClass}>
                  <option value="corporativo">💼 Corporativo</option>
                  <option value="lazer">🏖️ Lazer</option>
                  <option value="grupos">👥 Grupos</option>
                  <option value="lua_de_mel">💍 Lua de Mel</option>
                  <option value="aventura">🧗 Aventura</option>
                  <option value="cruzeiros">🚢 Cruzeiros</option>
                </select>
              </div>
              <div><label className={labelClass}>E-mail</label>
                <input type="email" value={newClient.email} onChange={e => setNewClient({ ...newClient, email: e.target.value })}
                  className={inputClass} placeholder="email@cliente.com" />
              </div>
              <div><label className={labelClass}>Telefone</label>
                <input type="text" value={newClient.phone} onChange={e => setNewClient({ ...newClient, phone: e.target.value })}
                  className={inputClass} placeholder="(11) 99999-9999" />
              </div>
              <div><label className={labelClass}>CNPJ / CPF</label>
                <input type="text" value={newClient.document} onChange={e => setNewClient({ ...newClient, document: e.target.value })}
                  className={inputClass} placeholder="000.000.000-00" />
              </div>
              <div><label className={labelClass}>Observações</label>
                <textarea value={newClient.notes} onChange={e => setNewClient({ ...newClient, notes: e.target.value })}
                  className={inputClass} rows={3} placeholder="Informações adicionais..." />
              </div>
              <div className="flex gap-3 justify-end">
                <button type="button" onClick={() => setShowClientModal(false)} className="text-sm text-gray-500 hover:text-gray-700">Cancelar</button>
                <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition">Criar Cliente</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}