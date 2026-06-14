const express = require('express');
const db = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// ─── Create Booking ──────────────────────────────────────
router.post('/', authenticateToken, (req, res) => {
  try {
    const { hospital_id, patient_name, contact, age, gender, bed_type, ambulance_required } = req.body;

    if (!hospital_id || !patient_name || !contact || !bed_type) {
      return res.status(400).json({ error: 'Missing required booking fields.' });
    }

    // Check bed availability
    const bed = db.prepare(
      'SELECT * FROM beds WHERE hospital_id = ? AND type = ?'
    ).get(hospital_id, bed_type);

    if (!bed || bed.available <= 0) {
      return res.status(409).json({ error: `No ${bed_type} beds available at this hospital.` });
    }

    // Transaction: create booking + decrement bed + create ambulance tracking
    const createBooking = db.transaction(() => {
      // Decrement available beds
      db.prepare(
        'UPDATE beds SET available = available - 1 WHERE hospital_id = ? AND type = ?'
      ).run(hospital_id, bed_type);

      // Create booking
      const result = db.prepare(`
        INSERT INTO bookings (user_id, hospital_id, patient_name, contact, age, gender, bed_type, ambulance_required)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(req.user.id, hospital_id, patient_name, contact, age || null, gender || null, bed_type, ambulance_required ? 1 : 0);

      const bookingId = result.lastInsertRowid;

      // Create ambulance tracking if required
      let ambulanceId = null;
      if (ambulance_required) {
        const ambResult = db.prepare(
          'INSERT INTO ambulance_tracking (booking_id, status, progress) VALUES (?, ?, ?)'
        ).run(bookingId, 'dispatched', 0);
        ambulanceId = ambResult.lastInsertRowid;
      }

      return { bookingId, ambulanceId };
    });

    const { bookingId, ambulanceId } = createBooking();

    // Get hospital name for response
    const hospital = db.prepare('SELECT name FROM hospitals WHERE id = ?').get(hospital_id);

    res.status(201).json({
      message: 'Bed booked successfully!',
      booking: {
        id: bookingId,
        hospital: hospital.name,
        patient_name,
        bed_type,
        ambulance_required: !!ambulance_required,
        ambulance_id: ambulanceId,
        status: 'confirmed'
      }
    });
  } catch (err) {
    console.error('Booking error:', err);
    res.status(500).json({ error: 'Failed to create booking.' });
  }
});

// ─── Get User's Bookings ─────────────────────────────────
router.get('/', authenticateToken, (req, res) => {
  try {
    const bookings = db.prepare(`
      SELECT 
        b.id, b.patient_name, b.contact, b.age, b.gender, 
        b.bed_type, b.ambulance_required, b.status, b.booking_time,
        h.name as hospital_name, h.location as hospital_location,
        a.id as ambulance_id, a.status as ambulance_status, a.progress as ambulance_progress
      FROM bookings b
      JOIN hospitals h ON b.hospital_id = h.id
      LEFT JOIN ambulance_tracking a ON b.id = a.booking_id
      WHERE b.user_id = ?
      ORDER BY b.booking_time DESC
    `).all(req.user.id);

    res.json(bookings);
  } catch (err) {
    console.error('Bookings list error:', err);
    res.status(500).json({ error: 'Failed to fetch bookings.' });
  }
});

// ─── Get Ambulance Tracking ──────────────────────────────
router.get('/:id/ambulance', authenticateToken, (req, res) => {
  try {
    const tracking = db.prepare(`
      SELECT a.*, b.patient_name, h.name as hospital_name
      FROM ambulance_tracking a
      JOIN bookings b ON a.booking_id = b.id
      JOIN hospitals h ON b.hospital_id = h.id
      WHERE a.booking_id = ? AND b.user_id = ?
    `).get(req.params.id, req.user.id);

    if (!tracking) {
      return res.status(404).json({ error: 'Ambulance tracking not found.' });
    }

    res.json(tracking);
  } catch (err) {
    console.error('Ambulance tracking error:', err);
    res.status(500).json({ error: 'Failed to fetch ambulance tracking.' });
  }
});

// ─── Update Ambulance Progress (internal/simulation) ─────
router.put('/:id/ambulance', authenticateToken, (req, res) => {
  try {
    const { progress, status } = req.body;

    db.prepare(`
      UPDATE ambulance_tracking 
      SET progress = ?, status = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE booking_id = ?
    `).run(progress, status, req.params.id);

    res.json({ message: 'Ambulance status updated.', progress, status });
  } catch (err) {
    console.error('Ambulance update error:', err);
    res.status(500).json({ error: 'Failed to update ambulance status.' });
  }
});

module.exports = router;
