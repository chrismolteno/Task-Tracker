const { neon } = require('@neondatabase/serverless');

function getDb() {
  return neon(process.env.DATABASE_URL);
}

async function ensureTable(sql) {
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

module.exports = async function handler(req, res) {
  const sql = getDb();
  await ensureTable(sql);

  if (req.method === 'GET') {
    const rows = await sql`SELECT * FROM tasks ORDER BY due_date ASC, created_at ASC`;
    const all = rows.map(rowToTask);
    const active = all
      .filter(t => !t.completed)
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    const completed = all
      .filter(t => t.completed)
      .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));
    return res.json({ active, completed });
  }

  if (req.method === 'POST') {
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
    return res.status(201).json({ id, title, dueDate, owner, notes: notes || '', createdAt, completed: false });
  }

  res.status(405).end();
};
