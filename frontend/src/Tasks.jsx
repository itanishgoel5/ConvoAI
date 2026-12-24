import { useEffect, useState } from 'react'

const STEPS = ['To do', 'In progress', 'Done']
const load = (me) => JSON.parse(localStorage.getItem(`tasks:${me}`)) ?? []
const save = (me, list) => {
  localStorage.setItem(`tasks:${me}`, JSON.stringify(list))
  window.dispatchEvent(new Event('tasks'))
}

export function addTask(me, item) {
  const title = window.prompt('Check the task before saving:', item.task)
  if (!title?.trim()) return
  save(me, [...load(me), {
    id: crypto.randomUUID(), title: title.trim(),
    owner: item.owner, deadline: item.deadline, step: 0,
  }])
}

export default function TaskBoard({ me }) {
  const [tasks, setTasks] = useState(() => load(me))

  useEffect(() => {
    const refresh = () => setTasks(load(me))
    refresh()
    window.addEventListener('tasks', refresh)
    return () => window.removeEventListener('tasks', refresh)
  }, [me])

  return (
    <details className="rounded-xl border border-gray-200 p-2 text-sm">
      <summary className="font-semibold">📋 My tasks ({tasks.filter((t) => t.step < 2).length})</summary>
      {tasks.length === 0 && <p className="text-gray-500">No tasks yet</p>}
      {tasks.map((t) => (
        <div key={t.id} className="mt-2 flex items-center justify-between gap-2">
          <span className={t.step === 2 ? 'line-through' : ''}>
            {t.title} <small className="text-gray-500">{t.owner} {t.deadline}</small>
          </span>
          <span className="flex shrink-0 gap-2">
            <select value={t.step} className="rounded border border-gray-300"
              onChange={(e) => save(me, tasks.map((x) => x.id === t.id ? { ...x, step: Number(e.target.value) } : x))}>
              {STEPS.map((s, i) => <option key={s} value={i}>{s}</option>)}
            </select>
            <button aria-label="Delete task" onClick={() => save(me, tasks.filter((x) => x.id !== t.id))}>🗑️</button>
          </span>
        </div>
      ))}
    </details>
  )
}