require("dotenv").config({ path: "./config.env" });
const { MongoClient, ObjectId } = require("mongodb");

const uri =
    process.env.MONGODB_PREFIX +
    process.env.MONGODB_USERNAME +
    ":" +
    process.env.MONGODB_PASSWORD +
    process.env.MONGODB_URL;

const dbName = process.env.DB_NAME || "AfterSchool";

// Fixed ObjectIds so teacher-lesson links and Postman tests stay consistent
const teacherIds = {
    sarah: new ObjectId("675000000000000000000101"),
    david: new ObjectId("675000000000000000000102"),
    priya: new ObjectId("675000000000000000000103"),
    omar: new ObjectId("675000000000000000000104"),
    elena: new ObjectId("675000000000000000000105")
};

const teachers = [
    { _id: teacherIds.sarah, firstName: "Sarah", lastName: "Jenkins" },
    { _id: teacherIds.david, firstName: "David", lastName: "Patel" },
    { _id: teacherIds.priya, firstName: "Priya", lastName: "Sharma" },
    { _id: teacherIds.omar, firstName: "Omar", lastName: "Hassan" },
    { _id: teacherIds.elena, firstName: "Elena", lastName: "Garcia" }
];

const lessonIds = {
    mathHendon: new ObjectId("675000000000000000000201"),
    mathColindale: new ObjectId("675000000000000000000202"),
    english: new ObjectId("675000000000000000000203"),
    science: new ObjectId("675000000000000000000204"),
    music: new ObjectId("675000000000000000000205"),
    art: new ObjectId("675000000000000000000206"),
    coding: new ObjectId("675000000000000000000207"),
    robotics: new ObjectId("675000000000000000000208"),
    chess: new ObjectId("675000000000000000000209"),
    drama: new ObjectId("675000000000000000000210"),
    football: new ObjectId("675000000000000000000211"),
    spanish: new ObjectId("675000000000000000000212")
};

// 12 after-school lessons, each starting with 5 spaces
const lessons = [
    {
        _id: lessonIds.mathHendon,
        topic: "Mathematics",
        location: "Hendon",
        price: 100,
        space: 5,
        image: "images/math.svg",
        icon: "fa-calculator",
        teacherId: teacherIds.sarah
    },
    {
        _id: lessonIds.mathColindale,
        topic: "Mathematics",
        location: "Colindale",
        price: 85,
        space: 5,
        image: "images/math.svg",
        icon: "fa-calculator",
        teacherId: teacherIds.sarah
    },
    {
        _id: lessonIds.english,
        topic: "English Literature",
        location: "Brent Cross",
        price: 90,
        space: 5,
        image: "images/english.svg",
        icon: "fa-book",
        teacherId: teacherIds.elena
    },
    {
        _id: lessonIds.science,
        topic: "Science Lab",
        location: "Golders Green",
        price: 110,
        space: 5,
        image: "images/science.svg",
        icon: "fa-flask",
        teacherId: teacherIds.priya
    },
    {
        _id: lessonIds.music,
        topic: "Music",
        location: "Hendon",
        price: 75,
        space: 5,
        image: "images/music.svg",
        icon: "fa-music",
        teacherId: teacherIds.david
    },
    {
        _id: lessonIds.art,
        topic: "Art & Design",
        location: "Finchley",
        price: 80,
        space: 5,
        image: "images/art.svg",
        icon: "fa-paint-brush",
        teacherId: teacherIds.elena
    },
    {
        _id: lessonIds.coding,
        topic: "Coding Club",
        location: "Hendon",
        price: 120,
        space: 5,
        image: "images/coding.svg",
        icon: "fa-code",
        teacherId: teacherIds.omar
    },
    {
        _id: lessonIds.robotics,
        topic: "Robotics",
        location: "Colindale",
        price: 130,
        space: 5,
        image: "images/robotics.svg",
        icon: "fa-cogs",
        teacherId: teacherIds.omar
    },
    {
        _id: lessonIds.chess,
        topic: "Chess Strategy",
        location: "Golders Green",
        price: 65,
        space: 5,
        image: "images/chess.svg",
        icon: "fa-trophy",
        teacherId: teacherIds.david
    },
    {
        _id: lessonIds.drama,
        topic: "Drama & Theatre",
        location: "Brent Cross",
        price: 95,
        space: 5,
        image: "images/drama.svg",
        icon: "fa-film",
        teacherId: teacherIds.priya
    },
    {
        _id: lessonIds.football,
        topic: "Football Academy",
        location: "Finchley",
        price: 70,
        space: 5,
        image: "images/football.svg",
        icon: "fa-futbol-o",
        teacherId: teacherIds.david
    },
    {
        _id: lessonIds.spanish,
        topic: "Spanish",
        location: "Hendon",
        price: 85,
        space: 5,
        image: "images/spanish.svg",
        icon: "fa-globe",
        teacherId: teacherIds.elena
    }
];

// Initial sample orders so /enrolment/:lessonid returns data immediately
const sampleOrders = [
    {
        _id: new ObjectId("675000000000000000000301"),
        name: "Alice Smith",
        phone: "07700900123",
        lessonIDs: [String(lessonIds.mathHendon), String(lessonIds.coding)],
        spaces: 3,
        items: [
            { lessonId: String(lessonIds.mathHendon), topic: "Mathematics", spaces: 2 },
            { lessonId: String(lessonIds.coding), topic: "Coding Club", spaces: 1 }
        ],
        createdAt: "2026-12-01T10:00:00.000Z"
    }
];

async function seedDatabase() {
    const client = new MongoClient(uri);
    try {
        await client.connect();
        console.log("Connected to MongoDB Atlas for seeding...");
        const db = client.db(dbName);

        await db.collection("teacher").deleteMany({});
        await db.collection("lesson").deleteMany({});
        await db.collection("order").deleteMany({});

        await db.collection("teacher").insertMany(teachers);
        await db.collection("lesson").insertMany(lessons);
        await db.collection("order").insertMany(sampleOrders);

        console.log("Seeded 5 teachers, 12 lessons (5 spaces each), and 1 sample order into:", dbName);
    } catch (error) {
        console.error("Error seeding database:", error);
    } finally {
        await client.close();
    }
}

seedDatabase();
