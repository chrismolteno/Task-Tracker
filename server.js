require('dotenv').config();
const express = require('express');
const { neon } = require('@neondatabase/serverless');
const path = require('path');

const app = express();
const PORT = 3000;
const sql = neon(process.env.DATABASE_URL);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

async function ensureTable() {
  await sql`
    CREATE TABLE IF NOT EXISTS tasks (
      id          TEXT PRIMARY KEY,
      title       TEXT NOT NULL,
      due_date    TEXT NOT NULL,
      owner       TEXT NOT NULL,
      notes       TEXT DEFAULT '',
      created_at  TEXT NOT NULL,
      completed   BOOLEAN DEFAULT FALSE,
      completed_at TEXT,
      completed_by TEXT
    )
  `;
}

function rowToTask(row) {
  return {
    id: row.id,
    title: row.title,
    dueDate: row.due_date,
    owner: row.owner,
    notes: row.notes,
    createdAt: row.created_at,
    completed: row.completed,
    completedAt: row.completed_at,
    completedBy: row.completed_by,
  };
}

app.get('/api/tasks', async (req, res) => {
  const rows = await sql`SELECT * FROM tasks`;
  const all = rows.map(rowToTask);
  const active = all
    .filter(t => !t.completed)
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  const completed = all
    .filter(t => t.completed)
    .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));
  res.json({ active, completed });
});

app.post('/api/tasks', async (req, res) => {
  const { title, dueDate, owner, notes } = req.body;
  if (!title || !dueDate || !owner) {
    return res.status(400).json({ error: 'Title, due date, and owner are required.' });
  }
  const id = Date.now().toString();
  const createdAt = new Date().toISOString();
  await sql`
    INSERT INTO tasks (id, title, due_date, owner, notes, created_at)
    VALUES (${id}, ${title}, ${dueDate}, ${owner}, ${notes || ''}, ${createdAt})
  `;
  res.status(201).json({ id, title, dueDate, owner, notes: notes || '', createdAt, completed: false });
});

app.patch('/api/tasks/:id', async (req, res) => {
  const { id } = req.params;
  const { completed, completedBy } = req.body;

  if (completed) {
    if (!completedBy || !completedBy.trim()) {
      return res.status(400).json({ error: 'completedBy is required when completing a task.' });
    }
    const rows = await sql`
      UPDATE tasks
      SET completed = TRUE,
          completed_at = ${new Date().toISOString()},
          completed_by = ${completedBy.trim()}
      WHERE id = ${id}
      RETURNING *
    `;
    if (rows.length === 0) return res.status(404).json({ error: 'Task not found.' });
    return res.json(rowToTask(rows[0]));
  } else {
    const rows = await sql`
      UPDATE tasks
      SET completed = FALSE, completed_at = NULL, completed_by = NULL
      WHERE id = ${id}
      RETURNING *
    `;
    if (rows.length === 0) return res.status(404).json({ error: 'Task not found.' });
    return res.json(rowToTask(rows[0]));
  }
});

app.delete('/api/tasks/:id', async (req, res) => {
  const rows = await sql`DELETE FROM tasks WHERE id = ${id} RETURNING id`;
  if (rows.length === 0) return res.status(404).json({ error: 'Task not found.' });
  res.status(204).end();
});

ensureTable()
  .then(() => app.listen(PORT, () => console.log(`Task tracker running at http://localhost:${PORT}`)))
  .catch(err => { console.error('DB init failed:', err.message); process.exit(1); });
