const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'hospitrack.db');
const db = new Database(dbPath);

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ─── Schema ──────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    otp TEXT,
    otp_expires DATETIME,
    verified INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS hospitals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    location TEXT,
    latitude REAL,
    longitude REAL,
    phone TEXT,
    image_url TEXT
  );

  CREATE TABLE IF NOT EXISTS beds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hospital_id INTEGER NOT NULL REFERENCES hospitals(id),
    type TEXT NOT NULL CHECK(type IN ('ICU', 'General', 'Emergency')),
    total INTEGER DEFAULT 10,
    available INTEGER DEFAULT 10
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    hospital_id INTEGER NOT NULL REFERENCES hospitals(id),
    patient_name TEXT NOT NULL,
    contact TEXT NOT NULL,
    age INTEGER,
    gender TEXT,
    bed_type TEXT NOT NULL,
    ambulance_required INTEGER DEFAULT 0,
    status TEXT DEFAULT 'confirmed',
    booking_time DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS ambulance_tracking (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id INTEGER NOT NULL REFERENCES bookings(id),
    status TEXT DEFAULT 'dispatched',
    progress INTEGER DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// ─── Seed Data ───────────────────────────────────────────
const hospitalCount = db.prepare('SELECT COUNT(*) as count FROM hospitals').get();

if (hospitalCount.count === 0) {
  console.log('🌱 Seeding database with hospital data...');

  const insertHospital = db.prepare(`
    INSERT INTO hospitals (name, location, latitude, longitude, phone, image_url)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertBed = db.prepare(`
    INSERT INTO beds (hospital_id, type, total, available)
    VALUES (?, ?, ?, ?)
  `);

  const hospitals = [
    { name: 'Apollo Hospitals', location: 'Jubilee Hills, Hyderabad', lat: 17.4239, lng: 78.4079, phone: '040-23607777', img: '' },
    { name: 'Yashoda Hospitals', location: 'Somajiguda, Hyderabad', lat: 17.4375, lng: 78.4483, phone: '040-45674567', img: '' },
    { name: 'KIMS Hospital', location: 'Secunderabad', lat: 17.4399, lng: 78.4983, phone: '040-44885000', img: '' },
    { name: 'Gandhi Hospital', location: 'Musheerabad, Hyderabad', lat: 17.3984, lng: 78.4772, phone: '040-27505566', img: '' },
    { name: 'Osmania General Hospital', location: 'Afzal Gunj, Hyderabad', lat: 17.3687, lng: 78.4747, phone: '040-24600122', img: '' },
    { name: "Nizam's Institute (NIMS)", location: 'Punjagutta, Hyderabad', lat: 17.4260, lng: 78.4495, phone: '040-23489000', img: '' },
    { name: 'Continental Hospitals', location: 'Gachibowli, Hyderabad', lat: 17.4401, lng: 78.3489, phone: '040-67001000', img: '' },
    { name: 'Care Hospitals', location: 'Banjara Hills, Hyderabad', lat: 17.4156, lng: 78.4395, phone: '040-30418888', img: '' },
  ];

  const bedData = [
    // [ICU total, ICU avail, Gen total, Gen avail, Emg total, Emg avail]
    [12, 5, 30, 18, 8, 3],
    [10, 2, 25, 22, 6, 6],
    [15, 8, 20, 10, 5, 0],
    [8, 4, 30, 5, 10, 4],
    [10, 3, 25, 12, 6, 2],
    [12, 1, 20, 8, 8, 5],
    [10, 7, 20, 15, 5, 4],
    [8, 6, 25, 20, 6, 3],
  ];

  const seedTransaction = db.transaction(() => {
    hospitals.forEach((h, i) => {
      const result = insertHospital.run(h.name, h.location, h.lat, h.lng, h.phone, h.img);
      const hid = result.lastInsertRowid;
      const beds = bedData[i];
      insertBed.run(hid, 'ICU', beds[0], beds[1]);
      insertBed.run(hid, 'General', beds[2], beds[3]);
      insertBed.run(hid, 'Emergency', beds[4], beds[5]);
    });
  });

  seedTransaction();
  console.log('✅ Database seeded with 8 hospitals');
}

module.exports = db;
