import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import { WebSocketServer, WebSocket } from "ws";
import path from "path";
import fs from "fs";

const db = new Database("sigi_hre.db");
db.pragma('foreign_keys = ON');

// Initialize Database Schema
db.exec(`
  CREATE TABLE IF NOT EXISTS teachers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT,
    specialty TEXT,
    max_hours INTEGER DEFAULT 40,
    active INTEGER DEFAULT 1,
    phone TEXT,
    availability TEXT
  );

  CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    year INTEGER NOT NULL,
    section TEXT NOT NULL,
    shift TEXT CHECK(shift IN ('Mañana', 'Tarde', 'Noche')) NOT NULL,
    modality TEXT NOT NULL,
    preceptor_id INTEGER,
    tutor_id INTEGER,
    FOREIGN KEY (preceptor_id) REFERENCES teachers(id) ON DELETE SET NULL,
    FOREIGN KEY (tutor_id) REFERENCES teachers(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS subjects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    color TEXT DEFAULT '#3b82f6'
  );

  CREATE TABLE IF NOT EXISTS rooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    capacity INTEGER,
    active INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS schedule_blocks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shift TEXT NOT NULL,
    day_of_week INTEGER NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    block_number INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS schedule_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    block_id INTEGER NOT NULL,
    course_id INTEGER NOT NULL,
    subject_id INTEGER NOT NULL,
    teacher_id INTEGER NOT NULL,
    room_id INTEGER NOT NULL,
    status TEXT DEFAULT 'active',
    FOREIGN KEY (block_id) REFERENCES schedule_blocks(id) ON DELETE CASCADE,
    FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
    FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE,
    FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS schedule_entry_teachers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entry_id INTEGER NOT NULL,
    teacher_id INTEGER NOT NULL,
    role TEXT CHECK(role IN ('Titular', 'Interino', 'Suplente')) NOT NULL,
    status TEXT CHECK(status IN ('Activo', 'Licencia')) DEFAULT 'Activo',
    position INTEGER NOT NULL,
    FOREIGN KEY (entry_id) REFERENCES schedule_entries(id) ON DELETE CASCADE,
    FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS licenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    teacher_id INTEGER NOT NULL,
    type TEXT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status TEXT DEFAULT 'Activa',
    FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    message TEXT NOT NULL,
    type TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS modalities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL
  );

  CREATE TABLE IF NOT EXISTS course_staff (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL,
    teacher_id INTEGER NOT NULL,
    staff_type TEXT CHECK(staff_type IN ('Preceptor', 'Tutor')) NOT NULL,
    role TEXT CHECK(role IN ('Titular', 'Interino', 'Suplente', 'Suplente del Suplente')) NOT NULL,
    status TEXT CHECK(status IN ('Activo', 'Licencia')) DEFAULT 'Activo',
    position INTEGER NOT NULL,
    FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
    FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS special_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL,
    subject_id INTEGER NOT NULL,
    teacher_id INTEGER NOT NULL,
    room_id INTEGER NOT NULL,
    day_of_week INTEGER NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    status TEXT DEFAULT 'active',
    FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
    FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE,
    FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
  );
`);

// Seed initial data if empty
const teacherCount = db.prepare("SELECT COUNT(*) as count FROM teachers").get() as { count: number };
const subjectCount = db.prepare("SELECT COUNT(*) as count FROM subjects").get() as { count: number };
const modalityCount = db.prepare("SELECT COUNT(*) as count FROM modalities").get() as { count: number };

if (modalityCount.count === 0) {
  console.log("Seeding modalities...");
  const insertModality = db.prepare("INSERT INTO modalities (name) VALUES (?)");
  ['Básico', 'ETP Primer Ciclo', 'ETP', 'Humanidades', 'Comunicaciones', 'CBMI'].forEach(m => {
    insertModality.run(m);
  });
}

if (teacherCount.count === 0) {
  console.log("Seeding teachers...");
  const insertTeacher = db.prepare("INSERT INTO teachers (name, email, specialty, active) VALUES (?, ?, ?, ?)");
  for (let i = 1; i <= 40; i++) {
    insertTeacher.run(
      `Docente ${i}`, 
      `docente${i}@edu.ar`, 
      i % 2 === 0 ? "Matemática" : "Lengua",
      i % 5 === 0 ? 0 : 1
    );
  }
} else if (teacherCount.count > 100) {
  // Cleanup excess seed data if it exists from previous version
  console.log("Cleaning up excess seed teachers...");
  db.prepare("DELETE FROM teachers WHERE id > 40").run();
}

// Fix misspelled modalities
db.prepare("UPDATE courses SET modality = 'Comunicaciones' WHERE modality = 'Comunicacines'").run();
db.prepare("UPDATE courses SET modality = 'Básico' WHERE modality = 'Basico'").run();

// Migration: Add preceptor_id and tutor_id to courses if they don't exist
try {
  db.prepare("ALTER TABLE courses ADD COLUMN preceptor_id INTEGER REFERENCES teachers(id) ON DELETE SET NULL").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE courses ADD COLUMN tutor_id INTEGER REFERENCES teachers(id) ON DELETE SET NULL").run();
} catch (e) {}

if (db.prepare("SELECT COUNT(*) as count FROM courses").get().count === 0) {
  console.log("Seeding courses...");
  const insertCourse = db.prepare("INSERT INTO courses (year, section, shift, modality) VALUES (?, ?, ?, ?)");
  const modalities = ["Básico", "ETP Primer Ciclo", "ETP", "Humanidades", "Comunicaciones", "CBMI"];
  const shifts = ["Mañana", "Tarde", "Noche"];
  
  for (let year = 1; year <= 7; year++) {
    for (let div = 1; div <= 4; div++) {
      for (const shift of shifts) {
        const modality = modalities[Math.floor(year / 2.5)];
        insertCourse.run(year, div.toString(), shift, modality);
      }
    }
  }
}

if (subjectCount.count === 0) {
  console.log("Seeding subjects...");
  const insertSubject = db.prepare("INSERT INTO subjects (name, color) VALUES (?, ?)");
  insertSubject.run("Artes Visuales", "#f43f5e");
  insertSubject.run("Matemática", "#3b82f6");
  insertSubject.run("Lengua y Literatura", "#10b981");
  insertSubject.run("Ciencias Sociales", "#f59e0b");
  insertSubject.run("Música", "#8b5cf6");
  insertSubject.run("Educación Física", "#ef4444");
}

if (db.prepare("SELECT COUNT(*) as count FROM rooms").get().count === 0) {
  console.log("Seeding rooms...");
  const insertRoom = db.prepare("INSERT INTO rooms (name, capacity) VALUES (?, ?)");
  for (let i = 1; i <= 30; i++) {
    insertRoom.run(`Aula ${100 + i}`, 30);
  }
}

if (db.prepare("SELECT COUNT(*) as count FROM schedule_blocks").get().count === 0) {
  console.log("Seeding blocks...");
  const insertBlock = db.prepare("INSERT INTO schedule_blocks (shift, day_of_week, start_time, end_time, block_number) VALUES (?, ?, ?, ?, ?)");
  const days = [1, 2, 3, 4, 5];
  
  const morningTimes = [
    { start: "07:40", end: "08:20" }, { start: "08:20", end: "09:00" },
    { start: "09:10", end: "09:50" }, { start: "09:50", end: "10:30" },
    { start: "10:40", end: "11:20" }, { start: "11:20", end: "12:00" },
    { start: "12:00", end: "12:40" }
  ];

  const afternoonTimes = [
    { start: "13:30", end: "14:10" }, { start: "14:10", end: "14:50" },
    { start: "15:00", end: "15:40" }, { start: "15:40", end: "16:20" },
    { start: "16:30", end: "17:10" }, { start: "17:10", end: "17:50" },
    { start: "17:50", end: "18:30" }
  ];

  const nightTimes = [
    { start: "18:40", end: "19:20" }, { start: "19:20", end: "20:00" },
    { start: "20:10", end: "20:50" }, { start: "20:50", end: "21:30" },
    { start: "21:40", end: "22:20" }
  ];

  days.forEach(day => {
    morningTimes.forEach((time, idx) => insertBlock.run("Mañana", day, time.start, time.end, idx + 1));
    afternoonTimes.forEach((time, idx) => insertBlock.run("Tarde", day, time.start, time.end, idx + 1));
    nightTimes.forEach((time, idx) => insertBlock.run("Noche", day, time.start, time.end, idx + 1));
  });
}

// Ensure Educación Física blocks exist (Block 10)
const efBlockCount = db.prepare("SELECT COUNT(*) as count FROM schedule_blocks WHERE block_number = 10").get() as { count: number };
if (efBlockCount.count === 0) {
  console.log("Adding special EF blocks...");
  const insertBlock = db.prepare("INSERT INTO schedule_blocks (shift, day_of_week, start_time, end_time, block_number) VALUES (?, ?, ?, ?, ?)");
  const days = [1, 2, 3, 4, 5];
  days.forEach(day => {
    insertBlock.run("Mañana", day, "12:40", "13:40", 10);
    insertBlock.run("Tarde", day, "18:30", "19:30", 10);
    insertBlock.run("Noche", day, "22:20", "23:20", 10);
  });
}

// Ensure Educación Física subject exists
const efSubject = db.prepare("SELECT id FROM subjects WHERE name = 'Educación Física'").get();
if (!efSubject) {
  db.prepare("INSERT INTO subjects (name, color) VALUES (?, ?)").run("Educación Física", "#ef4444");
}

// Seed some licenses for testing
const licenseCount = db.prepare("SELECT COUNT(*) as count FROM licenses").get() as { count: number };
if (licenseCount.count === 0) {
  console.log("Seeding licenses...");
  const insertLicense = db.prepare("INSERT INTO licenses (teacher_id, type, start_date, end_date, status) VALUES (?, ?, ?, ?, ?)");
  
  // Get some teachers
  const teachers = db.prepare("SELECT id FROM teachers LIMIT 5").all() as { id: number }[];
  if (teachers.length >= 2) {
    // Teacher 1: Medical leave, 15 days
    insertLicense.run(teachers[0].id, "Licencia Médica", "2026-03-01", "2026-03-15", "Activa");
    // Teacher 2: Personal reasons, 5 days
    insertLicense.run(teachers[1].id, "Asuntos Particulares", "2026-03-05", "2026-03-10", "Activa");
  }
}

// Seed some schedule entries if empty
const entryCount = db.prepare("SELECT COUNT(*) as count FROM schedule_entries").get() as { count: number };
if (entryCount.count === 0) {
  console.log("Seeding schedule entries...");
  const teachers = db.prepare("SELECT id FROM teachers LIMIT 10").all() as { id: number }[];
  const courses = db.prepare("SELECT id FROM courses LIMIT 10").all() as { id: number }[];
  const subjects = db.prepare("SELECT id FROM subjects LIMIT 5").all() as { id: number }[];
  const rooms = db.prepare("SELECT id FROM rooms LIMIT 5").all() as { id: number }[];
  const blocks = db.prepare("SELECT id FROM schedule_blocks LIMIT 20").all() as { id: number }[];

  const insertEntry = db.prepare("INSERT INTO schedule_entries (block_id, course_id, subject_id, teacher_id, room_id) VALUES (?, ?, ?, ?, ?)");
  const insertChain = db.prepare("INSERT INTO schedule_entry_teachers (entry_id, teacher_id, role, status, position) VALUES (?, ?, ?, ?, ?)");

  for (let i = 0; i < 15; i++) {
    const teacherId = teachers[i % teachers.length].id;
    const result = insertEntry.run(
      blocks[i % blocks.length].id,
      courses[i % courses.length].id,
      subjects[i % subjects.length].id,
      teacherId,
      rooms[i % rooms.length].id
    );
    
    const entryId = result.lastInsertRowid;
    // Add teacher to chain
    insertChain.run(entryId, teacherId, 'Titular', 'Activo', 0);
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Dashboard Data
  app.get("/api/dashboard", (req, res) => {
    const today = new Date().toISOString().split('T')[0];
    
    // Auto-update statuses based on current date before fetching
    const teachersWithLicenses = db.prepare("SELECT DISTINCT teacher_id FROM licenses").all() as { teacher_id: number }[];
    teachersWithLicenses.forEach(t => {
      const activeLicense = db.prepare(`
        SELECT id FROM licenses 
        WHERE teacher_id = ? 
        AND status = 'Activa' 
        AND start_date <= ? 
        AND end_date >= ?
      `).get(t.teacher_id, today, today);
      
      const newStatus = activeLicense ? 'Licencia' : 'Activo';
      db.prepare("UPDATE schedule_entry_teachers SET status = ? WHERE teacher_id = ?").run(newStatus, t.teacher_id);
    });

    const teachers = db.prepare("SELECT * FROM teachers").all();
    const coursesRaw = db.prepare("SELECT * FROM courses").all() as any[];
    const courses = coursesRaw.map(course => {
      const staff = db.prepare(`
        SELECT cs.*, t.name as teacher_name
        FROM course_staff cs
        JOIN teachers t ON cs.teacher_id = t.id
        WHERE cs.course_id = ?
        ORDER BY cs.staff_type, cs.position ASC
      `).all(course.id);
      return { ...course, staff };
    });
    const subjects = db.prepare("SELECT * FROM subjects").all();
    const rooms = db.prepare("SELECT * FROM rooms").all();
    const licenses = db.prepare("SELECT * FROM licenses").all();
    const blocks = db.prepare("SELECT * FROM schedule_blocks").all();
    
    const entries = db.prepare(`
      SELECT e.*, b.day_of_week, b.start_time, b.end_time, b.shift,
             t.name as teacher_name, c.year, c.section, c.modality, s.name as subject_name, s.color as subject_color,
             r.name as room_name
      FROM schedule_entries e
      JOIN schedule_blocks b ON e.block_id = b.id
      JOIN teachers t ON e.teacher_id = t.id
      JOIN courses c ON e.course_id = c.id
      JOIN subjects s ON e.subject_id = s.id
      JOIN rooms r ON e.room_id = r.id
    `).all() as any[];

    const specialEntries = db.prepare(`
      SELECT se.*, t.name as teacher_name, s.name as subject_name, s.color as subject_color, r.name as room_name,
             c.year, c.section, c.modality
      FROM special_entries se
      JOIN teachers t ON se.teacher_id = t.id
      JOIN subjects s ON se.subject_id = s.id
      JOIN rooms r ON se.room_id = r.id
      JOIN courses c ON se.course_id = c.id
    `).all() as any[];

    // Fetch teacher chain for each entry
    const entriesWithChain = entries.map(entry => {
      const chain = db.prepare(`
        SELECT et.*, t.name as teacher_name
        FROM schedule_entry_teachers et
        JOIN teachers t ON et.teacher_id = t.id
        WHERE et.entry_id = ?
        ORDER BY et.position ASC
      `).all(entry.id);
      return { ...entry, teacher_chain: chain };
    });

    res.json({ teachers, courses, subjects, rooms, licenses, blocks, entries: entriesWithChain, specialEntries });
  });

  // --- SPECIAL ENTRIES CRUD ---
  app.post("/api/special-entries", (req, res) => {
    const { course_id, subject_id, teacher_id, room_id, day_of_week, start_time, end_time } = req.body;
    const stmt = db.prepare("INSERT INTO special_entries (course_id, subject_id, teacher_id, room_id, day_of_week, start_time, end_time) VALUES (?, ?, ?, ?, ?, ?, ?)");
    const result = stmt.run(course_id, subject_id, teacher_id, room_id, day_of_week, start_time, end_time);
    res.json({ id: result.lastInsertRowid });
  });

  app.delete("/api/special-entries/:id", (req, res) => {
    const result = db.prepare("DELETE FROM special_entries WHERE id = ?").run(req.params.id);
    res.json({ changes: result.changes });
  });

  // --- MODALITIES CRUD ---
  app.get("/api/modalities", (req, res) => {
    res.json(db.prepare("SELECT * FROM modalities ORDER BY name ASC").all());
  });
  app.post("/api/modalities", (req, res) => {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: "Nombre requerido" });
    try {
      const result = db.prepare("INSERT INTO modalities (name) VALUES (?)").run(name);
      res.json({ id: result.lastInsertRowid, name });
    } catch (err) {
      res.status(400).json({ error: "La modalidad ya existe" });
    }
  });
  app.delete("/api/modalities/:id", (req, res) => {
    db.prepare("DELETE FROM modalities WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  // --- TEACHERS CRUD ---
  app.get("/api/teachers", (req, res) => {
    res.json(db.prepare("SELECT * FROM teachers").all());
  });
  app.post("/api/teachers", (req, res) => {
    const { name, email, phone, specialty, active } = req.body;
    const stmt = db.prepare("INSERT INTO teachers (name, email, phone, specialty, active) VALUES (?, ?, ?, ?, ?)");
    const result = stmt.run(name, email, phone, specialty, active ? 1 : 0);
    res.json({ id: result.lastInsertRowid });
  });
  app.put("/api/teachers/:id", (req, res) => {
    const { name, email, phone, specialty, active } = req.body;
    db.prepare("UPDATE teachers SET name = ?, email = ?, phone = ?, specialty = ?, active = ? WHERE id = ?")
      .run(name, email, phone, specialty, active ? 1 : 0, req.params.id);
    res.json({ success: true });
  });
  app.post("/api/teachers/bulk-delete", (req, res) => {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids)) return res.status(400).json({ error: "Invalid IDs" });
    const stmt = db.prepare("DELETE FROM teachers WHERE id = ?");
    const deleteMany = db.transaction((ids) => {
      for (const id of ids) stmt.run(id);
    });
    deleteMany(ids);
    broadcast({ type: "SCHEDULE_UPDATED", message: "Docentes eliminados" });
    res.json({ success: true, count: ids.length });
  });
  app.post("/api/teachers/import", (req, res) => {
    const { csvData } = req.body;
    if (!csvData) return res.status(400).json({ error: "No data provided" });
    const lines = csvData.split('\n');
    const stmt = db.prepare("INSERT INTO teachers (name, email, phone, specialty, max_hours, active) VALUES (?, ?, ?, ?, ?, ?)");
    let count = 0;
    const importMany = db.transaction((lines) => {
      for (const line of lines) {
        if (!line.trim()) continue;
        const [name, email, phone, specialty, max_hours, active] = line.split(';');
        if (name) {
          stmt.run(
            name.trim(), 
            email?.trim() || null, 
            phone?.trim() || null, 
            specialty?.trim() || null, 
            parseInt(max_hours) || 40, 
            active?.trim() === '0' ? 0 : 1
          );
          count++;
        }
      }
    });
    importMany(lines);
    broadcast({ type: "SCHEDULE_UPDATED", message: "Docentes importados" });
    res.json({ success: true, count });
  });
  app.delete("/api/teachers/:id", (req, res) => {
    console.log(`DELETE request for teacher ID: ${req.params.id}`);
    try {
      const result = db.prepare("DELETE FROM teachers WHERE id = ?").run(req.params.id);
      console.log(`Deleted ${result.changes} rows from teachers`);
      broadcast({ type: "SCHEDULE_UPDATED", message: "Docente eliminado" });
      res.json({ success: true, changes: result.changes });
    } catch (error: any) {
      console.error("Error deleting teacher:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // --- COURSES CRUD ---
  app.get("/api/courses", (req, res) => {
    const courses = db.prepare("SELECT * FROM courses").all() as any[];
    const coursesWithStaff = courses.map(course => {
      const staff = db.prepare(`
        SELECT cs.*, t.name as teacher_name
        FROM course_staff cs
        JOIN teachers t ON cs.teacher_id = t.id
        WHERE cs.course_id = ?
        ORDER BY cs.staff_type, cs.position ASC
      `).all(course.id);
      return { ...course, staff };
    });
    res.json(coursesWithStaff);
  });

  app.post("/api/courses", (req, res) => {
    const { year, section, shift, modality, staff } = req.body;
    const stmt = db.prepare("INSERT INTO courses (year, section, shift, modality) VALUES (?, ?, ?, ?)");
    const result = stmt.run(year, section, shift, modality);
    const courseId = result.lastInsertRowid;

    if (staff && Array.isArray(staff)) {
      const insertStaff = db.prepare("INSERT INTO course_staff (course_id, teacher_id, staff_type, role, status, position) VALUES (?, ?, ?, ?, ?, ?)");
      staff.forEach((s: any, idx: number) => {
        if (s.teacher_id) {
          insertStaff.run(courseId, s.teacher_id, s.staff_type, s.role, s.status || 'Activo', s.position || idx);
        }
      });
    }
    res.json({ id: courseId });
  });

  app.put("/api/courses/:id", (req, res) => {
    const { year, section, shift, modality, staff } = req.body;
    const courseId = req.params.id;
    
    db.prepare("UPDATE courses SET year = ?, section = ?, shift = ?, modality = ? WHERE id = ?")
      .run(year, section, shift, modality, courseId);

    // Update staff: delete and recreate for simplicity
    db.prepare("DELETE FROM course_staff WHERE course_id = ?").run(courseId);
    if (staff && Array.isArray(staff)) {
      const insertStaff = db.prepare("INSERT INTO course_staff (course_id, teacher_id, staff_type, role, status, position) VALUES (?, ?, ?, ?, ?, ?)");
      staff.forEach((s: any, idx: number) => {
        if (s.teacher_id) {
          insertStaff.run(courseId, s.teacher_id, s.staff_type, s.role, s.status || 'Activo', s.position || idx);
        }
      });
    }
    res.json({ success: true });
  });
  app.delete("/api/courses/:id", (req, res) => {
    console.log(`DELETE request for course ID: ${req.params.id}`);
    try {
      const result = db.prepare("DELETE FROM courses WHERE id = ?").run(req.params.id);
      console.log(`Deleted ${result.changes} rows from courses`);
      broadcast({ type: "SCHEDULE_UPDATED", message: "Curso eliminado" });
      res.json({ success: true, changes: result.changes });
    } catch (error: any) {
      console.error("Error deleting course:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // --- ROOMS CRUD ---
  app.get("/api/rooms", (req, res) => {
    res.json(db.prepare("SELECT * FROM rooms").all());
  });
  app.post("/api/rooms", (req, res) => {
    const { name, capacity, active } = req.body;
    const stmt = db.prepare("INSERT INTO rooms (name, capacity, active) VALUES (?, ?, ?)");
    const result = stmt.run(name, capacity, active ? 1 : 0);
    res.json({ id: result.lastInsertRowid });
  });
  app.put("/api/rooms/:id", (req, res) => {
    const { name, capacity, active } = req.body;
    db.prepare("UPDATE rooms SET name = ?, capacity = ?, active = ? WHERE id = ?")
      .run(name, capacity, active ? 1 : 0, req.params.id);
    res.json({ success: true });
  });
  app.delete("/api/rooms/:id", (req, res) => {
    try {
      db.prepare("DELETE FROM rooms WHERE id = ?").run(req.params.id);
      broadcast({ type: "SCHEDULE_UPDATED", message: "Aula eliminada" });
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error deleting room:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // --- LICENSES CRUD ---
  const getTeacherStatus = (teacherId: number) => {
    const today = new Date().toISOString().split('T')[0];
    const activeLicense = db.prepare(`
      SELECT id FROM licenses 
      WHERE teacher_id = ? 
      AND status = 'Activa' 
      AND start_date <= ? 
      AND end_date >= ?
    `).get(teacherId, today, today);

    return activeLicense ? 'Licencia' : 'Activo';
  };

  const updateTeacherScheduleStatus = (teacherId: number) => {
    const newStatus = getTeacherStatus(teacherId);
    db.prepare("UPDATE schedule_entry_teachers SET status = ? WHERE teacher_id = ?").run(newStatus, teacherId);

    if (newStatus === 'Activo') {
      // Find all schedule entries where this teacher is Titular or Interino
      const entries = db.prepare(`
        SELECT entry_id FROM schedule_entry_teachers 
        WHERE teacher_id = ? AND role IN ('Titular', 'Interino')
      `).all(teacherId) as { entry_id: number }[];

      for (const entry of entries) {
        // Remove the Suplente from the chain
        db.prepare(`
          DELETE FROM schedule_entry_teachers 
          WHERE entry_id = ? AND role = 'Suplente'
        `).run(entry.entry_id);

        // Restore the main teacher in the schedule_entries table
        db.prepare(`
          UPDATE schedule_entries 
          SET teacher_id = ?, status = 'active' 
          WHERE id = ?
        `).run(teacherId, entry.entry_id);
      }
    }
  };

  app.get("/api/licenses", (req, res) => {
    res.json(db.prepare("SELECT * FROM licenses").all());
  });
  app.post("/api/licenses", (req, res) => {
    const { teacher_id, type, start_date, end_date, status } = req.body;
    const stmt = db.prepare("INSERT INTO licenses (teacher_id, type, start_date, end_date, status) VALUES (?, ?, ?, ?, ?)");
    const result = stmt.run(teacher_id, type, start_date, end_date, status || 'Activa');
    
    updateTeacherScheduleStatus(teacher_id);
    
    res.json({ id: result.lastInsertRowid });
  });
  app.put("/api/licenses/:id", (req, res) => {
    const { status, type, start_date, end_date } = req.body;
    const license = db.prepare("SELECT teacher_id FROM licenses WHERE id = ?").get(req.params.id) as any;
    if (license) {
      db.prepare("UPDATE licenses SET status = ?, type = ?, start_date = ?, end_date = ? WHERE id = ?")
        .run(status, type, start_date, end_date, req.params.id);
      updateTeacherScheduleStatus(license.teacher_id);
      res.json({ success: true });
    } else {
      res.status(404).json({ error: "License not found" });
    }
  });
  app.delete("/api/licenses/:id", (req, res) => {
    console.log(`DELETE request for license ID: ${req.params.id}`);
    const license = db.prepare("SELECT teacher_id FROM licenses WHERE id = ?").get(req.params.id) as any;
    if (license) {
      const result = db.prepare("DELETE FROM licenses WHERE id = ?").run(req.params.id);
      console.log(`Deleted ${result.changes} rows from licenses`);
      updateTeacherScheduleStatus(license.teacher_id);
      broadcast({ type: "SCHEDULE_UPDATED", message: "Licencia eliminada" });
      res.json({ success: true, changes: result.changes });
    } else {
      res.status(404).json({ error: "License not found" });
    }
  });

  // --- SCHEDULE ---
  app.post("/api/schedule", (req, res) => {
    const { block_id, course_id, subject_id, teacher_id, room_id, teacher_chain } = req.body;

    // Conflict Detection for the main teacher
    const teacherConflict = db.prepare(`
      SELECT e.* FROM schedule_entries e
      WHERE e.teacher_id = ? AND e.block_id = ?
    `).get(teacher_id, block_id);

    if (teacherConflict) {
      return res.status(400).json({ error: "El docente ya tiene una clase asignada en este bloque." });
    }

    const roomConflict = db.prepare(`
      SELECT e.* FROM schedule_entries e
      WHERE e.room_id = ? AND e.block_id = ?
    `).get(room_id, block_id);

    if (roomConflict) {
      return res.status(400).json({ error: "El aula ya está ocupada en este bloque." });
    }

    const stmt = db.prepare("INSERT INTO schedule_entries (block_id, course_id, subject_id, teacher_id, room_id) VALUES (?, ?, ?, ?, ?)");
    const result = stmt.run(block_id, course_id, subject_id, teacher_id, room_id);
    const entryId = result.lastInsertRowid;

    // Insert teacher chain
    if (teacher_chain && Array.isArray(teacher_chain)) {
      const insertChain = db.prepare("INSERT INTO schedule_entry_teachers (entry_id, teacher_id, role, status, position) VALUES (?, ?, ?, ?, ?)");
      teacher_chain.forEach((tc: any, idx: number) => {
        const status = getTeacherStatus(tc.teacher_id);
        insertChain.run(entryId, tc.teacher_id, tc.role, status, idx);
      });
    } else {
      // Default chain with just the main teacher
      const status = getTeacherStatus(teacher_id);
      db.prepare("INSERT INTO schedule_entry_teachers (entry_id, teacher_id, role, status, position) VALUES (?, ?, ?, ?, ?)")
        .run(entryId, teacher_id, 'Titular', status, 0);
    }

    // Create notification
    const teacher = db.prepare("SELECT name FROM teachers WHERE id = ?").get(teacher_id) as { name: string };
    const course = db.prepare("SELECT year, section FROM courses WHERE id = ?").get(course_id) as { year: number, section: string };
    const subject = db.prepare("SELECT name FROM subjects WHERE id = ?").get(subject_id) as { name: string };
    
    const message = `Nueva clase de ${subject.name} asignada a ${course.year}° ${course.section}° con el docente ${teacher.name}`;
    db.prepare("INSERT INTO notifications (message, type) VALUES (?, ?)").run(message, "info");

    broadcast({ type: "SCHEDULE_UPDATED", message });
    res.json({ id: entryId });
  });

  app.put("/api/schedule/:id", (req, res) => {
    const { block_id, course_id, subject_id, teacher_id, room_id, status, teacher_chain } = req.body;
    
    // Conflict Detection (excluding current entry)
    const teacherConflict = db.prepare(`
      SELECT e.* FROM schedule_entries e
      WHERE e.teacher_id = ? AND e.block_id = ? AND e.id != ?
    `).get(teacher_id, block_id, req.params.id);

    if (teacherConflict) {
      return res.status(400).json({ error: "El docente ya tiene una clase asignada en este bloque." });
    }

    const roomConflict = db.prepare(`
      SELECT e.* FROM schedule_entries e
      WHERE e.room_id = ? AND e.block_id = ? AND e.id != ?
    `).get(room_id, block_id, req.params.id);

    if (roomConflict) {
      return res.status(400).json({ error: "El aula ya está ocupada en este bloque." });
    }

    db.prepare(`
      UPDATE schedule_entries 
      SET block_id = ?, course_id = ?, subject_id = ?, teacher_id = ?, room_id = ?, status = ?
      WHERE id = ?
    `).run(block_id, course_id, subject_id, teacher_id, room_id, status || 'active', req.params.id);

    // Update teacher chain
    if (teacher_chain && Array.isArray(teacher_chain)) {
      db.prepare("DELETE FROM schedule_entry_teachers WHERE entry_id = ?").run(req.params.id);
      const insertChain = db.prepare("INSERT INTO schedule_entry_teachers (entry_id, teacher_id, role, status, position) VALUES (?, ?, ?, ?, ?)");
      teacher_chain.forEach((tc: any, idx: number) => {
        const status = getTeacherStatus(tc.teacher_id);
        insertChain.run(req.params.id, tc.teacher_id, tc.role, status, idx);
      });
    }

    broadcast({ type: "SCHEDULE_UPDATED", message: "Asignación actualizada" });
    res.json({ success: true });
  });

  app.delete("/api/schedule/:id", (req, res) => {
    db.prepare("DELETE FROM schedule_entries WHERE id = ?").run(req.params.id);
    broadcast({ type: "SCHEDULE_UPDATED", message: "Asignación eliminada" });
    res.json({ success: true });
  });

  app.get("/api/notifications", (req, res) => {
    const notifications = db.prepare("SELECT * FROM notifications ORDER BY created_at DESC LIMIT 20").all();
    res.json(notifications);
  });

  app.get("/api/reports/licenses-pending-substitute", (req, res) => {
    const query = `
      SELECT 
        t.id as teacher_id,
        t.name as teacher_name,
        l.id as license_id,
        l.type as license_type,
        l.start_date,
        l.end_date,
        CAST(julianday(l.end_date) - julianday(l.start_date) AS INTEGER) as duration_days,
        e.id as entry_id,
        e.subject_id,
        s.name as subject_name,
        c.year,
        c.section,
        c.modality,
        b.day_of_week,
        b.start_time,
        b.end_time,
        b.shift
      FROM licenses l
      JOIN teachers t ON l.teacher_id = t.id
      JOIN schedule_entries e ON e.teacher_id = t.id
      JOIN subjects s ON e.subject_id = s.id
      JOIN courses c ON e.course_id = c.id
      JOIN schedule_blocks b ON e.block_id = b.id
      LEFT JOIN (
        SELECT entry_id, teacher_id 
        FROM schedule_entry_teachers 
        WHERE role = 'Suplente' AND status = 'Activo'
      ) set_sub ON set_sub.entry_id = e.id
      WHERE l.status = 'Activa'
      AND set_sub.teacher_id IS NULL
      ORDER BY t.name, b.day_of_week, b.start_time
    `;
    
    try {
      const results = db.prepare(query).all();
      // Group by license/teacher on the backend for easier frontend handling
      const grouped = results.reduce((acc: any[], row: any) => {
        let license = acc.find(l => l.license_id === row.license_id);
        if (!license) {
          license = {
            teacher_id: row.teacher_id,
            teacher_name: row.teacher_name,
            license_id: row.license_id,
            license_type: row.license_type,
            start_date: row.start_date,
            end_date: row.end_date,
            duration_days: row.duration_days,
            affected_classes: []
          };
          acc.push(license);
        }
        license.affected_classes.push({
          entry_id: row.entry_id,
          subject_name: row.subject_name,
          year: row.year,
          section: row.section,
          day_of_week: row.day_of_week,
          start_time: row.start_time,
          end_time: row.end_time,
          shift: row.shift
        });
        return acc;
      }, []);

      res.json(grouped);
    } catch (error) {
      console.error("Error fetching license report:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(process.cwd(), "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(process.cwd(), "dist", "index.html"));
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  // WebSocket Server
  const wss = new WebSocketServer({ server });
  const clients = new Set<WebSocket>();

  wss.on("connection", (ws) => {
    clients.add(ws);
    ws.on("close", () => clients.delete(ws));
  });

  function broadcast(data: any) {
    const payload = JSON.stringify(data);
    clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    });
  }
}

startServer();
