/* ═══════════════════════════════════════════════════════════
   HOSPiTrack — Client Application Logic
   SPA with API integration
   ═══════════════════════════════════════════════════════════ */

const API = '/api';

// ─── State ──────────────────────────────────────────────
let state = {
  token: localStorage.getItem('hospitrack_token'),
  user: JSON.parse(localStorage.getItem('hospitrack_user') || 'null'),
  loginUserId: null,
  hospitals: [],
  currentBooking: null,
};

// ─── API Helper ─────────────────────────────────────────
async function api(endpoint, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (state.token) {
    headers['Authorization'] = `Bearer ${state.token}`;
  }

  try {
    const res = await fetch(`${API}${endpoint}`, {
      ...options,
      headers: { ...headers, ...options.headers },
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Something went wrong');
    return data;
  } catch (err) {
    throw err;
  }
}

// ─── Page Navigation ────────────────────────────────────
function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const page = document.getElementById(pageId);
  if (page) page.classList.add('active');

  // Update header visibility
  const header = document.getElementById('app-header');
  const authPages = ['page-welcome', 'page-signin', 'page-signup', 'page-forgot', 'page-otp', 'page-created'];
  if (authPages.includes(pageId)) {
    header.style.display = 'none';
  } else {
    header.style.display = 'flex';
    if (state.user) {
      document.getElementById('header-email').textContent = state.user.email;
    }
  }
}

// ─── Toast Notifications ────────────────────────────────
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;

  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  toast.innerHTML = `<span>${icons[type] || ''}</span> ${message}`;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// ─── Auth: Sign Up ──────────────────────────────────────
async function handleSignup(e) {
  e.preventDefault();
  const email = document.getElementById('signup-email').value.trim();
  const password = document.getElementById('signup-password').value;
  const confirm = document.getElementById('signup-confirm').value;
  const msgEl = document.getElementById('signup-msg');

  if (!email || !password) {
    msgEl.className = 'alert alert-error';
    msgEl.textContent = 'Please fill in all fields.';
    return;
  }

  if (password !== confirm) {
    msgEl.className = 'alert alert-error';
    msgEl.textContent = 'Passwords do not match.';
    return;
  }

  if (password.length < 4) {
    msgEl.className = 'alert alert-error';
    msgEl.textContent = 'Password must be at least 4 characters.';
    return;
  }

  const btn = e.target.querySelector('.btn-primary');
  btn.classList.add('btn-loading');

  try {
    const data = await api('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    document.getElementById('created-email').textContent = email;
    showPage('page-created');
    showToast('Account created successfully!', 'success');
  } catch (err) {
    msgEl.className = 'alert alert-error';
    msgEl.textContent = err.message;
  } finally {
    btn.classList.remove('btn-loading');
  }
}

// ─── Auth: Login ────────────────────────────────────────
async function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const msgEl = document.getElementById('login-msg');

  if (!email || !password) {
    msgEl.className = 'alert alert-error';
    msgEl.textContent = 'Please enter email and password.';
    return;
  }

  const btn = e.target.querySelector('.btn-primary');
  btn.classList.add('btn-loading');

  try {
    const data = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    state.loginUserId = data.userId;
    document.getElementById('otp-email-display').textContent = email;
    showPage('page-otp');
    showToast('OTP sent! Check server console for the code.', 'info');

    // Focus first OTP input
    setTimeout(() => document.getElementById('otp-1').focus(), 300);
  } catch (err) {
    msgEl.className = 'alert alert-error';
    msgEl.textContent = err.message;
  } finally {
    btn.classList.remove('btn-loading');
  }
}

// ─── OTP Input Auto-Focus ───────────────────────────────
function setupOTPInputs() {
  const inputs = document.querySelectorAll('.otp-input');
  inputs.forEach((input, i) => {
    input.addEventListener('input', (e) => {
      const val = e.target.value;
      if (val.length === 1 && i < inputs.length - 1) {
        inputs[i + 1].focus();
      }
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !e.target.value && i > 0) {
        inputs[i - 1].focus();
      }
    });
    // Prevent non-numeric input
    input.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/[^0-9]/g, '');
    });
  });
}

// ─── Auth: Verify OTP ───────────────────────────────────
async function handleVerifyOTP() {
  const inputs = document.querySelectorAll('.otp-input');
  const otp = Array.from(inputs).map(i => i.value).join('');
  const msgEl = document.getElementById('otp-msg');

  if (otp.length !== 4) {
    msgEl.className = 'alert alert-error';
    msgEl.textContent = 'Please enter the complete 4-digit OTP.';
    return;
  }

  const btn = document.getElementById('otp-verify-btn');
  btn.classList.add('btn-loading');

  try {
    const data = await api('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ userId: state.loginUserId, otp }),
    });

    // Save auth
    state.token = data.token;
    state.user = data.user;
    localStorage.setItem('hospitrack_token', data.token);
    localStorage.setItem('hospitrack_user', JSON.stringify(data.user));

    showToast('Welcome to HOSPiTrack!', 'success');
    showPage('page-dashboard');
    loadHospitals();
  } catch (err) {
    msgEl.className = 'alert alert-error';
    msgEl.textContent = err.message;
    // Shake animation
    inputs.forEach(i => {
      i.classList.add('input-error');
      setTimeout(() => i.classList.remove('input-error'), 1000);
    });
  } finally {
    btn.classList.remove('btn-loading');
  }
}

// ─── Logout ─────────────────────────────────────────────
function handleLogout() {
  state.token = null;
  state.user = null;
  state.loginUserId = null;
  localStorage.removeItem('hospitrack_token');
  localStorage.removeItem('hospitrack_user');

  // Clear form fields
  document.querySelectorAll('input').forEach(i => i.value = '');
  document.querySelectorAll('.alert').forEach(a => a.textContent = '');
  document.querySelectorAll('.otp-input').forEach(i => i.value = '');

  showPage('page-welcome');
  showToast('Logged out successfully.', 'info');
}

// ─── Load Hospitals ─────────────────────────────────────
async function loadHospitals() {
  try {
    state.hospitals = await api('/hospitals');
    renderHospitals(state.hospitals);
  } catch (err) {
    showToast('Failed to load hospitals.', 'error');
  }
}

// ─── Render Hospital Cards ──────────────────────────────
function renderHospitals(hospitals) {
  const grid = document.getElementById('hospital-grid');
  if (!hospitals.length) {
    grid.innerHTML = `
      <div class="empty-state">
        <span class="empty-state-icon">🏥</span>
        <p>No hospitals found matching your search.</p>
      </div>`;
    return;
  }

  grid.innerHTML = hospitals.map(h => {
    const icuBadge = getBedBadge('ICU', h.icu_available, h.icu_total);
    const genBadge = getBedBadge('General', h.general_available, h.general_total);
    const emgBadge = getBedBadge('Emergency', h.emergency_available, h.emergency_total);

    return `
      <div class="hospital-card">
        <div class="hospital-header">
          <div>
            <div class="hospital-name">🏥 ${h.name}</div>
            <div class="hospital-location">📍 ${h.location}</div>
          </div>
          <div class="hospital-phone">📞 ${h.phone}</div>
        </div>
        <div class="bed-badges">
          ${icuBadge}${genBadge}${emgBadge}
        </div>
        <div class="hospital-actions">
          <button class="btn btn-primary btn-sm" onclick="startBooking(${h.id}, '${h.name.replace(/'/g, "\\'")}')">Book Bed</button>
          <button class="btn btn-secondary btn-sm" onclick="viewOnMap(${h.latitude}, ${h.longitude}, '${h.name.replace(/'/g, "\\'")}')">View Map</button>
        </div>
      </div>`;
  }).join('');
}

function getBedBadge(type, available, total) {
  let cls = 'bed-badge-available';
  if (available === 0) cls = 'bed-badge-full';
  else if (available <= Math.ceil(total * 0.3)) cls = 'bed-badge-low';

  return `<span class="bed-badge ${cls}">
    <span class="bed-badge-dot"></span>
    ${type}: ${available}/${total}
  </span>`;
}

// ─── Search Hospitals ───────────────────────────────────
let searchTimeout;
function handleHospitalSearch(e) {
  clearTimeout(searchTimeout);
  const query = e.target.value.toLowerCase();
  searchTimeout = setTimeout(() => {
    const filtered = state.hospitals.filter(h =>
      h.name.toLowerCase().includes(query) ||
      h.location.toLowerCase().includes(query)
    );
    renderHospitals(filtered);
  }, 200);
}

// ─── Start Booking ──────────────────────────────────────
function startBooking(hospitalId, hospitalName) {
  const select = document.getElementById('booking-hospital');
  // Set hospital
  select.innerHTML = `<option value="${hospitalId}">${hospitalName}</option>`;
  
  // Find the hospital and populate bed types
  const hospital = state.hospitals.find(h => h.id === hospitalId);
  const bedSelect = document.getElementById('booking-bed-type');
  bedSelect.innerHTML = '<option value="">Select Bed Type</option>';
  
  if (hospital) {
    if (hospital.icu_available > 0) bedSelect.innerHTML += `<option value="ICU">ICU (${hospital.icu_available} available)</option>`;
    if (hospital.general_available > 0) bedSelect.innerHTML += `<option value="General">General (${hospital.general_available} available)</option>`;
    if (hospital.emergency_available > 0) bedSelect.innerHTML += `<option value="Emergency">Emergency (${hospital.emergency_available} available)</option>`;
  }

  showPage('page-booking');
}

// ─── Handle Booking Submit ──────────────────────────────
async function handleBooking(e) {
  e.preventDefault();
  const msgEl = document.getElementById('booking-msg');

  const hospitalSelect = document.getElementById('booking-hospital');
  const hospitalId = parseInt(hospitalSelect.value);
  const patientName = document.getElementById('booking-name').value.trim();
  const contact = document.getElementById('booking-contact').value.trim();
  const age = document.getElementById('booking-age').value;
  const gender = document.getElementById('booking-gender').value;
  const bedType = document.getElementById('booking-bed-type').value;
  const ambulance = document.getElementById('booking-ambulance').value;

  if (!patientName || !contact || !bedType) {
    msgEl.className = 'alert alert-error';
    msgEl.textContent = 'Please fill in all required fields.';
    return;
  }

  // Show payment modal
  showPaymentModal(hospitalId, patientName, contact, age, gender, bedType, ambulance === 'yes');
}

// ─── Payment Modal ──────────────────────────────────────
function showPaymentModal(hospitalId, patientName, contact, age, gender, bedType, ambulanceRequired) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'payment-modal';

  const amount = bedType === 'ICU' ? 5000 : bedType === 'Emergency' ? 3000 : 1500;
  const ambAmount = ambulanceRequired ? 500 : 0;
  const total = amount + ambAmount;

  overlay.innerHTML = `
    <div class="modal">
      <h3>💳 Payment Summary</h3>
      <div style="margin-bottom: 24px;">
        <div style="display: flex; justify-content: space-between; padding: 8px 0; color: var(--text-secondary); font-size: 14px;">
          <span>${bedType} Bed</span><span>₹${amount.toLocaleString()}</span>
        </div>
        ${ambulanceRequired ? `<div style="display: flex; justify-content: space-between; padding: 8px 0; color: var(--text-secondary); font-size: 14px;">
          <span>Ambulance Service</span><span>₹${ambAmount.toLocaleString()}</span>
        </div>` : ''}
        <div style="border-top: 1px solid var(--border); margin-top: 8px; padding-top: 12px; display: flex; justify-content: space-between; font-weight: 700;">
          <span>Total</span><span class="modal-amount" style="font-size: 1.5rem;">₹${total.toLocaleString()}</span>
        </div>
      </div>
      <div class="btn-group">
        <button class="btn btn-secondary" onclick="closePaymentModal()">Cancel</button>
        <button class="btn btn-primary" id="pay-btn" onclick="processPayment(${hospitalId}, '${patientName.replace(/'/g, "\\'")}', '${contact}', ${age || 'null'}, '${gender}', '${bedType}', ${ambulanceRequired})">
          Pay ₹${total.toLocaleString()}
        </button>
      </div>
    </div>`;

  document.body.appendChild(overlay);
}

function closePaymentModal() {
  const modal = document.getElementById('payment-modal');
  if (modal) modal.remove();
}

async function processPayment(hospitalId, patientName, contact, age, gender, bedType, ambulanceRequired) {
  const payBtn = document.getElementById('pay-btn');
  payBtn.classList.add('btn-loading');
  payBtn.textContent = 'Processing...';

  try {
    // Simulate payment delay
    await new Promise(resolve => setTimeout(resolve, 1500));

    const data = await api('/bookings', {
      method: 'POST',
      body: JSON.stringify({
        hospital_id: hospitalId,
        patient_name: patientName,
        contact,
        age,
        gender,
        bed_type: bedType,
        ambulance_required: ambulanceRequired,
      }),
    });

    closePaymentModal();
    state.currentBooking = data.booking;
    showToast('Bed booked successfully!', 'success');

    // Clear form
    document.getElementById('booking-form').reset();

    if (ambulanceRequired) {
      showPage('page-ambulance');
      startAmbulanceTracking(data.booking.id);
    } else {
      showPage('page-dashboard');
      loadHospitals(); // Refresh availability
    }
  } catch (err) {
    closePaymentModal();
    showToast(err.message, 'error');
  }
}

// ─── Ambulance Tracker ──────────────────────────────────
function startAmbulanceTracking(bookingId) {
  let progress = 0;
  const fill = document.getElementById('amb-progress-fill');
  const statusEl = document.getElementById('amb-status');
  const steps = document.querySelectorAll('.tracker-step');

  const stages = [
    { at: 0, status: '🚑 Ambulance Dispatched', step: 0 },
    { at: 20, status: '🚑 Driver Assigned - En Route', step: 1 },
    { at: 50, status: '🚑 Ambulance On The Way', step: 2 },
    { at: 80, status: '🚑 Nearing Your Location', step: 3 },
    { at: 100, status: '✅ Ambulance Has Arrived!', step: 4 },
  ];

  const interval = setInterval(() => {
    progress += 5;
    if (progress > 100) progress = 100;

    fill.style.width = progress + '%';

    // Find current stage
    let currentStage = stages[0];
    for (const stage of stages) {
      if (progress >= stage.at) currentStage = stage;
    }

    statusEl.textContent = currentStage.status;

    // Update steps
    steps.forEach((step, i) => {
      step.classList.remove('active', 'completed');
      if (i < currentStage.step) step.classList.add('completed');
      if (i === currentStage.step) step.classList.add('active');
    });

    if (progress >= 100) {
      clearInterval(interval);
      showToast('Ambulance has arrived!', 'success');
    }
  }, 600);
}

// ─── Map View ───────────────────────────────────────────
function viewOnMap(lat, lng, name) {
  showPage('page-map');
  const iframe = document.getElementById('map-iframe');
  iframe.src = `https://maps.google.com/maps?q=${lat},${lng}&z=15&output=embed`;
  document.getElementById('map-hospital-name').textContent = name;
}

function getMyLocation() {
  const locEl = document.getElementById('location-display');
  locEl.textContent = '📡 Getting your location...';

  navigator.geolocation.getCurrentPosition(
    (p) => {
      const lat = p.coords.latitude.toFixed(4);
      const lng = p.coords.longitude.toFixed(4);
      locEl.textContent = `📍 Your Location: ${lat}, ${lng}`;

      const iframe = document.getElementById('map-iframe');
      iframe.src = `https://maps.google.com/maps?q=hospitals+near+${lat},${lng}&z=13&output=embed`;
    },
    () => {
      locEl.textContent = '❌ Location access denied.';
    }
  );
}

// ─── Chatbot ────────────────────────────────────────────
const chatResponses = {
  'bed': 'You can search for available beds in the "Search Hospitals" section. Each hospital shows real-time ICU, General, and Emergency bed availability.',
  'book': 'To book a bed, go to "Search Hospitals", find a hospital with availability, and click "Book Bed". You\'ll fill in patient details and make a payment.',
  'ambulance': 'When booking a bed, you can request an ambulance. Select "Yes" for ambulance and after payment, you\'ll see a live tracker with the ambulance status.',
  'hospital': 'We have 8 hospitals listed in Telangana including Apollo, Yashoda, KIMS, Gandhi, Osmania, NIMS, Continental, and Care Hospitals.',
  'emergency': 'For emergencies, search for hospitals with Emergency beds available. You can also call the hospital directly using the phone number listed.',
  'payment': 'We accept simulated payments. ICU beds are ₹5,000, Emergency beds ₹3,000, and General beds ₹1,500. Ambulance service adds ₹500.',
  'icu': 'ICU (Intensive Care Unit) beds are for critical patients. Availability varies — check the Search section for real-time status.',
  'help': 'I can help with: bed availability, booking process, ambulance tracking, hospital information, payments, and emergencies. Just ask!',
  'hi': 'Hello! 👋 I\'m your HOSPiTrack assistant. How can I help you today?',
  'hello': 'Hi there! 👋 Welcome to HOSPiTrack. Ask me about bed availability, bookings, ambulances, or hospitals.',
  'thank': 'You\'re welcome! 😊 Let me know if you need anything else.',
  'contact': 'Each hospital\'s phone number is listed in the Search section. You can also book beds directly through the app.',
  'location': 'All our listed hospitals are in Telangana, primarily in Hyderabad. Use the Map View to see nearby hospitals.',
};

function sendChatMessage() {
  const input = document.getElementById('chat-input');
  const msg = input.value.trim();
  if (!msg) return;

  const messages = document.getElementById('chat-messages');

  // Add user message
  messages.innerHTML += `
    <div class="chat-msg chat-msg-user">
      <div class="chat-msg-sender">You</div>
      ${msg}
    </div>`;

  input.value = '';

  // Typing indicator
  messages.innerHTML += `<div class="chat-typing" id="typing"><span></span><span></span><span></span></div>`;
  messages.scrollTop = messages.scrollHeight;

  // Generate response
  setTimeout(() => {
    const typing = document.getElementById('typing');
    if (typing) typing.remove();

    let response = 'I\'m not sure about that. Try asking about beds, bookings, ambulance, hospitals, payments, or emergencies. Type "help" for more options.';

    const lowerMsg = msg.toLowerCase();
    for (const [keyword, reply] of Object.entries(chatResponses)) {
      if (lowerMsg.includes(keyword)) {
        response = reply;
        break;
      }
    }

    messages.innerHTML += `
      <div class="chat-msg chat-msg-bot">
        <div class="chat-msg-sender">🤖 HOSPiBot</div>
        ${response}
      </div>`;

    messages.scrollTop = messages.scrollHeight;
  }, 800 + Math.random() * 600);
}

// ─── My Bookings ────────────────────────────────────────
async function loadBookings() {
  const list = document.getElementById('bookings-list');
  list.innerHTML = '<div class="skeleton skeleton-card"></div><div class="skeleton skeleton-card"></div>';

  try {
    const bookings = await api('/bookings');
    if (!bookings.length) {
      list.innerHTML = `
        <div class="empty-state">
          <span class="empty-state-icon">📋</span>
          <p>No bookings yet. Search for a hospital and book a bed to get started!</p>
        </div>`;
      return;
    }

    list.innerHTML = bookings.map(b => {
      const date = new Date(b.booking_time).toLocaleDateString('en-IN', {
        day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });

      return `
        <div class="booking-item">
          <div class="booking-info">
            <h4>🏥 ${b.hospital_name}</h4>
            <p>Patient: ${b.patient_name} · ${b.bed_type} Bed</p>
            <p>📅 ${date}</p>
          </div>
          <span class="booking-status booking-status-${b.status}">${b.status}</span>
        </div>`;
    }).join('');
  } catch (err) {
    list.innerHTML = `<div class="alert alert-error">Failed to load bookings.</div>`;
  }
}

// ─── Chat Enter Key ─────────────────────────────────────
function handleChatKeypress(e) {
  if (e.key === 'Enter') sendChatMessage();
}

// ─── Initialization ─────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  setupOTPInputs();

  // Check if already logged in
  if (state.token && state.user) {
    showPage('page-dashboard');
    loadHospitals();
  } else {
    showPage('page-welcome');
  }
});
