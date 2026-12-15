var express = require("express");
var cors = require("cors");
var path = require("path");
require("dotenv").config({ path: "./config.env" });

// Native MongoDB Node.js driver (Mongoose is not used, as required by the coursework brief)
const { MongoClient, ObjectId } = require("mongodb");

// Build MongoDB Atlas connection string from environment variables
const uri =
    process.env.MONGODB_PREFIX +
    process.env.MONGODB_USERNAME +
    ":" +
    process.env.MONGODB_PASSWORD +
    process.env.MONGODB_URL;

const client = new MongoClient(uri);
const dbName = process.env.DB_NAME || "AfterSchool";
let db;

var app = express();

// Enable Cross-Origin Resource Sharing so GitHub Pages / localhost Front-End can call this API
app.use(cors());

// Parse incoming JSON request bodies
app.use(express.json());

// ---------------------------------------------------------------------------
// 1. LOGGER MIDDLEWARE (outputs every incoming request to the server console)
// ---------------------------------------------------------------------------
app.use(function (request, response, next) {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] In comes a ${request.method} request to: ${request.url}`);
    next();
});

// ---------------------------------------------------------------------------
// 2. STATIC FILE MIDDLEWARE (serves lesson images or returns 404 message)
// ---------------------------------------------------------------------------
var publicPath = path.resolve(__dirname, "staticFiles");
app.use("/images", express.static(publicPath));
app.use("/images", function (request, response) {
    response.status(404).send("Image not found!");
});

// Helper: attach teacher firstName and lastName to each lesson object
async function attachTeachers(lessons) {
    const teacherCollection = db.collection("teacher");
    const teachers = await teacherCollection.find({}).toArray();

    const teacherMap = {};
    for (const teacher of teachers) {
        teacherMap[String(teacher._id)] = teacher;
    }

    return lessons.map(function (lesson) {
        const teacher = teacherMap[String(lesson.teacherId)];
        return {
            ...lesson,
            teacherFirstName: teacher ? teacher.firstName : "Staff",
            teacherLastName: teacher ? teacher.lastName : "TBA"
        };
    });
}

// Helper: escape special characters for safe RegExp search
function escapeRegex(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ---------------------------------------------------------------------------
// 3. CORE REST API ROUTES
// ---------------------------------------------------------------------------

// Health-check root route
app.get("/", function (request, response) {
    response.json({
        status: "running",
        message: "CST3144 After-School Lessons API (M01049180)"
    });
});

// GET /lessons -> returns all lessons from MongoDB as JSON
app.get("/lessons", async function (request, response) {
    try {
        const collection = db.collection("lesson");
        const results = await collection.find({}).toArray();
        const lessonsWithTeachers = await attachTeachers(results);
        response.json(lessonsWithTeachers);
    } catch (error) {
        console.error("Error fetching lessons:", error);
        response.status(500).json({ error: "Failed to fetch lessons" });
    }
});

// POST /orders -> saves a new order into the "order" collection
app.post("/orders", async function (request, response) {
    try {
        const body = request.body;

        if (!body || !body.name || !body.phone || !Array.isArray(body.lessonIDs)) {
            return response.status(400).json({
                error: "Order must include name, phone, lessonIDs array, and spaces"
            });
        }

        const newOrder = {
            name: body.name,
            phone: body.phone,
            lessonIDs: body.lessonIDs,
            spaces: body.spaces,
            items: Array.isArray(body.items) ? body.items : [],
            createdAt: new Date().toISOString()
        };

        const collection = db.collection("order");
        const result = await collection.insertOne(newOrder);
        console.log("Order saved:", result);
        response.status(201).json(result);
    } catch (error) {
        console.error("Error saving order:", error);
        response.status(500).json({ error: "Failed to save order" });
    }
});

// PUT /lessons/:id -> updates any attribute(s) of a lesson in the "lesson" collection
app.put("/lessons/:id", async function (request, response) {
    try {
        const lessonId = request.params.id;
        if (!ObjectId.isValid(lessonId)) {
            return response.status(400).json({ error: "Invalid lesson ID format" });
        }

        const updatesBody = { ...request.body };
        // Never overwrite MongoDB's immutable _id field
        delete updatesBody._id;

        if (Object.keys(updatesBody).length === 0) {
            return response.status(400).json({ error: "No update fields provided" });
        }

        const collection = db.collection("lesson");
        const query = { _id: new ObjectId(lessonId) };
        const updates = { $set: updatesBody };

        const result = await collection.updateOne(query, updates);
        console.log("Lesson updated:", result);

        if (result.matchedCount === 0) {
            return response.status(404).json({ error: "Lesson not found" });
        }

        response.json(result);
    } catch (error) {
        console.error("Error updating lesson:", error);
        response.status(500).json({ error: "Failed to update lesson" });
    }
});

// ---------------------------------------------------------------------------
// 4. CHALLENGE TASK ROUTES
// ---------------------------------------------------------------------------

// [Challenge] Search Functionality: GET /search?q=...
// Searches across topic, location, price, space, and teacher name on the Back-End
app.get("/search", async function (request, response) {
    try {
        const q = (request.query.q || "").trim();
        const lessonCollection = db.collection("lesson");

        if (!q) {
            const allLessons = await lessonCollection.find({}).toArray();
            return response.json(await attachTeachers(allLessons));
        }

        const escaped = escapeRegex(q);
        const regex = new RegExp(escaped, "i");

        // Also find teachers whose first or last name matches the query
        const teacherCollection = db.collection("teacher");
        const matchingTeachers = await teacherCollection
            .find({
                $or: [{ firstName: regex }, { lastName: regex }]
            })
            .toArray();
        const matchingTeacherIds = matchingTeachers.map(function (t) {
            return t._id;
        });

        const searchFilter = {
            $or: [
                { topic: regex },
                { location: regex },
                {
                    $expr: {
                        $regexMatch: {
                            input: { $toString: "$price" },
                            regex: escaped,
                            options: "i"
                        }
                    }
                },
                {
                    $expr: {
                        $regexMatch: {
                            input: { $toString: "$space" },
                            regex: escaped,
                            options: "i"
                        }
                    }
                }
            ]
        };

        if (matchingTeacherIds.length > 0) {
            searchFilter.$or.push({ teacherId: { $in: matchingTeacherIds } });
        }

        const results = await lessonCollection.find(searchFilter).toArray();
        const lessonsWithTeachers = await attachTeachers(results);
        response.json(lessonsWithTeachers);
    } catch (error) {
        console.error("Error searching lessons:", error);
        response.status(500).json({ error: "Search failed" });
    }
});

// [Challenge] Teachers: GET /teachers -> returns all teachers
app.get("/teachers", async function (request, response) {
    try {
        const collection = db.collection("teacher");
        const teachers = await collection.find({}).toArray();
        response.json(teachers);
    } catch (error) {
        console.error("Error fetching teachers:", error);
        response.status(500).json({ error: "Failed to fetch teachers" });
    }
});

// [Challenge] Teachers: GET /teachers/:id/lessons -> returns all lessons taught by that teacher
app.get("/teachers/:id/lessons", async function (request, response) {
    try {
        const teacherId = request.params.id;
        if (!ObjectId.isValid(teacherId)) {
            return response.status(400).json({ error: "Invalid teacher ID format" });
        }

        const collection = db.collection("lesson");
        const results = await collection
            .find({ teacherId: new ObjectId(teacherId) })
            .toArray();
        const lessonsWithTeachers = await attachTeachers(results);
        response.json(lessonsWithTeachers);
    } catch (error) {
        console.error("Error fetching teacher lessons:", error);
        response.status(500).json({ error: "Failed to fetch lessons for teacher" });
    }
});

// [Challenge] Enrolment: GET /enrolment/:lessonid -> returns total spaces purchased for a lesson
app.get("/enrolment/:lessonid", async function (request, response) {
    try {
        const lessonId = request.params.lessonid;
        if (!ObjectId.isValid(lessonId)) {
            return response.status(400).json({ error: "Invalid lesson ID format" });
        }

        const orderCollection = db.collection("order");
        const orders = await orderCollection.find({}).toArray();

        let totalEnrolled = 0;

        for (const order of orders) {
            if (Array.isArray(order.items) && order.items.length > 0) {
                for (const item of order.items) {
                    if (String(item.lessonId) === lessonId) {
                        totalEnrolled += Number(item.spaces) || 0;
                    }
                }
            } else if (Array.isArray(order.lessonIDs)) {
                const matchCount = order.lessonIDs.filter(function (id) {
                    return String(id) === lessonId;
                }).length;

                if (
                    matchCount > 0 &&
                    order.lessonIDs.length === 1 &&
                    typeof order.spaces === "number"
                ) {
                    totalEnrolled += order.spaces;
                } else {
                    totalEnrolled += matchCount;
                }
            }
        }

        response.json({
            lessonId: lessonId,
            enrolment: totalEnrolled
        });
    } catch (error) {
        console.error("Error calculating enrolment:", error);
        response.status(500).json({ error: "Failed to calculate enrolment" });
    }
});

// Default 404 handler for any unrecognised routes
app.use(function (request, response) {
    response.status(404).send("Page not found!");
});

// Dynamic port for Render.com or localhost:3000
const port = process.env.PORT || 3000;

async function startServer() {
    try {
        await client.connect();
        db = client.db(dbName);
        console.log("Successfully connected to MongoDB Atlas database:", dbName);

        app.listen(port, function () {
            console.log("App started on port " + port);
        });
    } catch (error) {
        console.error("Failed to connect to MongoDB Atlas:", error);
        process.exit(1);
    }
}

startServer();
