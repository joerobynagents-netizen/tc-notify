const path = require('path');
const fs = require('fs');
const initSqlJs = require('sql.js');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, '..', 'data', 'tc-notify.db');

let db = null;

async function initDatabase() {
  const dataDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const SQL = await initSqlJs();

  // Load existing DB or create new
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  // Enable foreign keys
  db.run('PRAGMA foreign_keys = ON');

  // Run schema
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.run(schema);

  save();

  console.log('[database] SQLite ready (sql.js)');
  return db;
}

function save() {
  if (!db) return;
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
}

// Wrapper to auto-save after writes
function run(sql, params) {
  if (!db) throw new Error('Database not initialised');
  db.run(sql, params);
  save();
}

function prepare(sql) {
  if (!db) throw new Error('Database not initialised');
  
  return {
    run(...params) {
      // Flatten params if first arg is an array
      const p = Array.isArray(params[0]) ? params[0] : params;
      db.run(sql, p);
      save();
      return { changes: db.getRowsModified() };
    },
    get(...params) {
      const p = Array.isArray(params[0]) ? params[0] : params;
      const stmt = db.prepare(sql);
      stmt.bind(p);
      if (stmt.step()) {
        const row = stmt.getAsObject();
        stmt.free();
        return row;
      }
      stmt.free();
      return undefined;
    },
    all(...params) {
      const p = Array.isArray(params[0]) ? params[0] : params;
      const stmt = db.prepare(sql);
      stmt.bind(p);
      const rows = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject());
      }
      stmt.free();
      return rows;
    },
  };
}

function exec(sql) {
  if (!db) throw new Error('Database not initialised');
  db.run(sql);
  save();
}

module.exports = {
  initDatabase,
  get db() { return db; },
  run,
  prepare,
  exec,
  save,
};
