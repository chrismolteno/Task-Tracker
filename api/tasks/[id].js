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
  const { id } = req.query;

  if (req.method === 'PATCH') {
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
  }

  if (req.method === 'DELETE') {
    const rows = await sql`DELETE FROM tasks WHERE id = ${id} RETURNING id`;
    if (rows.length === 0) return res.status(404).json({ error: 'Task not found.' });
    return res.status(204).end();
  }

  res.status(405).end();
};
