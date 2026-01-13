
const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');
const babel = require('@babel/core');
const nodemailer = require('nodemailer');
const https = require('https');

const app = express();
app.use(cors());
app.use(bodyParser.json());

const publicPath = path.resolve(__dirname);

// --- MIDDLEWARE DE TRANSPILACIÓN ---
app.use((req, res, next) => {
    let relativePath = req.path;
    if (relativePath.endsWith('/')) return next();
    let filePath = path.join(publicPath, relativePath);
    let finalPath = null;
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        if (filePath.endsWith('.ts') || filePath.endsWith('.tsx')) finalPath = filePath;
    } else if (!path.extname(filePath)) {
        if (fs.existsSync(filePath + '.ts')) finalPath = filePath + '.ts';
        else if (fs.existsSync(filePath + '.tsx')) finalPath = filePath + '.tsx';
    }
    if (finalPath) {
        try {
            const code = fs.readFileSync(finalPath, 'utf8');
            const result = babel.transform(code, {
                filename: finalPath,
                presets: [['@babel/preset-react', { runtime: 'automatic' }], '@babel/preset-typescript'],
                sourceMaps: 'inline', sourceType: 'module'
            });
            res.setHeader('Content-Type', 'application/javascript; charset=UTF-8');
            return res.send(result.code);
        } catch (err) {
            return res.status(500).send(`console.error("Error transpilando ${relativePath}: ${err.message}");`);
        }
    }
    next();
});

app.use(express.static(publicPath));

const dbConfig = {
    host: '127.0.0.1', port: 3306, user: 'root', password: 'Pepe$2212$', database: 'finanza-test',
    waitForConnections: true, connectionLimit: 10, queueLimit: 0
};

let pool;

async function sendTelegramMessage(token, chatId, text) {
    return new Promise((resolve, reject) => {
        const data = JSON.stringify({ chat_id: chatId.toString().trim(), text: text, parse_mode: 'Markdown' });
        const req = https.request(`https://api.telegram.org/bot${token.toString().trim()}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }
        }, (res) => {
            let body = '';
            res.on('data', (chunk) => body += chunk);
            res.on('end', () => {
                try {
                    const parsed = JSON.parse(body);
                    if (parsed.ok) resolve(parsed);
                    else reject(new Error(parsed.description || 'Error de Telegram API'));
                } catch (e) { reject(new Error('Respuesta inválida de Telegram')); }
            });
        });
        req.on('error', (e) => reject(e));
        req.write(data);
        req.end();
    });
}

async function notifyTransaction(userId, tx, isUpdate = false) {
    try {
        if (!tx.dueDate || !pool) return;
        const [prefsRows] = await pool.execute('SELECT * FROM preferences WHERE userId = ?', [userId]);
        if (prefsRows.length === 0) return;
        const prefs = prefsRows[0];
        if (prefs.telegramEnabled && prefs.telegramBotToken && prefs.telegramChatId) {
            const statusLabel = tx.status === 'PAID' ? '✅ PAGADO' : '⏳ PENDIENTE';
            const typeLabel = tx.type === 'INCOME' ? '💰 INGRESO' : tx.type === 'EXPENSE' ? '💸 EGRESO' : '🔄 TRANSFERENCIA';
            const action = isUpdate ? 'Actualización de' : 'Nuevo';
            const message = `🔔 *FinanzaSmart: ${action} Vencimiento*\n\n📌 *Desc:* ${tx.description}\n🏷️ *Cat:* ${tx.category}\n${typeLabel}: *${tx.amount} ${tx.currency}*\n📅 *Vence:* ${tx.dueDate}\n📊 *Estado:* ${statusLabel}`;
            await sendTelegramMessage(prefs.telegramBotToken, prefs.telegramChatId, message);
        }
    } catch (err) { console.error('Error notificando:', err); }
}

async function runMigrations() {
    if (!pool) return;
    try {
        const [txCols] = await pool.execute('SHOW COLUMNS FROM transactions');
        const colNames = txCols.map(c => c.Field);
        if (!colNames.includes('isSyncedToCalendar')) {
            await pool.execute('ALTER TABLE transactions ADD COLUMN isSyncedToCalendar TINYINT(1) DEFAULT 0');
        }
        if (!colNames.includes('toAccountId')) {
            await pool.execute('ALTER TABLE transactions ADD COLUMN toAccountId VARCHAR(50) DEFAULT NULL');
        }
    } catch (err) { console.error('Migration error:', err); }
}

async function initDB() {
    try {
        // Intento de conexión inicial sin base de datos para asegurar existencia
        const setupConn = await mysql.createConnection({
            host: dbConfig.host,
            port: dbConfig.port,
            user: dbConfig.user,
            password: dbConfig.password
        });
        await setupConn.query(`CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\``);
        await setupConn.end();

        pool = await mysql.createPool(dbConfig);
        await pool.execute('SELECT 1');
        await runMigrations();
        console.log('✅ DB Conectada y Validada');
    } catch (err) { 
        console.error('❌ Error crítico de DB:', err.message); 
        pool = null; 
    }
}

const isAdminCheck = async (userId) => {
    if (!pool) return userId === 'admin-id';
    const [rows] = await pool.execute('SELECT isAdmin FROM users WHERE id = ?', [userId]);
    if (rows.length === 0) return false;
    return rows[0].isAdmin == 1 || rows[0].isAdmin === true;
};

// --- ENDPOINTS ---
app.get('/api/system-admin-status', async (req, res) => {
    if (!pool) return res.json({ anyAdminActive: true, defaultAdminActive: true });
    try {
        const [anyAdminRows] = await pool.execute('SELECT id FROM users WHERE isAdmin = TRUE AND isActive = TRUE');
        const [defaultAdminRows] = await pool.execute('SELECT isActive FROM users WHERE id = ?', ['admin-id']);
        res.json({ 
            anyAdminActive: anyAdminRows.length > 0,
            defaultAdminActive: defaultAdminRows.length > 0 && Number(defaultAdminRows[0].isActive) === 1
        });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/login', async (req, res) => {
    const { identifier, password } = req.body;
    if (!pool) {
        if (identifier.toUpperCase() === 'ADMIN' && password.toUpperCase() === 'ADMIN') {
            return res.json({ id: 'admin-id', username: 'ADMIN', email: 'admin@finanzasmart.ai', isAdmin: true, isActive: true });
        }
        return res.status(503).json({ error: 'Servicio de base de datos no disponible' });
    }
    try {
        const [rows] = await pool.execute(
            'SELECT id, username, email, isAdmin, isActive FROM users WHERE (email = ? OR username = ?) AND password = ?',
            [identifier, identifier, password]
        );
        if (rows.length > 0) {
            if (!rows[0].isActive) return res.status(401).json({ error: 'Esta cuenta ha sido desactivada' });
            res.json({ id: rows[0].id, username: rows[0].username, email: rows[0].email, isAdmin: Boolean(rows[0].isAdmin), isActive: Boolean(rows[0].isActive) });
        } else res.status(401).json({ error: 'Credenciales inválidas' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/register', async (req, res) => {
    const { username, email, password, isAdmin } = req.body;
    const id = Math.random().toString(36).substr(2, 9);
    if (!pool) return res.status(503).json({ error: 'Base de datos no disponible' });
    try {
        await pool.execute('INSERT INTO users (id, username, email, password, isAdmin, isActive) VALUES (?, ?, ?, ?, ?, TRUE)', [id, username, email, password, isAdmin ? 1 : 0]);
        res.json({ id, username, email, isAdmin: !!isAdmin, isActive: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/users', async (req, res) => {
    if (!pool) return res.json([]);
    try {
        const [rows] = await pool.execute('SELECT id, username, email, isAdmin, isActive FROM users');
        res.json(rows.map(r => ({ ...r, isAdmin: !!r.isAdmin, isActive: !!r.isActive })));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.patch('/api/users/:userId', async (req, res) => {
    const userId = req.params.userId;
    const body = req.body;
    if (!pool) return res.status(503).json({ error: 'Base de datos no disponible' });
    try {
        const fields = [];
        const params = [];
        if (body.username !== undefined && body.username !== null) { fields.push('username=?'); params.push(String(body.username)); }
        if (body.email !== undefined && body.email !== null) { fields.push('email=?'); params.push(String(body.email)); }
        if (body.password !== undefined && body.password !== null && body.password !== '') { fields.push('password=?'); params.push(String(body.password)); }
        if (body.isAdmin !== undefined && body.isAdmin !== null) { fields.push('isAdmin=?'); params.push(body.isAdmin ? 1 : 0); }
        if (body.isActive !== undefined && body.isActive !== null) { fields.push('isActive=?'); params.push(body.isActive ? 1 : 0); }
        if (fields.length === 0) return res.json({ success: true });
        params.push(String(userId));
        await pool.execute(`UPDATE users SET ${fields.join(', ')} WHERE id=?`, params);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/users/:userId', async (req, res) => {
    if (!pool) return res.status(503).json({ error: 'Base de datos no disponible' });
    try {
        await pool.execute('DELETE FROM users WHERE id = ?', [req.params.userId]);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/transactions/:userId', async (req, res) => {
    const userId = req.params.userId;
    if (!pool) return res.status(503).json({ error: 'Servicio de base de datos no disponible' });
    try {
        const isAdmin = await isAdminCheck(userId);
        let rows;
        if (isAdmin) [rows] = await pool.execute('SELECT * FROM transactions ORDER BY date DESC');
        else [rows] = await pool.execute('SELECT * FROM transactions WHERE userId = ? ORDER BY date DESC', [userId]);
        res.json(rows.map(r => ({ ...r, amount: Number(r.amount), isSyncedToCalendar: !!r.isSyncedToCalendar })));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/transactions', async (req, res) => {
    const { userId, accountId, toAccountId, description, amount, currency, type, category, date, dueDate, status, isSyncedToCalendar } = req.body;
    const id = Math.random().toString(36).substr(2, 9);
    if (!pool) return res.status(503).json({ error: 'Base de datos no disponible' });
    try {
        await pool.execute(
            'INSERT INTO transactions (id, userId, accountId, toAccountId, description, amount, currency, type, category, date, dueDate, status, isSyncedToCalendar) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', 
            [id, userId, accountId, toAccountId || null, description, amount, currency, type, category, date, dueDate || null, status, isSyncedToCalendar ? 1 : 0]
        );
        notifyTransaction(userId, req.body, false);
        res.json({ id, ...req.body });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.patch('/api/transactions/:userId/:id', async (req, res) => {
    const { description, amount, type, accountId, toAccountId, currency, category, date, dueDate, status, isSyncedToCalendar } = req.body;
    if (!pool) return res.status(503).json({ error: 'Base de datos no disponible' });
    try {
        await pool.execute(
            'UPDATE transactions SET description=?, amount=?, type=?, accountId=?, toAccountId=?, currency=?, category=?, date=?, dueDate=?, status=?, isSyncedToCalendar=? WHERE id=?', 
            [description, amount, type, accountId, toAccountId || null, currency, category, date, dueDate || null, status, isSyncedToCalendar ? 1 : 0, req.params.id]
        );
        notifyTransaction(req.params.userId, req.body, true);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.patch('/api/transactions/:userId/:id/status', async (req, res) => {
    if (!pool) return res.status(503).json({ error: 'Base de datos no disponible' });
    try {
        await pool.execute('UPDATE transactions SET status=? WHERE id=?', [req.body.status, req.params.id]);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/transactions/:userId/:id', async (req, res) => {
    if (!pool) return res.status(503).json({ error: 'Base de datos no disponible' });
    try {
        await pool.execute('DELETE FROM transactions WHERE id = ?', [req.params.id]);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/accounts/:userId', async (req, res) => {
    if (!pool) return res.status(503).json({ error: 'Servicio de base de datos no disponible' });
    try {
        const isAdmin = await isAdminCheck(req.params.userId);
        let rows;
        if (isAdmin) [rows] = await pool.execute('SELECT * FROM accounts');
        else [rows] = await pool.execute('SELECT * FROM accounts WHERE userId = ?', [req.params.userId]);
        res.json(rows.map(r => ({ ...r, initialBalance: Number(r.initialBalance) })));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/accounts', async (req, res) => {
    const { userId, name, currency, initialBalance } = req.body;
    const id = Math.random().toString(36).substr(2, 9);
    if (!pool) return res.status(503).json({ error: 'Base de datos no disponible' });
    try {
        await pool.execute('INSERT INTO accounts (id, userId, name, currency, initialBalance) VALUES (?, ?, ?, ?, ?)', [id, userId, name, currency, initialBalance]);
        res.json({ id, ...req.body });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.patch('/api/accounts/:userId/:id', async (req, res) => {
    const { name, currency, initialBalance } = req.body;
    if (!pool) return res.status(503).json({ error: 'Base de datos no disponible' });
    try {
        await pool.execute('UPDATE accounts SET name=?, currency=?, initialBalance=? WHERE id=?', [name, currency, initialBalance, req.params.id]);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/accounts/:userId/:id', async (req, res) => {
    if (!pool) return res.status(503).json({ error: 'Base de datos no disponible' });
    try {
        await pool.execute('DELETE FROM accounts WHERE id = ?', [req.params.id]);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/categories/:userId', async (req, res) => {
    if (!pool) return res.status(503).json({ error: 'Servicio de base de datos no disponible' });
    try {
        const [rows] = await pool.execute('SELECT * FROM categories WHERE userId = ? OR userId = "admin-id"', [req.params.userId]);
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/categories', async (req, res) => {
    const { userId, name, type, color } = req.body;
    const id = Math.random().toString(36).substr(2, 9);
    if (!pool) return res.status(503).json({ error: 'Base de datos no disponible' });
    try {
        await pool.execute('INSERT INTO categories (id, userId, name, type, color) VALUES (?, ?, ?, ?, ?)', [id, userId, name, type, color]);
        res.json({ id, ...req.body });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.patch('/api/categories/:userId/:id', async (req, res) => {
    const { name, type, color } = req.body;
    if (!pool) return res.status(503).json({ error: 'Base de datos no disponible' });
    try {
        await pool.execute('UPDATE categories SET name=?, type=?, color=? WHERE id=?', [name, type, color, req.params.id]);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/categories/:userId/:id', async (req, res) => {
    if (!pool) return res.status(503).json({ error: 'Base de datos no disponible' });
    try {
        await pool.execute('DELETE FROM categories WHERE id = ?', [req.params.id]);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/preferences/:userId', async (req, res) => {
    if (!pool) return res.status(503).json({ error: 'Servicio de base de datos no disponible' });
    try {
        const [rows] = await pool.execute('SELECT * FROM preferences WHERE userId = ?', [req.params.userId]);
        if (rows.length === 0) return res.json({ currency: 'ARS', enableNotifications: true, autoCalendar: true });
        const prefs = rows[0];
        res.json({ ...prefs, enableNotifications: !!prefs.enableNotifications, autoCalendar: !!prefs.autoCalendar, smtpSecure: !!prefs.smtpSecure, telegramEnabled: !!prefs.telegramEnabled });
    } catch (err) { res.json({ currency: 'ARS' }); }
});

app.post('/api/preferences/:userId', async (req, res) => {
    const userId = req.params.userId;
    const { currency, enableNotifications, notificationEmail, autoCalendar, publicUrl, smtpHost, smtpPort, smtpUser, smtpPass, smtpSecure, telegramEnabled, telegramBotToken, telegramChatId } = req.body;
    if (!pool) return res.status(503).json({ error: 'Base de datos no disponible' });
    try {
        const query = `INSERT INTO preferences (userId, currency, enableNotifications, notificationEmail, autoCalendar, publicUrl, smtpHost, smtpPort, smtpUser, smtpPass, smtpSecure, telegramEnabled, telegramBotToken, telegramChatId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE currency=?, enableNotifications=?, notificationEmail=?, autoCalendar=?, publicUrl=?, smtpHost=?, smtpPort=?, smtpUser=?, smtpPass=?, smtpSecure=?, telegramEnabled=?, telegramBotToken=?, telegramChatId=?`;
        const params = [userId, currency, enableNotifications?1:0, notificationEmail, autoCalendar?1:0, publicUrl, smtpHost, smtpPort, smtpUser, smtpPass, smtpSecure?1:0, telegramEnabled?1:0, telegramBotToken, telegramChatId, currency, enableNotifications?1:0, notificationEmail, autoCalendar?1:0, publicUrl, smtpHost, smtpPort, smtpUser, smtpPass, smtpSecure?1:0, telegramEnabled?1:0, telegramBotToken, telegramChatId];
        await pool.execute(query, params);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/notifications/test-telegram', async (req, res) => {
    const { token, chatId } = req.body;
    try {
        await sendTelegramMessage(token, chatId, "✅ ¡Hola! Tu bot de *FinanzaSmart* está configurado correctamente 🚀");
        res.json({ message: 'Mensaje enviado.' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/notifications/test-smtp', async (req, res) => {
    const { host, port, user, pass, secure, targetEmail } = req.body;
    try {
        const transporter = nodemailer.createTransport({ host, port: parseInt(port), secure: secure === true, auth: { user, pass }, tls: { rejectUnauthorized: false } });
        await transporter.verify();
        await transporter.sendMail({ from: `"FinanzaSmart AI" <${user}>`, to: targetEmail, subject: '🚀 Prueba SMTP', text: '¡Prueba Exitosa!' });
        res.json({ message: 'Correo enviado.' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.all('/api/*', (req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));
app.get('*', (req, res) => res.sendFile(path.join(publicPath, 'index.html')));

function startServer(port) {
    app.listen(port, '0.0.0.0', () => {
        console.log(`🚀 Servidor en puerto ${port}`);
        initDB();
    }).on('error', (err) => { if (err.code === 'EADDRINUSE') startServer(port + 1); });
}
startServer(process.env.PORT || 3001);
