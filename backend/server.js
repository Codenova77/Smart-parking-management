require("dns").setServers(["8.8.8.8", "8.8.4.4"]);

const express = require("express");
const { MongoClient } = require("mongodb");
const bcrypt = require("bcrypt");

const app = express();
const PORT = 3000;

const uri = "mongodb+srv://parkZen_user:projectpark123@cluster0.dlkvk6o.mongodb.net/";


const client = new MongoClient(uri);
// JSON data receive karne ke liye
app.use(express.json());

// Test route
app.get("/", (req, res) => {
    res.send("ParkZen Backend is Running! 🚗");
});

// Signup API
app.post("/api/signup", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: "All fields are required"
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                message: "Password must be at least 6 characters"
            });
        }

        const db = client.db("ParkZen");
        const users = db.collection("users");

        // Check if email already exists
        const existingUser = await users.findOne({
            email: email.toLowerCase().trim()
        });

        if (existingUser) {
            return res.status(400).json({
                message: "Email already registered"
            });
        }

        // Securely hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Save user in database
        const result = await users.insertOne({
            name: name.trim(),
            email: email.toLowerCase().trim(),
            password: hashedPassword,
            createdAt: new Date()
        });

        res.status(201).json({
            message: "Account created successfully! 💜",
            userId: result.insertedId
        });

    } catch (error) {
        console.error("Signup Error:", error);

        res.status(500).json({
            message: "Server error during signup"
        });
    }
});

// Connect MongoDB Database
async function connectDB() {
    try {
        await client.connect();

        const db = client.db("ParkZen");

        await db.command({ ping: 1 });

        console.log("MongoDB Connected Successfully! 💜");

        app.listen(PORT, () => {
            console.log(`ParkZen server running at http://localhost:${PORT}`);
        });

    } catch (error) {
        console.log("Database connection failed:", error);
    }
}

connectDB();