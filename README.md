# 🖥️ desafio-rootcode-frontend — Frontend Next.js 16

> **Interface do Sistema de Gerenciamento de Tarefas Internas** para uma Agência de Viagens.
> Construída com **Next.js 16** + **TypeScript** + **Tailwind CSS** + **@dnd-kit** (drag and drop).

---

## 📋 Índice

1. [O que é este projeto?](#-o-que-é-este-projeto)
2. [Fluxo de navegação](#-fluxo-de-navegação)
3. [Pré-requisitos](#-pré-requisitos)
4. [Instalação passo a passo](#-instalação-passo-a-passo)
5. [Estrutura de pastas](#-estrutura-de-pastas)
6. [Páginas — o que cada uma faz](#-páginas--o-que-cada-uma-faz)
7. [Componentes e funções auxiliares](#-componentes-e-funções-auxiliares)
8. [Como o frontend se comunica com o backend](#-como-o-frontend-se-comunica-com-o-backend)
9. [Autenticação e controle de acesso](#-autenticação-e-controle-de-acesso)
10. [Funcionalidades por perfil](#-funcionalidades-por-perfil)
11. [Dados de teste](#-dados-de-teste)
12. [Dependências explicadas](#-dependências-explicadas)
13. [Arquivos padrão do Next.js](#-arquivos-padrão-do-nextjs-não-customizados)

---

## 🗺️ O que é este projeto?

Este é o **frontend** do sistema — a parte visual com a qual o usuário interage no navegador. Ele foi construído com **Next.js**, um framework React que facilita a criação de aplicações web modernas.

O frontend **não acessa o banco de dados diretamente**. Ele conversa com o backend (Laravel) via requisições HTTP, enviando e recebendo dados em formato JSON.

```
  ESTE PROJETO          BACKEND
┌────────────────┐    ┌──────────────┐    ┌────────┐
│   Next.js      │    │   Laravel    │    │ MySQL  │
│   :3000        │───►│   :8000      │───►│ :3306  │
│                │◄───│              │◄───│        │
└────────────────┘    └──────────────┘    └────────┘
  Interface visual      Processa dados     Armazena
```

---

## 🔄 Fluxo de navegação

```
  Usuário acessa qualquer URL
              │
              ▼
       app/page.tsx
    (redireciona para /login)
              │
              ▼
      app/login/page.tsx
              │
      ┌───────┴────────────────┐
      │                        │
  Faz login               Tab=register
      │                        │
      ▼                        ▼
  Salva token          Gestor logado?
  no localStorage           │
      │                 ┌────┴────┐
      ▼                 │        │
  /dashboard           Sim      Não
      │                 │        │
      │            Formulário  Mensagem
      │            de cadastro  de acesso
      │                        restrito
      │
      ├── 📊 Dashboard Principal
      │       ├── Entregas Gerais (gráfico de barras)
      │       ├── Tasks Ativas (gráfico rosca)
      │       └── Kanban com drag and drop
      │
      ├── 📋 Minhas Tarefas → /colaboradores/{id}
      │
      ├── ✅ Concluídas
      │       └── Lista de tasks concluídas com data/hora
      │
      ├── 🏢 Visão por Cliente
      │       ├── Grid de clientes
      │       └── Clique → /clientes/{id}
      │               ├── Entregas Gerais
      │               ├── Tasks Ativas (Kanban DnD)
      │               └── Concluídas
      │
      └── 🗑️ Lixeira (só gestores)
              └── Tasks deletadas + botão Restaurar


  /colaboradores/{id}
      ├── Card de perfil + avatar
      ├── Entregas Gerais (barras)
      ├── Situação Atual (rosca + Kanban DnD)
      └── Concluídas
```

---

## ✅ Pré-requisitos

| Ferramenta | Versão mínima | Para que serve |
|------------|--------------|----------------|
| **Node.js** | 18+ | Executa o Next.js |
| **npm** | 9+ | Gerenciador de pacotes (vem com o Node.js) |

### Como verificar

```bash
node --version
# Esperado: v18.x.x ou superior

npm --version
# Esperado: 9.x.x ou superior
```

### Onde baixar

- **Node.js + npm**: [nodejs.org](https://nodejs.org/en/download/)

> 💡 O npm vem instalado automaticamente junto com o Node.js. Você não precisa instalar separadamente.

---

## 🚀 Instalação passo a passo

> ⚠️ **Importante:** O backend (Laravel) precisa estar rodando antes de iniciar o frontend. Certifique-se de que `php artisan serve` está ativo em outro terminal.

### Passo 1 — Clonar o repositório

```bash
# Navegue até onde quer salvar o projeto
cd C:\projetos

# Clone o repositório
git clone https://github.com/LucasFigueiredo1997/desafio-rootcode-frontend.git

# Entre na pasta
cd desafio-rootcode-frontend
```

### Passo 2 — Instalar as dependências

```bash
npm install
```

> 💡 Isso lê o `package.json` e baixa todas as bibliotecas para a pasta `node_modules/`. Pode demorar alguns minutos na primeira vez. Essa pasta não vai para o GitHub — cada desenvolvedor precisa rodar esse comando.

### Passo 3 — Configurar a URL da API

Crie o arquivo `.env.local` na raiz do projeto:

```bash
# Windows (PowerShell)
New-Item .env.local

# Windows (CMD)
type nul > .env.local
```

Abra o `.env.local` com qualquer editor e adicione:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api
```

> 💡 **Por que `NEXT_PUBLIC_`?** No Next.js, variáveis de ambiente só ficam disponíveis no navegador se começarem com `NEXT_PUBLIC_`. Sem esse prefixo, a variável existe apenas no servidor Node.js e não chegaria ao código do cliente.

> ⚠️ O arquivo `.env.local` **nunca deve ser enviado para o GitHub**. Ele já está no `.gitignore` por padrão.

### Passo 4 — Iniciar o servidor de desenvolvimento

```bash
npm run dev
```

> O frontend vai rodar em **http://localhost:3000**. Mantenha esse terminal aberto enquanto usa o sistema.

---

## 📁 Estrutura de pastas

```
desafio-rootcode-frontend/
│
├── app/                          ← PÁGINAS DA APLICAÇÃO (App Router do Next.js)
│   ├── page.tsx                  ✅ Página raiz — redireciona para /login
│   ├── login/
│   │   └── page.tsx              ✅ Login + cadastro de usuário (gestor)
│   ├── dashboard/
│   │   └── page.tsx              ✅ Dashboard principal com Kanban e métricas
│   ├── colaboradores/
│   │   └── [id]/
│   │       └── page.tsx          ✅ Perfil do colaborador com métricas e Kanban
│   ├── clientes/
│   │   └── [id]/
│   │       └── page.tsx          ✅ Visão do cliente com métricas e Kanban
│   ├── layout.tsx                📄 Layout raiz (padrão Next.js)
│   └── globals.css               📄 Estilos globais + importação do Tailwind
│
├── lib/
│   └── api.ts                    ✅ Exporta a URL base da API
│
├── public/                       📄 Arquivos estáticos (favicon, imagens)
├── node_modules/                 📦 Dependências instaladas pelo npm (NÃO editar)
├── .env.local                    🔒 URL da API (NÃO vai para o GitHub)
├── package.json                  📄 Lista de dependências e scripts
└── tsconfig.json                 📄 Configuração do TypeScript (padrão Next.js)
```

**Legenda:**
- ✅ Arquivo customizado — lógica específica deste projeto
- 📄 Arquivo padrão do Next.js — raramente modificado
- 📦 Gerado automaticamente — nunca editar manualmente
- 🔒 Arquivo sensível — nunca enviar para o GitHub

---

## 📄 Páginas — o que cada uma faz

### `app/page.tsx` ✅ — Redirecionamento inicial

```
Função: Home()
└── Redireciona automaticamente para /login
    usando o redirect() do Next.js (server-side)
    O usuário nunca vê esta página — é instantâneo
```

---

### `app/login/page.tsx` ✅ — Login e cadastro

Esta página tem **dois modos**: login e cadastro de usuário.

```
┌─────────────────────────────────────────────────────────┐
│  Estados (useState):                                    │
│  ├── mode          → 'login' ou 'register'              │
│  ├── email/password → campos do formulário de login     │
│  ├── regName/regEmail/regPassword/regRole               │
│  │     → campos do formulário de cadastro               │
│  ├── currentUser   → usuário logado (do localStorage)   │
│  ├── currentToken  → token salvo (do localStorage)      │
│  ├── error         → mensagem de erro                   │
│  ├── loading       → botão desabilitado durante fetch   │
│  └── regSuccess    → mensagem de sucesso do cadastro    │
│                                                         │
│  handleLogin()                                          │
│  ├── POST /api/login com { email, password }            │
│  ├── Salva token e user no localStorage                 │
│  └── Redireciona para /dashboard                        │
│                                                         │
│  handleRegister()                                       │
│  ├── POST /api/usuarios com token no header             │
│  ├── Só funciona se currentUser.role = 'gestor'         │
│  └── Exibe mensagem de sucesso ou erro                  │
│                                                         │
│  Suspense + useSearchParams                             │
│  └── Detecta ?tab=register na URL para abrir            │
│      automaticamente o formulário de cadastro           │
└─────────────────────────────────────────────────────────┘
```

> 💡 **Por que Suspense?** O hook `useSearchParams()` do Next.js requer que o componente esteja dentro de um `<Suspense>`. Isso é uma exigência do Next.js App Router para garantir que a leitura dos parâmetros da URL funcione corretamente no modo de renderização do servidor.

---

### `app/dashboard/page.tsx` ✅ — Dashboard principal

Esta é a página mais complexa do sistema. Contém o Kanban, métricas, lixeira, clientes e todas as interações principais.

```
┌─────────────────────────────────────────────────────────┐
│  ESTADOS PRINCIPAIS                                     │
│  ├── tasks[]         → lista de todas as tarefas        │
│  ├── clients[]       → lista de todos os clientes       │
│  ├── tasksLixeira[]  → tasks deletadas (48hrs)          │
│  ├── usuarios[]      → todos os usuários com avatar     │
│  ├── gestores[]      → só gestores (para select)        │
│  ├── times[]         → todos os times (para select)     │
│  ├── user            → usuário logado                   │
│  ├── navTab          → aba ativa do nav principal       │
│  ├── selectedTask    → task aberta no modal             │
│  ├── comments[]      → comentários da task no modal     │
│  └── attachments[]   → anexos da task no modal          │
│                                                         │
│  POLLING (atualização automática)                       │
│  └── setInterval de 30s → fetchTasks() + fetchLixeira() │
│      Garante que o Kanban fica sempre atualizado        │
│      mesmo sem o usuário recarregar a página            │
│                                                         │
│  NAV PRINCIPAL                                          │
│  ├── Dashboard Principal → sub-abas: Entregas | Ativas  │
│  ├── Minhas Tarefas      → redireciona /colaboradores/id│
│  ├── Concluídas          → lista de tasks concluídas    │
│  ├── Visão por Cliente   → grid de clientes             │
│  └── Lixeira (gestor)    → tasks deletadas + restaurar  │
└─────────────────────────────────────────────────────────┘
```

#### Componentes internos do dashboard:

```
DashboardMetricas
└── Calcula e exibe barras verticais de entregas
    por semana, mês e ano (baseado em completed_at)
    Segunda-feira é considerada início da semana

TasksAtivas
└── Gráfico de rosca SVG mostrando tasks ativas
    divididas por dificuldade (fácil/médio/difícil)

Avatar
└── Exibe foto de perfil do usuário ou inicial
    do nome caso não tenha foto cadastrada

TaskCard (card do Kanban)
├── useDraggable() do @dnd-kit para drag and drop
├── Área de drag: indicador de prazo + título
└── Área de clique: dificuldade + prazo + avatar

KanbanColumn (coluna do Kanban)
├── useDroppable() do @dnd-kit
├── Fica destacada quando um card passa por cima
└── Renderiza os TaskCards da coluna
```

#### Funções principais:

```
fetchTasks()        → GET /api/tasks (ordena por prazo)
fetchClients()      → GET /api/clients
fetchLixeira()      → GET /api/tasks/lixeira (só gestor)
fetchUsuarios()     → GET /api/usuarios
fetchComments()     → GET /api/tasks/{id}/comments
fetchAttachments()  → GET /api/tasks/{id}/attachments

handleCreateTask()  → POST /api/tasks
handleEditTask()    → PUT /api/tasks/{id}
handleDelete()      → DELETE /api/tasks/{id}
handleRestaurar()   → POST /api/tasks/{id}/restaurar
handleDragEnd()     → PUT /api/tasks/{id} com novo status
                      (verifica canEdit() antes de executar)
handleAddComment()  → POST /api/tasks/{id}/comments
handleDeleteComment()→ DELETE /api/comments/{id}
handleUploadFile()  → POST /api/tasks/{id}/attachments
handleDeleteAttachment()→ DELETE /api/attachments/{id}
handleCreateClient()→ POST /api/clients

canEdit(task)  → gestor: sempre | colaborador: só assigned_to
canDelete()    → só gestores
canCreate()    → só gestores
```

---

### `app/colaboradores/[id]/page.tsx` ✅ — Perfil do colaborador

```
┌─────────────────────────────────────────────────────────┐
│  Parâmetro dinâmico: [id] = ID do usuário na URL        │
│  Ex: /colaboradores/5 → exibe perfil do usuário 5       │
│                                                         │
│  DADOS CARREGADOS                                       │
│  GET /api/colaboradores/{id}                            │
│  Retorna: { user, metricas, todas_tasks,                │
│             tasks_concluidas }                          │
│                                                         │
│  ABAS                                                   │
│  ├── 📈 Entregas Gerais → barras verticais              │
│  │       (semana/mês/ano)                               │
│  ├── ⚡ Situação Atual                                 │
│  │   ├── Gráfico de rosca (por dificuldade)             │
│  │   └── Kanban com drag and drop completo              │
│  └── ✅ Concluídas → lista clicável com pop-up          │
│                                                         │
│  UPLOAD DE AVATAR                                       │
│  └── Aparece só para o próprio usuário logado           │
│      POST /api/perfil/avatar                            │
│                                                         │
│  POP-UP DE TAREFA                                       │
│  ├── Aba Detalhes: cliente, responsável, revisor,       │
│  │   time, prazo, concluída em                          │
│  ├── Aba Comentários: lista + adicionar + excluir       │
│  └── Aba Anexos: upload + download + excluir            │
└─────────────────────────────────────────────────────────┘
```

---

### `app/clientes/[id]/page.tsx` ✅ — Visão do cliente

```
┌─────────────────────────────────────────────────────────┐
│  Parâmetro dinâmico: [id] = ID do cliente na URL        │
│  Ex: /clientes/3 → exibe visão do cliente 3             │
│                                                         │
│  DADOS CARREGADOS                                       │
│  GET /api/clients/{id}                                  │
│  Retorna: { client, metricas, todas_tasks,              │
│             tasks_concluidas }                          │
│                                                         │
│  CARD DO CLIENTE                                        │
│  ├── Ícone: 🏢 empresa | 👤 pessoa física              │
│  ├── Nome, segmento, email, telefone, documento         │
│  ├── Observações (notes)                                │
│  └── Métricas: total tasks + total concluídas           │
│                                                         │
│  ABAS                                                   │
│  ├── 📈 Entregas Gerais → barras verticais              │
│  ├── ⚡ Tasks Ativas                                    │
│  │   ├── Gráfico de rosca (por dificuldade)             │
│  │   └── Kanban com drag and drop                       │
│  └── ✅ Concluídas → lista clicável com pop-up          │
│                                                         │
│  KanbanCard nesta página                                │
│  ├── Área de drag (título)                              │
│  ├── Área de clique → abre pop-up completo              │
│  └── Exibe avatar + nome do responsável                 │
└─────────────────────────────────────────────────────────┘
```

---

## 🧩 Componentes e funções auxiliares

### Funções utilitárias (usadas em múltiplas páginas)

```typescript
normalizeDate(date)
// Remove a parte de horário de uma data ISO
// "2026-04-27T00:00:00.000Z" → "2026-04-27"
// Necessário porque o MySQL pode retornar datas com timezone

formatDate(date)
// Converte data ISO para formato brasileiro
// "2026-04-27" → "27/04/2026"

getDueDateColor(due_date)
// Retorna classe CSS de cor baseada no prazo:
// ├── Vencida ou hoje  → bg-red-500 (vermelho)
// ├── Até 3 dias       → bg-yellow-400 (amarelo)
// └── Mais de 3 dias   → bg-blue-500 (azul)
// Esse indicador aparece como quadradinho nos cards do Kanban

formatFileSize(bytes)
// Converte bytes para formato legível
// 1024 → "1.0 KB"
// 1048576 → "1.0 MB"
```

### Componentes visuais (definidos dentro das páginas)

```
Avatar
├── Recebe: objeto Usuario
├── Se tem avatar → exibe a imagem
└── Se não tem → exibe a inicial do nome em círculo cinza

DashboardMetricas / MetricaBarras
├── Recebe: lista de tasks ou objeto metricas
├── Calcula entregas por semana/mês/ano
└── Renderiza barras verticais com altura proporcional
    (segunda-feira = início da semana)

TasksAtivas / MetricaDificuldade
├── Recebe: lista de tasks ou objeto por_dificuldade
├── Renderiza gráfico de rosca em SVG puro
│   (sem biblioteca externa — desenhado à mão com círculos SVG)
└── Exibe cards com contagem por dificuldade

TaskCard / KanbanCard
├── Recebe: task, função onClick, cores, lista de usuários
├── useDraggable() → torna o card arrastável
├── Área de drag separada da área de clique
│   (evita que soltar o card abra o modal acidentalmente)
└── Exibe: indicador de prazo, título, dificuldade, prazo, avatar

KanbanColumn
├── Recebe: coluna, tasks, funções, usuários
├── useDroppable() → aceita cards arrastados
├── Destaque visual (ring azul) quando card passa por cima
└── Renderiza os cards da sua coluna
```

---

## 🔗 Como o frontend se comunica com o backend

### `lib/api.ts`

```typescript
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:8000/api';
```

Este arquivo exporta a URL base da API. Todas as páginas importam essa constante:

```typescript
import { API_URL } from '@/lib/api';

// Exemplo de uso em uma requisição:
const response = await fetch(`${API_URL}/tasks`, {
  headers: { Authorization: `Bearer ${token}` }
});
```

> 💡 O `??` é o operador "nullish coalescing" do JavaScript. Se `NEXT_PUBLIC_API_URL` não estiver definido no `.env.local`, usa o valor padrão `http://127.0.0.1:8000/api`.

### Padrão de requisição autenticada

Todas as rotas protegidas precisam do token no header:

```typescript
const token = localStorage.getItem('token');

const response = await fetch(`${API_URL}/tasks`, {
  method: 'GET', // ou POST, PUT, DELETE
  headers: {
    'Content-Type': 'application/json',  // obrigatório para POST/PUT
    'Authorization': `Bearer ${token}`,  // token de autenticação
  },
  body: JSON.stringify({ titulo: 'Nova task' }), // só para POST/PUT
});

const data = await response.json();
```

### Como o token é gerenciado

```
Login bem-sucedido
      │
      ▼
localStorage.setItem('token', data.token)
localStorage.setItem('user', JSON.stringify(data.user))
      │
      ▼
Todas as páginas leem no useEffect:
const token = localStorage.getItem('token');
if (!token) router.push('/login'); // redireciona se não logado
      │
      ▼
Token enviado em CADA requisição no header Authorization
      │
      ▼
Logout: localStorage.clear() + redirect para /login
```

---

## 🔐 Autenticação e controle de acesso

### Verificação de login (em toda página protegida)

```typescript
useEffect(() => {
  const token = localStorage.getItem('token');
  const userData = localStorage.getItem('user');
  if (!token) {
    router.push('/login'); // sem token → volta para login
    return;
  }
  setUser(JSON.parse(userData));
  fetchTasks(token);
  // ...
}, []);
```

### Funções de permissão

```typescript
// Pode editar a task?
const canEdit = (task: Task) => {
  if (!user) return false;
  if (user.role === 'gestor') return true;     // gestor edita qualquer uma
  return task.assigned_to === user.id;          // colaborador só as suas
};

// Pode deletar?
const canDelete = () => user?.role === 'gestor';

// Pode criar tasks e clientes?
const canCreate = () => user?.role === 'gestor';
```

### Drag and drop com verificação de permissão

```typescript
async function handleDragEnd(event: DragEndEvent) {
  const task = tasks.find(t => t.id === taskId);
  if (!canEdit(task)) return; // bloqueia silenciosamente se sem permissão
  // faz a requisição PUT para atualizar o status...
}
```

---

## 👥 Funcionalidades por perfil

### 🔵 Gestor

```
✅ Ver todas as tasks de todos no Kanban
✅ Criar novas tasks (modal "+ Nova Tarefa")
✅ Editar qualquer task (modal com formulário)
✅ Mover qualquer task no Kanban (drag and drop)
✅ Excluir tasks (mover para lixeira)
✅ Ver e restaurar tasks da lixeira (aba Lixeira)
✅ Criar novos usuários (/login?tab=register)
✅ Criar novos clientes (botão na aba Visão por Cliente)
✅ Ver perfil de qualquer colaborador
✅ Comentar e anexar arquivos em qualquer task
✅ Upload de avatar no próprio perfil
```

### 🟢 Colaborador

```
✅ Ver todas as tasks no Kanban (mas não edita as de outros)
✅ Editar tasks onde é responsável (assigned_to = eu)
✅ Mover tasks onde é responsável no Kanban
✅ Ver aba "Minhas Tarefas" (perfil próprio)
✅ Ver perfil de outros colaboradores
✅ Comentar em tasks
✅ Anexar arquivos em tasks
✅ Upload de avatar no próprio perfil
✅ Ver visão dos clientes
❌ Criar tasks
❌ Excluir tasks
❌ Ver/restaurar lixeira
❌ Criar usuários ou clientes
```

---

## 👤 Dados de teste

Após rodar `php artisan db:seed` no backend, use qualquer usuário gerado pelo seeder:

```
Senha padrão de todos os usuários: password
```

Para encontrar um email de gestor, no terminal do backend:

```bash
php artisan tinker
>>> App\Models\User::where('role', 'gestor')->first()->only(['name', 'email'])
```

---

## 📦 Dependências explicadas

### Dependências de produção (`dependencies`)

| Pacote | Versão | Para que serve |
|--------|--------|----------------|
| `next` | 16.2.4 | Framework React com App Router, SSR e roteamento |
| `react` | 19.2.4 | Biblioteca base para construção de interfaces |
| `react-dom` | 19.2.4 | Renderiza componentes React no navegador |
| `@dnd-kit/core` | 6.3.1 | Núcleo do drag and drop — sensores e contexto |
| `@dnd-kit/sortable` | 10.0.0 | Extensão para listas ordenáveis |
| `@dnd-kit/utilities` | 3.2.2 | Utilitários CSS para transformações de drag |

### Dependências de desenvolvimento (`devDependencies`)

| Pacote | Para que serve |
|--------|----------------|
| `typescript` | Tipagem estática — evita erros em tempo de desenvolvimento |
| `tailwindcss` | Framework CSS de classes utilitárias |
| `@tailwindcss/postcss` | Integração do Tailwind com o PostCSS do Next.js |
| `@types/react` | Tipos TypeScript para o React |
| `@types/react-dom` | Tipos TypeScript para o React DOM |
| `@types/node` | Tipos TypeScript para o Node.js |
| `eslint` | Linter — aponta erros e más práticas no código |
| `eslint-config-next` | Regras de linting específicas para Next.js |

### Como o @dnd-kit funciona (explicação simplificada)

```
┌─────────────────────────────────────────────────────────┐
│  1. DndContext (envolve todo o Kanban)                  │
│     └── Gerencia o estado global do drag                │
│                                                         │
│  2. useDraggable() (em cada TaskCard)                   │
│     └── Torna o elemento arrastável                     │
│         Retorna: ref, attributes, listeners, transform  │
│                                                         │
│  3. useDroppable() (em cada KanbanColumn)               │
│     └── Torna a coluna uma zona de destino              │
│         Retorna: ref, isOver                            │
│                                                         │
│  4. DragOverlay                                         │
│     └── Renderiza uma cópia "fantasma" do card          │
│         enquanto ele está sendo arrastado               │
│                                                         │
│  5. onDragEnd()                                         │
│     └── Disparado quando o card é solto                 │
│         └── Se caiu em uma coluna diferente:            │
│               PUT /api/tasks/{id} com novo status       │
└─────────────────────────────────────────────────────────┘
```

### Por que separamos drag da área de clique?

```typescript
// ❌ Problema: listeners no container inteiro
<div {...listeners} onClick={onClick}>  // drag + clique conflitam!

// ✅ Solução: listeners só na área de drag
<div {...attributes}>                         // container
  <div {...listeners}>título (drag aqui)</div>  // só aqui draga
  <div onClick={onClick}>resto do card</div>   // clique abre modal
</div>
```

---

## 📁 Arquivos padrão do Next.js (não customizados)

Estes arquivos existem em todo projeto Next.js e não precisam ser modificados para entender o sistema:

| Arquivo / Pasta | Para que serve |
|-----------------|----------------|
| `node_modules/` | Dependências instaladas pelo npm. **Nunca edite.** |
| `app/layout.tsx` | Layout raiz que envolve todas as páginas (define `<html>` e `<body>`) |
| `app/globals.css` | Importa o Tailwind CSS e define estilos globais mínimos |
| `.next/` | Pasta de build gerada automaticamente pelo Next.js |
| `tsconfig.json` | Configuração do TypeScript — define aliases como `@/` para a raiz |
| `next.config.ts` | Configuração do Next.js (não modificamos) |
| `package-lock.json` | Versões exatas das dependências instaladas |
| `eslint.config.mjs` | Configuração do ESLint para o projeto |
| `postcss.config.mjs` | Configura o PostCSS para processar o Tailwind |
| `.gitignore` | Define quais arquivos/pastas não vão para o GitHub |

> 💡 **O que é o App Router?** É o sistema de roteamento do Next.js 13+. Cada pasta dentro de `app/` com um arquivo `page.tsx` vira automaticamente uma rota. Por exemplo, `app/dashboard/page.tsx` responde pela URL `/dashboard`. Pastas com `[id]` são rotas dinâmicas — o valor entre colchetes vira um parâmetro acessível via `useParams()`.
