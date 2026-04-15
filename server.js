const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'tasks.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function loadTasks() {
  if (!fs.existsSync(DATA_FILE)) return [];
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function saveTasks(tasks) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(tasks, null, 2));
}

app.get('/api/tasks', (req, res) => {
  const tasks = loadTasks();
  const active = tasks.filter(t => !t.completed)
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  const completed = tasks.filter(t => t.completed)
    .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));
  res.json({ active, completed });
});

app.post('/api/tasks', (req, res) => {
  const { title, dueDate, owner, notes } = req.body;
  if (!title || !dueDate || !owner) {
    return res.status(400).json({ error: 'Title, due date, and owner are required.' });
  }
  const tasks = loadTasks();
  const task = {
    id: Date.now().toString(),
    title,
    dueDate,
    owner,
    notes: notes || '',
    createdAt: new Date().toISOString()
  };
  tasks.push(task);
  saveTasks(tasks);
  res.status(201).json(task);
});

app.patch('/api/tasks/:id', (req, res) => {
  const tasks = loadTasks();
  const idx = tasks.findIndex(t => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Task not found.' });

  const { completed, completedBy } = req.body;
  if (completed) {
    if (!completedBy || !completedBy.trim()) {
      return res.status(400).json({ error: 'completedBy is required when completing a task.' });
    }
    tasks[idx] = { ...tasks[idx], completed: true, completedAt: new Date().toISOString(), completedBy: completedBy.trim() };
  } else {
    tasks[idx] = { ...tasks[idx], completed: false, completedAt: null, completedBy: null };
  }

  saveTasks(tasks);
  res.json(tasks[idx]);
});

app.delete('/api/tasks/:id', (req, res) => {
  const tasks = loadTasks();
  const filtered = tasks.filter(t => t.id !== req.params.id);
  if (filtered.length === tasks.length) {
    return res.status(404).json({ error: 'Task not found.' });
  }
  saveTasks(filtered);
  res.status(204).end();
});

app.listen(PORT, () => {
  console.log(`Task tracker running at http://localhost:${PORT}`);
});
