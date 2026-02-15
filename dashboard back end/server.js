require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');  // <-- Add this
const path = require('path');
const app = express();
const port = process.env.PORT || 3000;

// ----------------- Enable CORS -----------------
app.use(cors({
  origin: process.env.FRONTEND_URL?.split(',') || ['http://localhost:4200'],
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type']
}));

app.use(express.json());

// --- MySQL Pool Helper ---
function createPool(database) {
  return mysql.createPool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });
}

// --- Pools ---
const pool = createPool(process.env.DB_NAME);               // ki_webstats
const poolPolicies = createPool(process.env.DB_POLICIES_NAME); // ki_policy_services

// --- Helper: convert ISO to MySQL datetime ---
function toMySQLDateTime(isoString) {
  return new Date(isoString).toISOString().slice(0, 19).replace('T', ' ');
}

// ---------------- ROUTES ---------------- //

// Health check
app.get('/', (req, res) => {
  res.send('Yoorsense Backend is running!');
});
// ---------------- CLEANUP ROUTES ---------------- //

// Clean raw events
// Clean raw events
app.delete('/events/cleanup', async (req, res) => {
  try {
    await pool.query(`DELETE FROM events_raw`);
    res.json({ status: 'success', message: 'All records deleted from events_raw' });
  } catch (err) {
    console.error('Error cleaning events_raw:', err);
    res.status(500).json({ error: 'Failed to clean events_raw' });
  }
});

// Clean aggregated events
app.delete('/aggregated-events/cleanup', async (req, res) => {
  try {
    await pool.query(`DELETE FROM events_aggregated`);
    res.json({ status: 'success', message: 'All records deleted from events_aggregated' });
  } catch (err) {
    console.error('Error cleaning events_aggregated:', err);
    res.status(500).json({ error: 'Failed to clean events_aggregated' });
  }
});


// Policies summary
app.get('/policies/summary', async (req, res) => {
  try {
    const [rows] = await poolPolicies.query(`
      SELECT product,
        COUNT(*) AS total_active,
        SUM(CASE WHEN DATE(timestamp_created) = CURDATE() AND status = 'A' THEN 1 ELSE 0 END) AS today,
        SUM(CASE WHEN YEARWEEK(timestamp_created, 1) = YEARWEEK(CURDATE(), 1) AND status = 'A' THEN 1 ELSE 0 END) AS this_week,
        SUM(CASE WHEN YEAR(timestamp_created) = YEAR(CURDATE())
                  AND MONTH(timestamp_created) = MONTH(CURDATE()) AND status = 'A' THEN 1 ELSE 0 END) AS this_month,
        SUM(CASE WHEN YEAR(timestamp_created) = YEAR(CURDATE()) AND status = 'A' THEN 1 ELSE 0 END) AS this_year,
        SUM(CASE WHEN status = 'P' THEN 1 ELSE 0 END) AS pending_policies
      FROM policy
      WHERE product IN ('SME','PA','EBOND','TP')
        AND status IN ('A','P')
      GROUP BY product
    `);

    res.json({ status: 'success', data: rows });
  } catch (err) {
    console.error('Error fetching policy summary:', err);
    res.status(500).json({ error: 'Failed to fetch policy summary' });
  }
});
app.get('/fetchstats.js', (req, res) => {
  res.type('application/javascript'); // <- ensures correct MIME
  res.sendFile(path.join(__dirname, 'fetchstats.js'));
});
// Policies monthly
app.get('/policies/monthly', async (req, res) => {
  try {
    const [rows] = await poolPolicies.query(`
      SELECT
        MONTH(timestamp_created) AS month_num,
        DATE_FORMAT(timestamp_created, '%b') AS month_name,
        product,
        SUM(CASE WHEN status = 'A' THEN 1 ELSE 0 END) AS active_policies,
        GROUP_CONCAT(CASE WHEN status = 'A' THEN policy_no END) AS active_policy_nos,
        SUM(CASE WHEN status = 'P' THEN 1 ELSE 0 END) AS pending_policies,
        GROUP_CONCAT(CASE WHEN status = 'P' THEN policy_no END) AS pending_policy_nos
      FROM policy
      WHERE YEAR(timestamp_created) = YEAR(CURDATE())
        AND status IN ('A','P')
        AND product IN ('SME','PA','EBOND','TP')
      GROUP BY month_num, month_name, product
      ORDER BY month_num, product;
    `);

    const formatted = rows.map(r => ({
      month_num: r.month_num,
      month_name: r.month_name,
      product: r.product,
      active_policies: r.active_policies,
      active_policy_nos: r.active_policy_nos ? r.active_policy_nos.split(',') : [],
      pending_policies: r.pending_policies,
      pending_policy_nos: r.pending_policy_nos ? r.pending_policy_nos.split(',') : []
    }));

    res.json({ status: 'success', data: formatted });
  } catch (err) {
    console.error('Error fetching monthly policy summary:', err);
    res.status(500).json({ error: 'Failed to fetch monthly summary' });
  }
});

// Insert event
app.post('/events', async (req, res) => {
  try {
    const { timestamp, event_type, product, page_url, user_id, metadata } = req.body;

    if (!timestamp || !event_type || !page_url) {
      return res.status(400).json({ error: 'timestamp, event_type, and page_url are required' });
    }

    const mysqlTimestamp = toMySQLDateTime(timestamp);

    const [result] = await pool.query(
      `INSERT INTO events_raw (timestamp, event_type, product, page_url, user_id, metadata)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        mysqlTimestamp,
        event_type,
        product,
        page_url,
        user_id || null,
        metadata ? JSON.stringify(metadata) : null
      ]
    );

    res.json({ status: 'success', event_id: result.insertId });
  } catch (err) {
    console.error('Error inserting event:', err);
    res.status(500).json({ error: 'Failed to insert event' });
  }
});

// Aggregate events
app.post('/aggregate', async (req, res) => {
  try {
    const { start_date, end_date } = req.body;

    if (!start_date || !end_date) {
      return res.status(400).json({ error: 'start_date and end_date are required (YYYY-MM-DD)' });
    }

    const [result] = await pool.query(
      `INSERT INTO events_aggregated (date, page_url, product, event_type, total_events, unique_users, bounces)
       SELECT
           DATE(timestamp) AS date,
           page_url,
           product,
           event_type,
           COUNT(*) AS total_events,
           COUNT(DISTINCT user_id) AS unique_users,
           SUM(CASE WHEN session_event_counts.cnt = 1 THEN 1 ELSE 0 END) AS bounces
       FROM events_raw
       JOIN (
           SELECT JSON_UNQUOTE(JSON_EXTRACT(metadata, '$.session_id')) AS session_id,
                  DATE(timestamp) AS session_date,
                  COUNT(*) AS cnt
           FROM events_raw
           WHERE JSON_EXTRACT(metadata, '$.session_id') IS NOT NULL
           GROUP BY session_id, DATE(timestamp)
       ) AS session_event_counts
         ON JSON_UNQUOTE(JSON_EXTRACT(events_raw.metadata, '$.session_id')) = session_event_counts.session_id
        AND DATE(events_raw.timestamp) = session_event_counts.session_date
       WHERE timestamp BETWEEN ? AND ?
       GROUP BY DATE(timestamp), page_url, product, event_type
       ON DUPLICATE KEY UPDATE
         total_events = VALUES(total_events),
         unique_users = VALUES(unique_users),
         bounces = VALUES(bounces);`,
      [start_date + ' 00:00:00', end_date + ' 23:59:59']
    );

    res.json({ status: 'aggregation_completed', rows_affected: result.affectedRows });
  } catch (err) {
    console.error('Error running aggregation:', err);
    res.status(500).json({ error: 'Failed to aggregate data' });
  }
});

// Get aggregated events
app.get('/aggregated-events', async (req, res) => {
  try {
    const { start_date, end_date } = req.query;

    if (!start_date || !end_date) {
      return res.status(400).json({ error: 'start_date and end_date are required' });
    }

    const [rows] = await pool.query(`
      SELECT
        DATE(CONVERT_TZ(date, '+00:00', '+05:30')) AS date,
        page_url,
        product,
        event_type,
        SUM(total_events) AS total_events,
        SUM(unique_users) AS unique_users,
        SUM(bounces) AS bounces
      FROM events_aggregated
      WHERE date BETWEEN ? AND ?
      GROUP BY date, page_url, product, event_type
      ORDER BY date, page_url, product, event_type
    `, [start_date, end_date]);

    const formatted = rows.map(r => ({
      date: r.date,
      page_url: r.page_url,
      product: r.product,
      event_type: r.event_type,
      total_events: Number(r.total_events),
      unique_users: Number(r.unique_users),
      bounces: Number(r.bounces)
    }));

    res.json(formatted);
  } catch (err) {
    console.error('Error fetching aggregated events:', err);
    res.status(500).json({ error: 'Failed to fetch aggregated data' });
  }
});
// ---------------- SEEDING ROUTE ---------------- //
app.post('/events/seed', async (req, res) => {
  try {
    const {
      days = 30,
      eventsPerDay = 50,
      products = ['SME', 'PA'],
      users = ['Saheer', 'Zara','Asad', 'Kylie'],
      eventTypes = ['click', 'keydown','product_nav_click','dashboard_nav_click'],
      pages = ['/home', '/about', '/contact', '/pricing', '/more','/quatation','/summery'],
      browsers = ['Chrome', 'Firefox', 'Safari', 'Edge'],
      countries = ['LK', 'IN', 'US', 'SG'],
      bounceRateMin = 5,  // minimum % bounce per page per day
      bounceRateMax = 15  // maximum % bounce per page per day
    } = req.body;

    const today = new Date();
    const start = new Date(today);
    start.setDate(today.getDate() - (days - 1));

    const inserts = [];

    for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
      const dayStr = d.toISOString().slice(0, 10);

      // Create sessions, most sessions have multiple events
      const sessions = [];
      const totalSessions = Math.ceil(eventsPerDay / 5);
      for (let s = 0; s < totalSessions; s++) {
        sessions.push('S' + Math.floor(Math.random() * 1000).toString().padStart(3, '0'));
      }

      // 1️⃣ Regular events
      for (let i = 0; i < eventsPerDay; i++) {
        const product = products[Math.floor(Math.random() * products.length)];
        const event_type = eventTypes[Math.floor(Math.random() * eventTypes.length)];
        const page_url = pages[Math.floor(Math.random() * pages.length)];
        const user_id = users[Math.floor(Math.random() * users.length)];
        const browser = browsers[Math.floor(Math.random() * browsers.length)];
        const country = countries[Math.floor(Math.random() * countries.length)];
        const session_id = sessions[Math.floor(Math.random() * sessions.length)];

        const timestamp = `${dayStr} ${String(Math.floor(Math.random() * 23)).padStart(2, '0')}:${String(Math.floor(Math.random() * 59)).padStart(2, '0')}:00`;
        const metadata = JSON.stringify({ browser, country, session_id });

        inserts.push([timestamp, event_type, product, page_url, user_id, metadata]);
      }

      // 2️⃣ Dynamic bounces: 5–15% of events per page
      for (const page of pages) {
        const bouncesForPage = Math.max(1, Math.floor(eventsPerDay * (Math.random() * (bounceRateMax - bounceRateMin) + bounceRateMin) / 100));

        for (let b = 0; b < bouncesForPage; b++) {
          const product = products[Math.floor(Math.random() * products.length)];
          const event_type = eventTypes[Math.floor(Math.random() * eventTypes.length)];
          const user_id = users[Math.floor(Math.random() * users.length)];
          const browser = browsers[Math.floor(Math.random() * browsers.length)];
          const country = countries[Math.floor(Math.random() * countries.length)];
          const session_id = 'S' + Math.floor(Math.random() * 10000).toString().padStart(4, '0'); // single-event session

          const timestamp = `${dayStr} ${String(Math.floor(Math.random() * 23)).padStart(2, '0')}:${String(Math.floor(Math.random() * 59)).padStart(2, '0')}:00`;
          const metadata = JSON.stringify({ browser, country, session_id });

          inserts.push([timestamp, event_type, product, page, user_id, metadata]);
        }
      }
    }

    const [result] = await pool.query(
      `INSERT INTO events_raw (timestamp, event_type, product, page_url, user_id, metadata) VALUES ?`,
      [inserts]
    );

    res.json({
      status: 'success',
      message: `Seeded ${inserts.length} events with realistic bounce rates for last ${days} days`,
      inserted_rows: result.affectedRows
    });

  } catch (err) {
    console.error('Error seeding events_raw:', err);
    res.status(500).json({ error: 'Failed to seed events_raw' });
  }
});







// ---------------- GRACEFUL SHUTDOWN ---------------- //

async function shutdown(signal) {
  try {
    console.log(`\n${signal} received. Closing DB pools... (PID: ${process.pid})`);
    await pool.end();
    await poolPolicies.end();
    console.log(`DB pools closed. Worker ${process.pid} exiting.`);
    process.exit(0);
  } catch (err) {
    console.error('Error during shutdown:', err);
    process.exit(1);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// ---------------- START SERVER ---------------- //
app.listen(port, () => {
  console.log(`Worker ${process.pid} - Yoorsense Backend listening at http://localhost:${port}`);
});
