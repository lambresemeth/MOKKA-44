import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";

const db = new Database("business.db");

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    type TEXT NOT NULL, -- 'income' or 'expense'
    category TEXT NOT NULL, -- 'cash', 'mercadopago', 'supplier', 'employee', 'tax', 'extra'
    amount REAL NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  const getWhereClause = (period: string, month?: string, year?: string) => {
    let where = "";
    const params: any[] = [];

    if (period === "1d") {
      where = " WHERE date = date('now', 'localtime')";
    } else if (period === "7d") {
      where = " WHERE date >= date('now', 'localtime', '-6 days')";
    } else if (period === "30d") {
      where = " WHERE date >= date('now', 'localtime', '-29 days')";
    } else if (period === "1y") {
      where = " WHERE date >= date('now', 'localtime', '-364 days')";
    } else if (month && year) {
      where = " WHERE strftime('%m', date) = ? AND strftime('%Y', date) = ?";
      params.push(month.toString().padStart(2, '0'), year.toString());
    }
    return { where, params };
  };

  app.get("/api/transactions", (req, res) => {
    const { month, year, period } = req.query;
    const { where, params } = getWhereClause(period as string, month as string, year as string);
    
    const query = `SELECT * FROM transactions ${where} ORDER BY date DESC, id DESC`;
    const rows = db.prepare(query).all(...params);
    res.json(rows);
  });

  app.post("/api/transactions", (req, res) => {
    const { date, type, category, amount, description } = req.body;
    if (!date || !type || !category || !amount) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const info = db.prepare(`
      INSERT INTO transactions (date, type, category, amount, description)
      VALUES (?, ?, ?, ?, ?)
    `).run(date, type, category, amount, description || "");

    res.json({ id: info.lastInsertRowid });
  });

  app.delete("/api/transactions/:id", (req, res) => {
    db.prepare("DELETE FROM transactions WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.get("/api/balance", (req, res) => {
    const { month, year, period } = req.query;
    const { where, params } = getWhereClause(period as string, month as string, year as string);

    const summary = db.prepare(`
      SELECT 
        category,
        SUM(amount) as total
      FROM transactions
      ${where}
      GROUP BY category
    `).all(...params);

    const totals = db.prepare(`
      SELECT 
        type,
        SUM(amount) as total
      FROM transactions
      ${where}
      GROUP BY type
    `).all(...params);

    res.json({ summary, totals });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
