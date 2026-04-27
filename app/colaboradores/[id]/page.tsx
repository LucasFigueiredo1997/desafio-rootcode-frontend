'use client';

import { API_URL } from '@/lib/api';
import { useEffect, useState, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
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
  status: string;
  difficulty: string;
  due_date: string;
  updated_at: string;
  assigned_to: number | null;
  team_id: number | null;
  reviewer_id: number | null;
  documentation_url: string | null;
  completed_at: string | null;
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

type Metricas = {
  entregas_semana: number;
  entregas_mes: number;
  entregas_ano: number;
  total_concluidas: number;
  total_tasks: number;
  por_dificuldade: {
    facil: number;
    medio: number;
    dificil: number;
  };
};

type ColaboradorProfile = {
  user: {
    id: number;
    name: string;
    email: string;
    role: string;
    avatar: string | null;
  };
  metricas: Metricas;
  tasks_concluidas: Task[];
  todas_tasks: Task[];
};

type Usuario = { id: number; name: string; email: string; role: string };
type Gestor = { id: number; name: string; email: string };
type Time = { id: number; name: string };

function normalizeDate(date: string): string { return date.split('T')[0]; }

function formatDate(date: string): string {
  const [year, month, day] = normalizeDate(date).split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('pt-BR');
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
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

function MetricaBarras({ metricas }: { metricas: Metricas }) {
  const barras = [
    { label: 'Esta Semana', valor: metricas.entregas_semana, cor: '#3b82f6', bg: 'bg-blue-500' },
    { label: 'Este Mês', valor: metricas.entregas_mes, cor: '#10b981', bg: 'bg-green-500' },
    { label: 'Este Ano', valor: metricas.entregas_ano, cor: '#f59e0b', bg: 'bg-yellow-500' },
  ];

  const maxValor = Math.max(...barras.map(b => b.valor), 1);

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Barras verticais */}
      <div className="flex items-end justify-center gap-8 h-48">
        {barras.map((barra, i) => (
          <div key={i} className="flex flex-col items-center gap-2">
            {/* Valor acima da barra */}
            <span className="text-lg font-bold text-gray-800">{barra.valor}</span>
            {/* Barra */}
            <div className="w-16 bg-gray-100 rounded-t-lg flex items-end" style={{ height: '160px' }}>
              <div
                className={`w-full rounded-t-lg transition-all duration-500 ${barra.bg}`}
                style={{ height: `${(barra.valor / maxValor) * 100}%`, minHeight: barra.valor > 0 ? '8px' : '0' }}
              />
            </div>
            {/* Label abaixo */}
            <span className="text-xs text-gray-500 text-center">{barra.label}</span>
          </div>
        ))}
      </div>

      {/* Cards de resumo */}
      <div className="grid grid-cols-3 gap-4 w-full">
        <div className="bg-blue-50 rounded-xl p-4 text-center">
          <p className="text-3xl font-bold text-blue-600">{metricas.entregas_semana}</p>
          <p className="text-sm text-blue-500 mt-1">Esta Semana</p>
        </div>
        <div className="bg-green-50 rounded-xl p-4 text-center">
          <p className="text-3xl font-bold text-green-600">{metricas.entregas_mes}</p>
          <p className="text-sm text-green-500 mt-1">Este Mês</p>
        </div>
        <div className="bg-yellow-50 rounded-xl p-4 text-center">
          <p className="text-3xl font-bold text-yellow-600">{metricas.entregas_ano}</p>
          <p className="text-sm text-yellow-500 mt-1">Este Ano</p>
        </div>
      </div>
    </div>
  );
}

function MetricaDificuldade({ por_dificuldade }: { por_dificuldade: Metricas['por_dificuldade'] }) {
  const totalReal = por_dificuldade.facil + por_dificuldade.medio + por_dificuldade.dificil;
  const total = totalReal || 1;
  const cx = 100, cy = 100, r = 70;
  const circunferencia = 2 * Math.PI * r;
  const fatias = [
    { label: 'Fácil', valor: por_dificuldade.facil, cor: '#10b981' },
    { label: 'Médio', valor: por_dificuldade.medio, cor: '#f59e0b' },
    { label: 'Difícil', valor: por_dificuldade.dificil, cor: '#ef4444' },
  ];
  let offsetAcumulado = 0;

  return (
    <div className="flex flex-col items-center gap-4">
      <svg width="200" height="200" viewBox="0 0 200 200">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#e5e7eb" strokeWidth="16" />
        {fatias.map((fatia, i) => {
          const pct = fatia.valor / total;
          const dash = pct * circunferencia;
          const gap = circunferencia - dash;
          const offset = -(offsetAcumulado / 360) * circunferencia;
          offsetAcumulado += pct * 360;
          return (
            <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={fatia.cor} strokeWidth="16"
              strokeDasharray={`${dash} ${gap}`}
              strokeDashoffset={offset}
              strokeLinecap="butt"
              style={{ transform: 'rotate(-90deg)', transformOrigin: '100px 100px' }}
            />
          );
        })}
        <text x={cx} y={cy - 8} textAnchor="middle" fontSize="24" fontWeight="bold" fill="#1f2937">{totalReal}</text>
        <text x={cx} y={cy + 12} textAnchor="middle" fontSize="11" fill="#6b7280">ativas</text>
      </svg>
      <div className="flex gap-4 flex-wrap justify-center">
        {fatias.map((fatia, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: fatia.cor }} />
            <span className="text-xs text-gray-600">{fatia.label}: <strong>{fatia.valor}</strong></span>
          </div>
        ))}
      </div>
    </div>
  );
}

function MiniKanbanCard({ task, onClick, difficultyColor }: {
  task: Task; onClick: () => void; difficultyColor: Record<string, string>;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id });
  const style = transform ? {
    transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
    opacity: isDragging ? 0.4 : 1,
  } : undefined;

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners} onClick={onClick}
      className="bg-white rounded-lg border border-gray-200 p-2 flex flex-col gap-1 cursor-grab active:cursor-grabbing hover:shadow-md transition">
      <div className="flex items-center gap-1.5">
        <div className={`w-2 h-2 rounded-sm flex-shrink-0 ${getDueDateColor(task.due_date)}`} />
        <p className={`text-xs font-medium text-gray-800 ${task.status === 'concluido' ? 'line-through' : ''}`}>
          {task.title}
        </p>
      </div>
      <div className="flex justify-between items-center">
        <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${difficultyColor[task.difficulty]}`}>
          {task.difficulty}
        </span>
        <span className="text-xs text-gray-400">{formatDate(task.due_date)}</span>
      </div>
    </div>
  );
}

function MiniKanbanColumn({ col, tasks, onTaskClick, difficultyColor, columnHeaderColor }: {
  col: string; tasks: Task[]; onTaskClick: (task: Task) => void;
  difficultyColor: Record<string, string>; columnHeaderColor: Record<string, string>;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: col });
  const statusLabel: Record<string, string> = {
    pendente: 'Pendente', em_andamento: 'Em Andamento', em_revisao: 'Em Revisão', concluido: 'Concluído',
  };

  return (
    <div ref={setNodeRef} className={`bg-gray-50 rounded-xl p-3 border-t-4 ${columnHeaderColor[col]} transition ${isOver ? 'ring-2 ring-blue-400' : ''}`}>
      <h4 className="font-semibold text-gray-600 text-xs mb-3">
        {statusLabel[col]}
        <span className="ml-1 bg-gray-200 text-gray-500 px-1.5 py-0.5 rounded-full text-xs">
          {tasks.filter(t => t.status === col).length}
        </span>
      </h4>
      <div className="flex flex-col gap-2 min-h-[60px]">
        {tasks.filter(t => t.status === col).map(task => (
          <MiniKanbanCard key={task.id} task={task} onClick={() => onTaskClick(task)} difficultyColor={difficultyColor} />
        ))}
        {tasks.filter(t => t.status === col).length === 0 && (
          <p className="text-xs text-gray-400 text-center py-2">Vazio</p>
        )}
      </div>
    </div>
  );
}

function MiniKanban({ tasks, onTaskClick, onStatusChange }: {
  tasks: Task[];
  onTaskClick: (task: Task) => void;
  onStatusChange: (taskId: number, newStatus: string) => void;
}) {
  const difficultyColor: Record<string, string> = {
    facil: 'bg-green-100 text-green-700',
    medio: 'bg-yellow-100 text-yellow-700',
    dificil: 'bg-red-100 text-red-700',
  };
  const columnHeaderColor: Record<string, string> = {
    pendente: 'border-gray-400', em_andamento: 'border-blue-400',
    em_revisao: 'border-yellow-400', concluido: 'border-green-400',
  };
  const columns = ['pendente', 'em_andamento', 'em_revisao', 'concluido'];
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  function handleDragStart(event: DragStartEvent) {
    setActiveTask(tasks.find(t => t.id === Number(event.active.id)) ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveTask(null);
    if (!over) return;
    const taskId = Number(active.id);
    const newStatus = over.id as string;
    const task = tasks.find(t => t.id === taskId);
    if (!task || task.status === newStatus) return;
    onStatusChange(taskId, newStatus);
  }

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {columns.map(col => (
          <MiniKanbanColumn key={col} col={col} tasks={tasks} onTaskClick={onTaskClick}
            difficultyColor={difficultyColor} columnHeaderColor={columnHeaderColor} />
        ))}
      </div>
      <DragOverlay>
        {activeTask && (
          <div className="bg-white rounded-lg border border-gray-200 p-2 shadow-xl flex flex-col gap-1 opacity-90">
            <p className="text-xs font-medium text-gray-800">{activeTask.title}</p>
            <span className="text-xs text-gray-400">{formatDate(activeTask.due_date)}</span>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

export default function ColaboradorPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [profile, setProfile] = useState<ColaboradorProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'entregas' | 'atual' | 'concluidas'>('entregas');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [currentUser, setCurrentUser] = useState<{ id: number; role: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Estados do pop-up de task
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [taskTab, setTaskTab] = useState<'detalhes' | 'comentarios' | 'anexos'>('detalhes');
  const [editMode, setEditMode] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const taskFileInputRef = useRef<HTMLInputElement>(null);

  // Dados auxiliares para o pop-up
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [gestores, setGestores] = useState<Gestor[]>([]);
  const [times, setTimes] = useState<Time[]>([]);

  const [editTask, setEditTask] = useState({
    title: '', description: '', difficulty: '', due_date: '',
    assigned_to: '', team_id: '', reviewer_id: '', documentation_url: '',
  });

  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    if (!token) { router.push('/login'); return; }
    setCurrentUser(userData ? JSON.parse(userData) : null);
    fetchProfile(token);
    fetchUsuarios(token);
    fetchGestores(token);
    fetchTimes(token);
  }, [id]);

  async function fetchProfile(token: string) {
    try {
      const r = await fetch(`${API_URL}/colaboradores/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setProfile(await r.json());
    } finally { setLoading(false); }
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
    setTaskTab('detalhes');
    setEditMode(false);
    fetchComments(task.id);
    fetchAttachments(task.id);
  }

  function openEditMode(task: Task) {
    setEditTask({
      title: task.title, description: task.description ?? '', difficulty: task.difficulty,
      due_date: normalizeDate(task.due_date), assigned_to: task.assigned_to?.toString() ?? '',
      team_id: task.team_id?.toString() ?? '', reviewer_id: task.reviewer_id?.toString() ?? '',
      documentation_url: task.documentation_url ?? '',
    });
    setEditMode(true);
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
      const data = await r.json();
      setSelectedTask(data.task);
      await fetchProfile(token!);
      setEditMode(false);
    }
  }

  async function handleStatusChange(taskId: number, newStatus: string) {
    const token = localStorage.getItem('token');
    const r = await fetch(`${API_URL}/tasks/${taskId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status: newStatus }),
    });
    if (r.ok) {
      await fetchProfile(token!);
    }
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
    if (taskFileInputRef.current) taskFileInputRef.current.value = '';
  }

  async function handleDeleteAttachment(attachmentId: number) {
    const token = localStorage.getItem('token');
    const r = await fetch(`${API_URL}/attachments/${attachmentId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) setAttachments(attachments.filter(a => a.id !== attachmentId));
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    if (!e.target.files?.[0]) return;
    setUploadingAvatar(true);
    const token = localStorage.getItem('token');
    const formData = new FormData();
    formData.append('avatar', e.target.files[0]);
    const r = await fetch(`${API_URL}/perfil/avatar`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: formData,
    });
    if (r.ok) {
      const data = await r.json();
      setProfile(prev => prev ? { ...prev, user: { ...prev.user, avatar: data.avatar } } : null);
    }
    setUploadingAvatar(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function getUsuarioName(id: number | null) { return usuarios.find(u => u.id === id)?.name ?? '—'; }
  function getGestorName(id: number | null) { return gestores.find(g => g.id === id)?.name ?? '—'; }
  function getTimeName(id: number | null) { return times.find(t => t.id === id)?.name ?? '—'; }

  const canEdit = (task: Task) => {
    if (!currentUser) return false;
    if (currentUser.role === 'gestor') return true;
    return task.assigned_to === currentUser.id;
  };

  const difficultyColor: Record<string, string> = {
    facil: 'bg-green-100 text-green-700',
    medio: 'bg-yellow-100 text-yellow-700',
    dificil: 'bg-red-100 text-red-700',
  };

  const statusLabel: Record<string, string> = {
    pendente: 'Pendente', em_andamento: 'Em Andamento', em_revisao: 'Em Revisão', concluido: 'Concluído',
  };

  const statusColor: Record<string, string> = {
    pendente: 'bg-gray-100 text-gray-600', em_andamento: 'bg-blue-100 text-blue-700',
    em_revisao: 'bg-yellow-100 text-yellow-700', concluido: 'bg-green-100 text-green-700',
  };

  const inputClass = "w-full border border-gray-300 rounded-lg px-4 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500";
  const labelClass = "block text-sm font-medium text-gray-700 mb-1";

  if (loading) return <div className="min-h-screen bg-gray-100 flex items-center justify-center"><p className="text-gray-500">Carregando perfil...</p></div>;
  if (!profile) return <div className="min-h-screen bg-gray-100 flex items-center justify-center"><p className="text-gray-500">Perfil não encontrado.</p></div>;

  const isOwnProfile = currentUser?.id === profile.user.id;

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-white shadow px-6 py-4 flex justify-between items-center">
        <button onClick={() => router.push('/dashboard')} className="text-sm text-blue-600 hover:text-blue-800 font-medium">
          ← Voltar ao Dashboard
        </button>
        <h1 className="text-lg font-bold text-gray-800">Perfil do Colaborador</h1>
        <div />
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 flex flex-col gap-6">

        {/* Card de perfil */}
        <div className="bg-white rounded-2xl shadow p-6 flex flex-col sm:flex-row items-center gap-6">
          <div className="relative">
            <div className="w-28 h-28 rounded-full overflow-hidden bg-gray-200 flex items-center justify-center">
              {profile.user.avatar ? (
                <img src={profile.user.avatar} alt={profile.user.name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-4xl font-bold text-gray-400">{profile.user.name.charAt(0).toUpperCase()}</span>
              )}
            </div>
            {isOwnProfile && (
              <>
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                <button onClick={() => fileInputRef.current?.click()} disabled={uploadingAvatar}
                  className="absolute bottom-0 right-0 bg-blue-600 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm hover:bg-blue-700 transition disabled:opacity-50">
                  {uploadingAvatar ? '...' : '📷'}
                </button>
              </>
            )}
          </div>

          <div className="flex-1 text-center sm:text-left">
            <h2 className="text-2xl font-bold text-gray-800">{profile.user.name}</h2>
            <p className="text-gray-500 text-sm">{profile.user.email}</p>
            <span className={`inline-block mt-2 text-xs px-3 py-1 rounded-full font-medium ${profile.user.role === 'gestor' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
              {profile.user.role === 'gestor' ? 'Gestor' : 'Colaborador'}
            </span>
          </div>

          <div className="flex gap-6">
            <div className="text-center">
              <p className="text-2xl font-bold text-gray-800">{profile.metricas.total_tasks}</p>
              <p className="text-xs text-gray-500">Total de Tasks</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-green-600">{profile.metricas.total_concluidas}</p>
              <p className="text-xs text-gray-500">Concluídas</p>
            </div>
          </div>
        </div>

        {/* Abas */}
        <div className="bg-white rounded-2xl shadow">
          <div className="flex border-b px-6">
            {[
              { key: 'entregas', label: 'Visão de Entregas' },
              { key: 'atual', label: 'Situação Atual' },
              { key: 'concluidas', label: `Concluídas (${profile.tasks_concluidas.length})` },
            ].map(tab => (
              <button key={tab.key} onClick={() => setActiveTab(tab.key as 'entregas' | 'atual' | 'concluidas')}
                className={`py-4 px-4 text-sm font-medium border-b-2 transition ${activeTab === tab.key ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-6">
            {activeTab === 'entregas' && (
              <div className="flex flex-col items-center gap-8">
                <MetricaBarras metricas={profile.metricas} />
              </div>
            )}

            {activeTab === 'atual' && (
              <div className="flex flex-col gap-8">
                <div className="flex flex-col items-center gap-4">
                  <h3 className="text-sm font-semibold text-gray-700">Tasks Ativas por Dificuldade</h3>
                  <MetricaDificuldade por_dificuldade={profile.metricas.por_dificuldade} />
                  <div className="grid grid-cols-3 gap-4 w-full">
                    <div className="bg-green-50 rounded-xl p-4 text-center">
                      <p className="text-3xl font-bold text-green-600">{profile.metricas.por_dificuldade.facil}</p>
                      <p className="text-sm text-green-500 mt-1">Fáceis</p>
                    </div>
                    <div className="bg-yellow-50 rounded-xl p-4 text-center">
                      <p className="text-3xl font-bold text-yellow-600">{profile.metricas.por_dificuldade.medio}</p>
                      <p className="text-sm text-yellow-500 mt-1">Médias</p>
                    </div>
                    <div className="bg-red-50 rounded-xl p-4 text-center">
                      <p className="text-3xl font-bold text-red-600">{profile.metricas.por_dificuldade.dificil}</p>
                      <p className="text-sm text-red-500 mt-1">Difíceis</p>
                    </div>
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-3">Todas as Tasks</h3>
                  <MiniKanban tasks={profile.todas_tasks} onTaskClick={openTaskModal} onStatusChange={handleStatusChange} />
                </div>
              </div>
            )}

            {activeTab === 'concluidas' && (
              <div className="flex flex-col gap-3">
                {profile.tasks_concluidas.length === 0 && (
                  <p className="text-gray-400 text-center py-8">Nenhuma tarefa concluída ainda.</p>
                )}
                {profile.tasks_concluidas.map(task => (
                  <div key={task.id} onClick={() => openTaskModal(task)}
                    className="border border-gray-200 rounded-xl p-4 flex justify-between items-start cursor-pointer hover:shadow-md transition">
                    <div>
                      <p className="font-medium text-gray-800 line-through">{task.title}</p>
                      {task.description && <p className="text-sm text-gray-500 mt-1">{task.description}</p>}
                      <p className="text-xs text-gray-400 mt-1">Prazo: {formatDate(task.due_date)}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${difficultyColor[task.difficulty]}`}>
                      {task.difficulty}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Pop-up completo de detalhe da tarefa */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => { setSelectedTask(null); setEditMode(false); }} />
          <div className="relative z-50 bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">

            {/* Header */}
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

            {/* Abas do pop-up */}
            {!editMode && (
              <div className="flex border-b px-6">
                {(['detalhes', 'comentarios', 'anexos'] as const).map(tab => (
                  <button key={tab} onClick={() => setTaskTab(tab)}
                    className={`py-3 px-4 text-sm font-medium border-b-2 transition ${taskTab === tab ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
                    {tab === 'detalhes' ? 'Detalhes' : tab === 'comentarios' ? `Comentários (${comments.length})` : `Anexos (${attachments.length})`}
                  </button>
                ))}
              </div>
            )}

            {/* Conteúdo */}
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
              ) : taskTab === 'detalhes' ? (
                <div className="flex flex-col gap-4">
                  {selectedTask.description && (
                    <div><p className="text-xs font-medium text-gray-500 mb-1">Descrição</p><p className="text-sm text-gray-700">{selectedTask.description}</p></div>
                  )}
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div><p className="text-xs font-medium text-gray-500 mb-1">Responsável</p><p className="text-gray-800">{getUsuarioName(selectedTask.assigned_to)}</p></div>
                    <div><p className="text-xs font-medium text-gray-500 mb-1">Revisor</p><p className="text-gray-800">{getGestorName(selectedTask.reviewer_id)}</p></div>
                    <div><p className="text-xs font-medium text-gray-500 mb-1">Time</p><p className="text-gray-800">{getTimeName(selectedTask.team_id)}</p></div>
                    <div><p className="text-xs font-medium text-gray-500 mb-1">Prazo</p><p className="text-gray-800">{formatDate(selectedTask.due_date)}</p></div>
                    
                    {/* Aparece só quando a task estiver concluída */}
                    {selectedTask.completed_at && (
                      <div className="col-span-2">
                        <p className="text-xs font-medium text-gray-500 mb-1">Concluída em</p>
                        <p className="text-gray-800">
                          {new Date(selectedTask.completed_at).toLocaleDateString('pt-BR')} às {new Date(selectedTask.completed_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    )}
                  </div>
                  {selectedTask.documentation_url && (
                    <div><p className="text-xs font-medium text-gray-500 mb-1">Documentação</p>
                      <a href={selectedTask.documentation_url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-500 hover:underline">📄 Ver documentação</a>
                    </div>
                  )}
                </div>
              ) : taskTab === 'comentarios' ? (
                <div className="flex flex-col gap-4">
                  {comments.length === 0 && <p className="text-sm text-gray-400 text-center py-4">Nenhum comentário ainda.</p>}
                  {comments.map(comment => (
                    <div key={comment.id} className="bg-gray-50 rounded-lg p-3">
                      <div className="flex justify-between items-start mb-1">
                        <div>
                          <span className="text-sm font-medium text-gray-800">{comment.user.name}</span>
                          <span className="text-xs text-gray-400 ml-2">{new Date(comment.created_at).toLocaleDateString('pt-BR')}</span>
                        </div>
                        {currentUser?.id === comment.user.id && (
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
                        {currentUser?.id === att.user.id && (
                          <button onClick={() => handleDeleteAttachment(att.id)} className="text-xs text-red-400 hover:text-red-600">Excluir</button>
                        )}
                      </div>
                    </div>
                  ))}
                  <div className="mt-2">
                    <input ref={taskFileInputRef} type="file" onChange={handleUploadFile} className="hidden" />
                    <button onClick={() => taskFileInputRef.current?.click()} disabled={uploadingFile}
                      className="w-full border-2 border-dashed border-gray-300 rounded-lg py-4 text-sm text-gray-500 hover:border-blue-400 hover:text-blue-500 transition disabled:opacity-50">
                      {uploadingFile ? 'Enviando...' : '📎 Clique para anexar um arquivo'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            {!editMode && canEdit(selectedTask) && (
              <div className="flex gap-3 p-6 border-t">
                <button onClick={() => openEditMode(selectedTask)} className="flex-1 bg-gray-100 text-gray-700 py-2 rounded-lg text-sm font-medium hover:bg-gray-200 transition">✏️ Editar</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}