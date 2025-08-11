const express = require("express");
const fs = require("fs");
const sqlite3 = require("sqlite3").verbose();
const app = express();

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// ======== สร้างฐานข้อมูลจำลอง ========
const db = new sqlite3.Database(":memory:");
db.serialize(() => {
    db.run("CREATE TABLE users (username TEXT, password TEXT)");
    db.run("INSERT INTO users VALUES ('admin','123456'),('johnny','shop123'),('test','password')");
});

// ======== ฟังก์ชันบันทึก Log ========
function logActivity(type, data, req) {
    const logText = `
[${new Date().toISOString()}] [${type}]
IP: ${req.ip}
User-Agent: ${req.headers['user-agent']}
Data: ${JSON.stringify(data)}
========================================
`;
    fs.appendFileSync("bot_attack.log", logText);
    console.log(logText);
}

// ======== หน้า Login ที่มี SQL Injection ========
app.get("/", (req, res) => {
    res.send(`
        <h1>JohnnyShop Login</h1>
        <form method="POST" action="/login">
            <input name="username" placeholder="Username"><br>
            <input name="password" placeholder="Password"><br>
            <button type="submit">Login</button>
        </form>
    `);
});

app.post("/login", (req, res) => {
    const { username, password } = req.body;
    const query = `SELECT * FROM users WHERE username = '${username}' AND password = '${password}'`;

    logActivity("SQL Injection Attempt", { query }, req);

    db.all(query, [], (err, rows) => {
        if (rows.length > 0) {
            res.send(`<h1>Welcome ${rows[0].username}</h1>`);
        } else {
            res.send("<h1>Login failed</h1>");
        }
    });
});

// ======== ช่องโหว่ LFI ========
app.get("/view", (req, res) => {
    const file = req.query.file;
    logActivity("LFI Attempt", { file }, req);

    try {
        const content = fs.readFileSync(file, "utf8");
        res.send(`<pre>${content}</pre>`);
    } catch {
        res.send("File not found");
    }
});

// ======== ดักจับทุก Request อื่น ๆ ========
app.all("*", (req, res) => {
    logActivity("Request", { method: req.method, url: req.originalUrl, body: req.body }, req);
    res.status(404).send("Not Found");
});

// ======== เริ่มเซิร์ฟเวอร์ ========
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Honeypot running on port ${PORT}...`));
