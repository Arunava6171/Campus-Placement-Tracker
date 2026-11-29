const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const db = new sqlite3.Database('./database.sqlite', (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database successfully.');
    db.run(`
      CREATE TABLE IF NOT EXISTS placements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company TEXT NOT NULL,
        role TEXT NOT NULL,
        package_lpa REAL,
        status TEXT DEFAULT 'Applied',
        applied_date TEXT
      )
    `);
  }
});

app.get('/', (req, res) => {
  res.json({ message: 'Campus Placement Tracker API is running smoothly!' });
});

// Fetch all placement records
app.get('/api/placements', (req, res) => {
  db.all('SELECT * FROM placements ORDER BY id DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Add a new placement drive
app.post('/api/placements', (req, res) => {
  const { company, role, package_lpa, status, applied_date } = req.body;
  if (!company || !role) {
    return res.status(400).json({ error: 'Company and role are required.' });
  }
  const sql = `
    INSERT INTO placements (company, role, package_lpa, status, applied_date)
    VALUES (?, ?, ?, ?, ?)
  `;
  db.run(
    sql,
    [company, role, package_lpa || 0, status || 'Applied', applied_date || new Date().toISOString().split('T')[0]],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({
        id: this.lastID,
        company,
        role,
        package_lpa: package_lpa || 0,
        status: status || 'Applied',
        applied_date: applied_date || new Date().toISOString().split('T')[0],
      });
    }
  );
});

// Update application status
app.put('/api/placements/:id', (req, res) => {
  const { status } = req.body;
  db.run(
    'UPDATE placements SET status = ? WHERE id = ?',
    [status, req.params.id],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ updated: this.changes });
    }
  );
});

// Delete a record
app.delete('/api/placements/:id', (req, res) => {
  db.run('DELETE FROM placements WHERE id = ?', [req.params.id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ deleted: this.changes });
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on http://127.0.0.1:${PORT}`);
});