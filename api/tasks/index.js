const { kv } = require('@vercel/kv');

async function loadTasks() {
  const tasks = await kv.get('tasks');
  return tasks || [];
}

async function saveTasks(tasks) {
  await kv.set('tasks', tasks);
}

module.exports = async function handler(req, res) {
  if (req.method === 'GET') {
    const tasks = await loadTasks();
    const active = tasks
      .filter(t => !t.completed)
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    const completed = tasks
      .filter(t => t.completed)
      .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));
    return res.json({ active, completed });
  }

  if (req.method === 'POST') {
    const { title, dueDate, owner, notes } = req.body;
    if (!title || !dueDate || !owner) {
      return res.status(400).json({ error: 'Title, due date, and owner are required.' });
    }
    const tasks = await loadTasks();
    const task = {
      id: Date.now().toString(),
      title,
      dueDate,
      owner,
      notes: notes || '',
      createdAt: new Date().toISOString()
    };
    tasks.push(task);
    await saveTasks(tasks);
    return res.status(201).json(task);
  }

  res.status(405).end();
};
