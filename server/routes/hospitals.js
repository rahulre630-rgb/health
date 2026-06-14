const express = require('express');
const db = require('../db');

const router = express.Router();

// ─── List All Hospitals with Bed Availability ────────────
router.get('/', (req, res) => {
  try {
    const hospitals = db.prepare(`
      SELECT 
        h.id, h.name, h.location, h.latitude, h.longitude, h.phone,
        MAX(CASE WHEN b.type = 'ICU' THEN b.available END) as icu_available,
        MAX(CASE WHEN b.type = 'ICU' THEN b.total END) as icu_total,
        MAX(CASE WHEN b.type = 'General' THEN b.available END) as general_available,
        MAX(CASE WHEN b.type = 'General' THEN b.total END) as general_total,
        MAX(CASE WHEN b.type = 'Emergency' THEN b.available END) as emergency_available,
        MAX(CASE WHEN b.type = 'Emergency' THEN b.total END) as emergency_total
      FROM hospitals h
      LEFT JOIN beds b ON h.id = b.hospital_id
      GROUP BY h.id
      ORDER BY h.name
    `).all();

    res.json(hospitals);
  } catch (err) {
    console.error('Hospital list error:', err);
    res.status(500).json({ error: 'Failed to fetch hospitals.' });
  }
});

// ─── Search Hospitals ────────────────────────────────────
router.get('/search', (req, res) => {
  try {
    const query = req.query.q || '';
    const hospitals = db.prepare(`
      SELECT 
        h.id, h.name, h.location, h.latitude, h.longitude, h.phone,
        MAX(CASE WHEN b.type = 'ICU' THEN b.available END) as icu_available,
        MAX(CASE WHEN b.type = 'ICU' THEN b.total END) as icu_total,
        MAX(CASE WHEN b.type = 'General' THEN b.available END) as general_available,
        MAX(CASE WHEN b.type = 'General' THEN b.total END) as general_total,
        MAX(CASE WHEN b.type = 'Emergency' THEN b.available END) as emergency_available,
        MAX(CASE WHEN b.type = 'Emergency' THEN b.total END) as emergency_total
      FROM hospitals h
      LEFT JOIN beds b ON h.id = b.hospital_id
      WHERE h.name LIKE ? OR h.location LIKE ?
      GROUP BY h.id
      ORDER BY h.name
    `).all(`%${query}%`, `%${query}%`);

    res.json(hospitals);
  } catch (err) {
    console.error('Hospital search error:', err);
    res.status(500).json({ error: 'Failed to search hospitals.' });
  }
});

// ─── Get Single Hospital ─────────────────────────────────
router.get('/:id', (req, res) => {
  try {
    const hospital = db.prepare(`
      SELECT 
        h.id, h.name, h.location, h.latitude, h.longitude, h.phone,
        MAX(CASE WHEN b.type = 'ICU' THEN b.available END) as icu_available,
        MAX(CASE WHEN b.type = 'ICU' THEN b.total END) as icu_total,
        MAX(CASE WHEN b.type = 'General' THEN b.available END) as general_available,
        MAX(CASE WHEN b.type = 'General' THEN b.total END) as general_total,
        MAX(CASE WHEN b.type = 'Emergency' THEN b.available END) as emergency_available,
        MAX(CASE WHEN b.type = 'Emergency' THEN b.total END) as emergency_total
      FROM hospitals h
      LEFT JOIN beds b ON h.id = b.hospital_id
      WHERE h.id = ?
      GROUP BY h.id
    `).get(req.params.id);

    if (!hospital) {
      return res.status(404).json({ error: 'Hospital not found.' });
    }

    res.json(hospital);
  } catch (err) {
    console.error('Hospital detail error:', err);
    res.status(500).json({ error: 'Failed to fetch hospital details.' });
  }
});

module.exports = router;
