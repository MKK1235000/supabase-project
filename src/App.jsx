import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import supabase from './supabase-client'

function App() {
  const TASKS_TABLE = 'Student_task'

  const [session, setSession] = useState(null)
  const [authMode, setAuthMode] = useState('login') // 'login' | 'signup'
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [authLoading, setAuthLoading] = useState(false)

  const [tasks, setTasks] = useState([])
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('Frontend')
  const [dbError, setDbError] = useState('')
  const [isDbLoading, setIsDbLoading] = useState(false)
  const [savingTask, setSavingTask] = useState(false)

  const [editingId, setEditingId] = useState(null)
  const [editingTitle, setEditingTitle] = useState('')
  const [editingCategory, setEditingCategory] = useState('Frontend')
  const editInputRef = useRef(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session ?? null))

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
    })

    return () => {
      data.subscription.unsubscribe()
    }
  }, [])

  const refreshTasks = useCallback(async () => {
    setDbError('')
    setIsDbLoading(true)
    try {
      const { data, error } = await supabase
        .from(TASKS_TABLE)
        .select('id, created_at, "Task_Name", "Category"')
        .order('created_at', { ascending: false })

      if (error) {
        setDbError(error.message)
        return
      }

      const mapped = (data ?? []).map((row) => ({
        id: row.id,
        createdAt: row.created_at,
        title: row.Task_Name?.[0] ?? '',
        category: row.Category?.[0] ?? '',
      }))

      setTasks(mapped)
    } finally {
      setIsDbLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshTasks()
  }, [refreshTasks])

  const filteredTasks = useMemo(() => tasks, [tasks])

  const completedCount = tasks.length

  async function handleAuthSubmit(event) {
    event.preventDefault()
    setAuthMessage('')

    const email = authEmail.trim()
    const password = authPassword

    if (!email || !password) {
      setAuthMessage('Email and password are required.')
      return
    }

    setAuthLoading(true)
    try {
      if (authMode === 'signup') {
        const { error } = await supabase.auth.signUp({ email, password })
        if (error) {
          setAuthMessage(error.message)
          return
        }
        setAuthMessage(
          'Signup successful. Now login (or check email if confirmation is enabled).',
        )
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) {
          setAuthMessage(error.message)
          return
        }
      }
    } finally {
      setAuthLoading(false)
    }
  }

  async function handleLogout() {
    setDbError('')
    const { error } = await supabase.auth.signOut()
    if (error) setDbError(error.message)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const cleanTitle = title.trim()
    if (!cleanTitle) return

    setDbError('')
    setSavingTask(true)
    try {
      const payload = {
        Task_Name: [cleanTitle],
        Category: [category],
      }

      const { error } = await supabase.from(TASKS_TABLE).insert(payload)
      if (error) {
        setDbError(error.message)
        return
      }

      setTitle('')
      setCategory('Frontend')
      await refreshTasks()
    } finally {
      setSavingTask(false)
    }
  }

  function startEdit(task) {
    setEditingId(task.id)
    setEditingTitle(task.title ?? '')
    setEditingCategory(task.category ?? 'Frontend')
    setTimeout(() => editInputRef.current?.focus(), 0)
  }

  function cancelEdit() {
    setEditingId(null)
    setEditingTitle('')
    setEditingCategory('Frontend')
  }

  async function saveEdit(id) {
    const cleanTitle = editingTitle.trim()
    if (!cleanTitle) return

    setDbError('')
    const { error } = await supabase
      .from(TASKS_TABLE)
      .update({ Task_Name: [cleanTitle], Category: [editingCategory] })
      .eq('id', id)

    if (error) {
      setDbError(error.message)
      return
    }

    cancelEdit()
    await refreshTasks()
  }

  async function deleteTask(id) {
    setDbError('')

    const { error } = await supabase.from(TASKS_TABLE).delete().eq('id', id)

    if (error) {
      setDbError(error.message)
      return
    }

    await refreshTasks()
  }

  return (
    <main className="app-shell">
      <section className="hero-card">
        <p className="eyebrow">Supabase + React</p>
        <h1>Student Task Manager</h1>
        <p className="hero-copy">Sign up / login to manage your tasks online.</p>

        <div className="stats-grid">
          <article className="stat-card">
            <span>Account</span>
            <strong>{session?.user?.email ?? 'Guest'}</strong>
          </article>
          <article className="stat-card">
            <span>Total tasks</span>
            <strong>{session ? tasks.length : '-'}</strong>
          </article>
          <article className="stat-card">
            <span>Completed</span>
            <strong>{session ? completedCount : '-'}</strong>
          </article>
        </div>
      </section>

      <section className="content-grid">
        {!session ? (
          <article className="panel">
            <div className="panel-heading">
              <h2>{authMode === 'signup' ? 'Sign up' : 'Login'}</h2>
              <p>Authenticate with email and password.</p>
            </div>

            {authMessage ? (
              <p
                style={{
                  color: authMessage.toLowerCase().includes('successful')
                    ? 'green'
                    : 'crimson',
                }}
              >
                {authMessage}
              </p>
            ) : null}

            <form className="task-form" onSubmit={handleAuthSubmit}>
              <label>
                Email
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                />
              </label>

              <label>
                Password
                <input
                  type="password"
                  placeholder="Your password"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                />
              </label>

              <button type="submit" disabled={authLoading}>
                {authLoading
                  ? 'Please wait...'
                  : authMode === 'signup'
                    ? 'Create account'
                    : 'Login'}
              </button>

              <button
                type="button"
                className="delete-btn"
                onClick={() => setAuthMode((m) => (m === 'login' ? 'signup' : 'login'))}
              >
                {authMode === 'login'
                  ? 'Need an account? Sign up'
                  : 'Already have an account? Login'}
              </button>
            </form>
          </article>
        ) : (
          <article className="panel">
            <div className="panel-heading">
              <h2>Add a task</h2>
              <p>Tasks are private to your account.</p>
            </div>

            <form className="task-form" onSubmit={handleSubmit}>
              <label>
                Task title
                <input
                  type="text"
                  placeholder="Example: Learn useEffect"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </label>

              <label>
                Category
                <select
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                >
                  <option value="Frontend">Frontend</option>
                  <option value="Backend">Backend</option>
                  <option value="Database">Database</option>
                </select>
              </label>

              <button type="submit" disabled={savingTask}>
                {savingTask ? 'Saving...' : 'Add task'}
              </button>

              <button type="button" className="delete-btn" onClick={handleLogout}>
                Logout
              </button>
            </form>
          </article>
        )}

        <article className="panel">
          <div className="panel-heading">
            <h2>Task manager</h2>
            <p>Add, edit, update status, and delete tasks.</p>
          </div>

          {dbError ? (
            <p style={{ color: 'crimson' }}>
              Supabase error: {dbError}
            </p>
          ) : null}

          {!session ? (
            <p className="empty-state">Login to view your tasks.</p>
          ) : (
            <>
              {isDbLoading ? <p>Loading tasks...</p> : null}

              <div className="filter-row">
                {['All'].map((option) => (
                  <button
                    key={option}
                    type="button"
                    className="filter-btn active"
                  >
                    {option}
                  </button>
                ))}
              </div>

              <div className="task-list">
                {filteredTasks.length === 0 ? (
                  <p className="empty-state">No tasks yet. Add your first task.</p>
                ) : (
                  filteredTasks.map((task) => (
                    <article key={task.id} className="task-card">
                      <div>
                        {editingId === task.id ? (
                          <>
                            <input
                              ref={editInputRef}
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              style={{
                                width: '100%',
                                padding: '10px 12px',
                                borderRadius: 12,
                                border: '1px solid rgba(148, 163, 184, 0.35)',
                                background: 'rgba(15, 23, 42, 0.5)',
                                color: 'inherit',
                                marginBottom: 10,
                              }}
                            />

                            <select
                              value={editingCategory}
                              onChange={(e) => setEditingCategory(e.target.value)}
                              style={{
                                width: '100%',
                                padding: '10px 12px',
                                borderRadius: 12,
                                border: '1px solid rgba(148, 163, 184, 0.35)',
                                background: 'rgba(15, 23, 42, 0.5)',
                                color: 'inherit',
                              }}
                            >
                              <option value="Frontend">Frontend</option>
                              <option value="Backend">Backend</option>
                              <option value="Database">Database</option>
                            </select>
                          </>
                        ) : (
                          <>
                            <p className="task-title">{task.title}</p>
                            <span className="task-tag">{task.category}</span>
                          </>
                        )}
                      </div>

                      <div className="task-actions">
                        {editingId === task.id ? (
                          <>
                            <button type="button" onClick={() => saveEdit(task.id)}>
                              Save
                            </button>
                            <button
                              type="button"
                              className="delete-btn"
                              onClick={cancelEdit}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button type="button" onClick={() => startEdit(task)}>
                              Edit
                            </button>
                            <button
                              type="button"
                              className="delete-btn"
                              onClick={() => deleteTask(task.id)}
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  ))
                )}
              </div>
            </>
          )}
        </article>
      </section>

      {/* <section className="guide-panel">
        <h2>Setup checklist</h2>
        <ol>
          <li>Add your Supabase URL + anon key to a `.env` file.</li>
          <li>Create your `Student_task` table (already done) and allow insert/select in RLS if enabled.</li>
          <li>Restart `npm run dev` after creating `.env`.</li>
        </ol>
      </section> */}
    </main>
  )
}

export default App
