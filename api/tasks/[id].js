const { kv } = require('@vercel/kv');

async function loadTasks() {
  const tasks = await kv.get('tasks');
  return tasks || [];
}

async function saveTasks(tasks) {
  await kv.set('tasks', tasks);
}

module.exports = async function handler(req, res) {
  const { id } = req.query;

  if (req.method === 'PATCH') {
    const tasks = await loadTasks();
    const idx = tasks.findIndex(t => t.id === id);
    if (idx === -1) return res.status(404).json({ error: 'Task not found.' });

    const { completed, completedBy } = req.body;
    if (completed) {
      if (!completedBy || !completedBy.trim()) {
        return res.status(400).json({ error: 'completedBy is required when completing a task.' });
      }
      tasks[idx] = {
        ...tasks[idx],
        completed: true,
        completedAt: new Date().toISOString(),
        completedBy: completedBy.trim()
      };
    } else {
      tasks[idx] = { ...tasks[idx], completed: false, completedAt: null, completedBy: null };
    }

    await saveTasks(tasks);
    return res.json(tasks[idx]);
  }

  if (req.method === 'DELETE') {
    const tasks = await loadTasks();
    const filtered = tasks.filter(t => t.id !== id);
    if (filtered.length === tasks.length) {
      return res.status(404).json({ error: 'Task not found.' });
    }
    await saveTasks(filtered);
    return res.status(204).end();
  }

  res.status(405).end();
};
