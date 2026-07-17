// API Host Configuration (Auto-detect if running on Go server or XAMPP)
const API_HOST = window.location.port === '8080' ? '' : `http://${window.location.hostname}:8080`;

// Offline Demo Mode Switch (Set to true for Vercel deployment without backend)
const MOCK_MODE = true;


/* ==========================================================================
   MOBILE ZOOM SCALING — Scales the 393px Figma layout to any screen width.
   Uses CSS `zoom` (not transform:scale) so layout reflows correctly.
   ========================================================================== */
function applyMobileZoom() {
  const DESIGN_WIDTH = 393; // Figma canvas width
  const vw = window.innerWidth;

  if (vw >= 480) {
    // Desktop: remove any zoom scaling
    document.querySelectorAll('.page > div').forEach(el => {
      el.style.zoom = '';
      el.style.width = '';
    });
    return;
  }

  const scale = vw / DESIGN_WIDTH;

  document.querySelectorAll('.page > div').forEach(el => {
    el.style.zoom = scale;
    el.style.width = DESIGN_WIDTH + 'px';
    // After zoom, the element renders at vw width (correct)
    // and its layout footprint also becomes vw width (zoom reflows layout)
  });
}

// Apply on load and on resize
window.addEventListener('resize', applyMobileZoom);
// Also re-apply whenever a page tab is navigated to
window.addEventListener('pageSwitch', applyMobileZoom);
applyMobileZoom();



// Global App State (Static for Prototype Mode)
let appState = {
  token: null,
  user: null,
  activeCartridge: 'Lavender',
  deviceConnected: true,
  batteryLevel: 100,
  intensity: 65,
  currentHeartRate: 68,
  currentStressIndex: 35,
  currentHRV: 72,
  loyaltyPoints: 4820
};

// UI Navigation States
let onboardingSlideIndex = 0;
const totalOnboardingSlides = 4;

// Chart Instances
let stressChartInstance = null;
let weeklyChartInstance = null;

// Scent Emitter Canvas Particle Variables
let canvas = null;
let ctx = null;
let particles = [];
let animationId = null;

// Scent Color Palette Mapping
const scentColors = {
  Lavender: { primary: '#A78BFA', secondary: '#C084FC', particles: ['#A78BFA', '#C084FC', '#D8B4FE'] },
  Vanilla: { primary: '#34D399', secondary: '#6EE7B7', particles: ['#34D399', '#6EE7B7', '#A7F3D0'] },
  Gold: { primary: '#FBBF24', secondary: '#FDE047', particles: ['#FBBF24', '#FDE047', '#FEF08A'] },
  Blue: { primary: '#60A5FA', secondary: '#93C5FD', particles: ['#60A5FA', '#93C5FD', '#BFDBFE'] },
  Energy: { primary: '#F97316', secondary: '#FDBA74', particles: ['#F97316', '#FDBA74', '#FFEDD5'] },
  Earth: { primary: '#92400E', secondary: '#B45309', particles: ['#92400E', '#B45309', '#F59E0B'] }
};

const scentCartridgeLevels = {
  Lavender: 'Catridges 1',
  Vanilla: 'Catridges 2',
  Gold: 'Catridges 3',
  Blue: 'Catridges 4',
  Energy: 'Catridges 5',
  Earth: 'Catridges 6'
};


/* ==========================================================================
   INITIALIZATION & EVENT BINDINGS
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  // Apply mobile zoom scaling immediately on load
  applyMobileZoom();
  // 1. Splash Screen Transition (Auto-navigate or Click anywhere to skip)
  const splashScreen = document.getElementById('screen-splash');
  let splashTimeout = setTimeout(() => {
    navigateTo('screen-onboarding');
  }, 1000);

  splashScreen.addEventListener('click', () => {
    clearTimeout(splashTimeout);
    navigateTo('screen-onboarding');
  });

  // 2. Onboarding Slide Transition Logic
  const slidesContainer = document.getElementById('slides-container');
  const indicators = document.querySelectorAll('.slider-indicators .indicator');
  const btnOnboardingContinue = document.getElementById('btn-onboarding-continue');
  
  btnOnboardingContinue.addEventListener('click', () => {
    if (onboardingSlideIndex < totalOnboardingSlides - 1) {
      onboardingSlideIndex++;
      slidesContainer.style.transform = `translateX(-${onboardingSlideIndex * 25}%)`;
      // Update indicators
      indicators.forEach((ind, idx) => {
        if (idx === onboardingSlideIndex) ind.classList.add('active');
        else ind.classList.remove('active');
      });
    } else {
      navigateTo('screen-register');
    }
  });

  // Auth Links Navigation
  document.getElementById('link-onboarding-signin').addEventListener('click', () => navigateTo('screen-login'));
  document.getElementById('link-register-signin').addEventListener('click', () => navigateTo('screen-login'));
  document.getElementById('link-login-register').addEventListener('click', () => navigateTo('screen-register'));
  document.getElementById('btn-login-back').addEventListener('click', () => navigateTo('screen-onboarding'));

  // 3. Tab Bar Page Navigation
  const tabItems = document.querySelectorAll('.tab-bar .tab-item');
  tabItems.forEach(item => {
    item.addEventListener('click', () => {
      const targetPageId = item.getAttribute('data-target');
      
      // Update active state in UI tab bar
      tabItems.forEach(t => t.classList.remove('active'));
      item.classList.add('active');

      // Switch active tab page
      const pages = document.querySelectorAll('.main-layout .page');
      pages.forEach(page => {
        if (page.id === targetPageId) page.classList.add('active');
        else page.classList.remove('active');
      });

      // Hide back button in header
      document.getElementById('header-back-btn').style.display = 'none';
      
      // Update header title
      const headerTitle = document.getElementById('header-title-text');
      if (targetPageId === 'page-home') headerTitle.innerText = 'AETHER';
      else if (targetPageId === 'page-scent') headerTitle.innerText = 'SCENT';
      else if (targetPageId === 'page-analytics') headerTitle.innerText = 'DISCOVERY';
      else if (targetPageId === 'page-circle') headerTitle.innerText = 'CIRCLE';

      // Auto-resize canvas when opening Scent Control
      if (targetPageId === 'page-scent') {
        resizeScentCanvas();
      }

      // Re-apply mobile zoom scaling on every tab switch
      setTimeout(applyMobileZoom, 10);
    });
  });

  // 4. Register & Login Form Handler
  document.getElementById('register-form').addEventListener('submit', handleRegister);
  document.getElementById('login-form').addEventListener('submit', handleLogin);

  // 5. Spray Scent triggers
  document.getElementById('btn-spray-now').addEventListener('click', triggerSprayEffect);
  document.getElementById('btn-scent-spray').addEventListener('click', triggerSprayEffect);

  // 6. Intensity Slider Handler
  const intensitySlider = document.getElementById('scent-intensity-slider');
  const intensityVal = document.getElementById('intensity-val');
  intensitySlider.addEventListener('input', (e) => {
    const val = e.target.value;
    intensityVal.innerText = val + '%';
    
    // Update visual track bar & thumb positions dynamically on drag
    const bar = document.getElementById('scent-intensity-bar');
    if (bar) bar.style.width = `${val}%`;
    const thumb = document.getElementById('scent-intensity-thumb');
    if (thumb) {
      const leftPx = (val / 100) * (283 - 16);
      thumb.style.left = `${leftPx}px`;
    }

    updateDeviceIntensity(parseInt(val));
  });

  // Cartridge Cards Click Binding
  setupCartridgeCards();

  // 7. Loyalty Points Redemption Click Binding
  document.getElementById('btn-redeem-points').addEventListener('click', handleRedeemPoints);
  document.getElementById('btn-view-rewards').addEventListener('click', () => {
    showToast('Achievement Hub & list reward termuat!', 'fa-award');
    document.getElementById('btn-achievement-hub').scrollIntoView({ behavior: 'smooth' });
  });

  // 8. Log Out
  document.getElementById('btn-signout').addEventListener('click', logout);

  // 9. Add to Cart button listener
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-add-to-cart');
    if (btn) {
      e.preventDefault();
      showToast('Aether Necklace Athena added to cart!', 'fa-circle-check');
    }
  });

  // Initialize Canvas Particles
  initScentCanvas();
});


/* ==========================================================================
   NAVIGATION ENGINE (SPA ROUTER)
   ========================================================================== */

function navigateTo(screenId) {
  const screens = document.querySelectorAll('.app-viewport > .screen');
  const mainLayout = document.getElementById('main-layout');

  // Hide all root screens
  screens.forEach(s => s.classList.remove('active'));
  mainLayout.style.display = 'none';

  if (screenId === 'main-layout') {
    mainLayout.style.display = 'flex';
    // Navigate default to Home page
    document.querySelector('.tab-bar .tab-item[data-target="page-home"]').click();
  } else {
    const targetScreen = document.getElementById(screenId);
    if (targetScreen) {
      targetScreen.classList.add('active');
    }
  }
}

// Show Toast Notification Popups
function showToast(message, iconClass = 'fa-circle-info') {
  const toast = document.getElementById('toast-notif');
  const icon = document.getElementById('toast-icon');
  const msg = document.getElementById('toast-message');

  icon.className = `fa-solid ${iconClass}`;
  msg.innerText = message;
  toast.classList.add('active');

  setTimeout(() => {
    toast.classList.remove('active');
  }, 3000);
}


/* ==========================================================================
   AUTHENTICATION LOGIC (API SYNC)
   ========================================================================== */

async function handleRegister(e) {
  e.preventDefault();
  
  const fullName = document.getElementById('reg-name').value;
  const email = document.getElementById('reg-email').value;
  const password = document.getElementById('reg-password').value;
  const confirmPwd = document.getElementById('reg-confirm').value;
  const errorMsg = document.getElementById('register-error');

  errorMsg.style.display = 'none';

  if (password !== confirmPwd) {
    errorMsg.innerText = "Konfirmasi password tidak cocok.";
    errorMsg.style.display = 'block';
    return;
  }

  const payload = { full_name: fullName, email: email, password: password };

  if (MOCK_MODE) {
    appState.token = 'mock-jwt-token-12345';
    appState.user = { name: fullName, email: email };
    
    // Update UI Profile Data
    document.getElementById('user-display-name').innerText = fullName;
    document.getElementById('profile-name').innerText = fullName;
    document.getElementById('profile-email').innerText = email;
    
    showToast('Registrasi berhasil! (Demo Mode)', 'fa-circle-check');
    navigateTo('main-layout');
    
    // Apply mobile zoom right after layout becomes visible
    setTimeout(applyMobileZoom, 50);
    
    // Load initial dashboard statistics
    fetchDeviceStatus();
    fetchLoyaltyProfile();
    fetchArticles();
    initCharts();
    return;
  }

  try {
    const res = await fetch(`${API_HOST}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json();

    if (res.ok) {
      appState.token = data.token;
      appState.user = data.user;
      
      // Update UI Profile Data
      document.getElementById('user-display-name').innerText = data.user.name;
      document.getElementById('profile-name').innerText = data.user.name;
      document.getElementById('profile-email').innerText = data.user.email;
      
      showToast('Registrasi berhasil! Selamat datang di Aether.', 'fa-circle-check');
      navigateTo('main-layout');
      
      // Load initial dashboard statistics
      fetchDeviceStatus();
      fetchLoyaltyProfile();
      fetchArticles();
      initCharts();
    } else {
      errorMsg.innerText = data.error || "Pendaftaran gagal.";
      errorMsg.style.display = 'block';
    }
  } catch (err) {
    console.error(err);
    errorMsg.innerText = "Gagal terhubung ke backend Golang.";
    errorMsg.style.display = 'block';
  }
}

async function handleLogin(e) {
  e.preventDefault();
  
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;
  const errorMsg = document.getElementById('login-error');

  errorMsg.style.display = 'none';

  const payload = { email: email, password: password };

  if (MOCK_MODE) {
    appState.token = 'mock-jwt-token-12345';
    const displayName = email.split('@')[0].charAt(0).toUpperCase() + email.split('@')[0].slice(1);
    appState.user = { name: displayName, email: email };
    
    // Update UI Profile Data
    document.getElementById('user-display-name').innerText = displayName;
    document.getElementById('profile-name').innerText = displayName;
    document.getElementById('profile-email').innerText = email;
    
    showToast('Login Berhasil. (Demo Mode)', 'fa-circle-check');
    navigateTo('main-layout');
    
    // Apply mobile zoom right after layout becomes visible
    setTimeout(applyMobileZoom, 50);
    
    // Load dashboard data
    fetchDeviceStatus();
    fetchLoyaltyProfile();
    fetchArticles();
    initCharts();
    return;
  }

  try {
    const res = await fetch(`${API_HOST}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json();

    if (res.ok) {
      appState.token = data.token;
      appState.user = data.user;
      
      // Update UI Profile Data
      document.getElementById('user-display-name').innerText = data.user.name;
      document.getElementById('profile-name').innerText = data.user.name;
      document.getElementById('profile-email').innerText = data.user.email;
      
      showToast('Login Berhasil. Selamat datang kembali!', 'fa-circle-check');
      navigateTo('main-layout');
      
      // Apply mobile zoom right after layout becomes visible
      setTimeout(applyMobileZoom, 50);
      
      // Load dashboard data
      fetchDeviceStatus();
      fetchLoyaltyProfile();
      fetchArticles();
      initCharts();

    } else {
      errorMsg.innerText = data.error || "Login gagal. Periksa email & password.";
      errorMsg.style.display = 'block';
    }
  } catch (err) {
    console.error(err);
    errorMsg.innerText = "Gagal terhubung ke server backend.";
    errorMsg.style.display = 'block';
  }
}

function logout() {
  appState.token = null;
  appState.user = null;
  showToast('Berhasil keluar dari akun.', 'fa-circle-check');
  navigateTo('screen-login');
}


/* ==========================================================================
   DEVICE & SCENT ACTIONS (API SYNC)
   ========================================================================== */

async function fetchDeviceStatus() {
  if (MOCK_MODE) {
    updateDeviceStatusUI();
    return;
  }
  try {
    const res = await fetch(`${API_HOST}/api/device/status`);
    const data = await res.json();

    if (res.ok) {
      appState.batteryLevel = data.battery;
      appState.activeCartridge = data.active_scent;
      appState.intensity = data.intensity;

      updateDeviceStatusUI();
    }
  } catch (err) {
    console.error(err);
  }
}

function updateDeviceStatusUI() {
  // Update battery level text & icon
  if (document.getElementById('device-battery-text')) {
    document.getElementById('device-battery-text').innerText = `${appState.batteryLevel}%`;
  }
  if (document.getElementById('scent-device-battery-text')) {
    document.getElementById('scent-device-battery-text').innerText = `${appState.batteryLevel}%`;
  }
  if (document.getElementById('scent-device-status')) {
    document.getElementById('scent-device-status').innerText = 'Connected';
  }
  
  const battIcon = document.getElementById('device-battery-icon');
  
  if (appState.batteryLevel > 75) {
    battIcon.className = "fa-solid fa-battery-full";
  } else if (appState.batteryLevel > 30) {
    battIcon.className = "fa-solid fa-battery-three-quarters";
  } else {
    battIcon.className = "fa-solid fa-battery-quarter";
  }

  // Update active scent names
  if (document.getElementById('device-scent-text')) {
    document.getElementById('device-scent-text').innerText = appState.activeCartridge;
  }
  if (document.getElementById('scent-device-scent-text')) {
    document.getElementById('scent-device-scent-text').innerText = appState.activeCartridge;
  }
  if (document.getElementById('scent-wave-name')) {
    document.getElementById('scent-wave-name').innerText = appState.activeCartridge;
  }
  if (document.getElementById('scent-cartridge-level-name')) {
    document.getElementById('scent-cartridge-level-name').innerText = scentCartridgeLevels[appState.activeCartridge] || 'Catridges 1';
  }
  
  // Set Scent visualizer core border colors based on active cartridge
  const glowCore = document.getElementById('scent-glow-core');
  const glowIconContainer = document.getElementById('scent-glow-icon-container');
  const curScentColor = scentColors[appState.activeCartridge] || scentColors.Lavender;
  
  if (glowCore) {
    glowCore.style.background = `linear-gradient(135deg, ${curScentColor.secondary} 0%, ${curScentColor.primary} 100%)`;
    glowCore.style.boxShadow = `0 10px 25px rgba(${hexToRgb(curScentColor.primary)}, 0.25)`;
  }
  if (glowIconContainer) {
    glowIconContainer.style.background = `linear-gradient(135deg, rgba(${hexToRgb(curScentColor.primary)}, 0.80) 0%, ${curScentColor.primary} 100%)`;
    glowIconContainer.style.boxShadow = `0px 4px 16px rgba(${hexToRgb(curScentColor.primary)}, 0.38)`;
  }

  // Update intensity slider value
  const slider = document.getElementById('scent-intensity-slider');
  if (slider) {
    slider.value = appState.intensity;
    document.getElementById('intensity-val').innerText = `${appState.intensity}%`;
    // Update visual track bar & thumb positions
    const bar = document.getElementById('scent-intensity-bar');
    if (bar) bar.style.width = `${appState.intensity}%`;
    const thumb = document.getElementById('scent-intensity-thumb');
    if (thumb) {
      const leftPx = (appState.intensity / 100) * (283 - 16);
      thumb.style.left = `${leftPx}px`;
    }
  }

  // Select active cartridge cards
  const cards = document.querySelectorAll('.cartridge-card');
  cards.forEach(card => {
    if (card.getAttribute('data-scent') === appState.activeCartridge) {
      card.classList.add('active');
    } else {
      card.classList.remove('active');
    }
  });
}

async function triggerSprayAPI() {
  if (MOCK_MODE) {
    appState.batteryLevel = Math.max(0, appState.batteryLevel - 1);
    updateDeviceStatusUI();
    return;
  }
  try {
    const res = await fetch(`${API_HOST}/api/device/spray`, { method: 'POST' });
    const data = await res.json();

    if (res.ok) {
      appState.batteryLevel = data.device.battery;
      updateDeviceStatusUI();
    }
  } catch (err) {
    console.error(err);
  }
}

async function updateDeviceScent(scentName) {
  if (MOCK_MODE) {
    appState.activeCartridge = scentName;
    updateDeviceStatusUI();
    showToast(`Cartridge aktif diganti ke: ${scentName}`, 'fa-filter');
    return;
  }
  const payload = { scent: scentName };

  try {
    const res = await fetch(`${API_HOST}/api/device/cartridge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (res.ok) {
      appState.activeCartridge = data.device.active_scent;
      updateDeviceStatusUI();
      showToast(`Cartridge aktif diganti ke: ${scentName}`, 'fa-filter');
    }
  } catch (err) {
    console.error(err);
  }
}

async function updateDeviceIntensity(val) {
  if (MOCK_MODE) {
    appState.intensity = val;
    return;
  }
  const payload = { intensity: val };

  try {
    const res = await fetch(`${API_HOST}/api/device/intensity`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (res.ok) {
      appState.intensity = data.device.intensity;
    }
  } catch (err) {
    console.error(err);
  }
}

function setupCartridgeCards() {
  const cards = document.querySelectorAll('.cartridge-card');
  cards.forEach(card => {
    card.addEventListener('click', () => {
      const scent = card.getAttribute('data-scent');
      updateDeviceScent(scent);
    });
  });

  // Scent Select Link trigger on Home dashboard
  document.querySelector('.scent-selector-trigger').addEventListener('click', () => {
    document.querySelector('.tab-bar .tab-item[data-target="page-scent"]').click();
  });
}


/* ==========================================================================
   LOYALTY REDEEM SYSTEM
   ========================================================================== */

async function fetchLoyaltyProfile() {
  if (MOCK_MODE) {
    document.getElementById('loyalty-points').innerText = Number(appState.loyaltyPoints).toLocaleString();
    return;
  }
  try {
    const res = await fetch(`${API_HOST}/api/loyalty/profile`);
    const data = await res.json();

    if (res.ok) {
      appState.loyaltyPoints = data.points;
      document.getElementById('loyalty-points').innerText = Number(data.points).toLocaleString();
    }
  } catch (err) {
    console.error(err);
  }
}

async function handleRedeemPoints() {
  if (!appState.token) {
    showToast('Silakan masuk ke akun terlebih dahulu!', 'fa-lock');
    return;
  }

  // Deduct 1000 points in this click prototype
  const pointsToDeduct = 1000;
  const payload = { reward_id: 'voucher-refill-1000', points: pointsToDeduct };

  if (MOCK_MODE) {
    if (appState.loyaltyPoints < pointsToDeduct) {
      showToast(`Poin tidak cukup untuk penukaran!`, 'fa-triangle-exclamation');
      return;
    }
    appState.loyaltyPoints -= pointsToDeduct;
    document.getElementById('loyalty-points').innerText = Number(appState.loyaltyPoints).toLocaleString();
    
    // Generate a simple random voucher coupon code for user feedback
    const voucherCode = "AE" + Math.floor(Math.random() * 90000 + 10000) + "CALM";
    showToast(`Sukses ditukar! Gunakan kode voucher: ${voucherCode}`, 'fa-circle-check');
    return;
  }

  try {
    const res = await fetch(`${API_HOST}/api/loyalty/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    
    const data = await res.json();

    if (res.ok) {
      appState.loyaltyPoints = data.loyalty.points;
      document.getElementById('loyalty-points').innerText = Number(data.loyalty.points).toLocaleString();
      
      // Generate a simple random voucher coupon code for user feedback
      const voucherCode = "AE" + Math.floor(Math.random() * 90000 + 10000) + "CALM";
      showToast(`Sukses ditukar! Gunakan kode voucher: ${voucherCode}`, 'fa-circle-check');
    } else {
      showToast(`Gagal menukar poin: ${data.error}`, 'fa-triangle-exclamation');
    }
  } catch (err) {
    console.error(err);
  }
}


/* ==========================================================================
   DISCOVERY ARTICLES & DETAIL SCENE
   ========================================================================== */

async function fetchArticles() {
  if (MOCK_MODE) {
    const mockArticles = [
      {
        id: 1,
        title: "Aromatherapy & Stress relief",
        category: "SCIENCE",
        read_time: "5 min read",
        author: "Dr. Sarah Jenkins",
        date: "May 15, 2026",
        cover_image: "assets/stress relieve.webp",
        content: "Aromatherapy has been proven to significantly reduce cortisol levels in clinical trials. Utilizing scent profiles like Lavender and Chamomile acts directly on the olfactory system, triggering neural receptors that reduce brain wave frequency and lower the heart rate. \n\nWith AETHER, we optimize this biological response by delivering the therapeutic scent precisely when your biometrics show early signs of stress."
      },
      {
        id: 2,
        title: "Mindfulness in the Forest",
        category: "MINDFULNESS",
        read_time: "4 min read",
        author: "Yuki Tanaka",
        date: "June 20, 2026",
        cover_image: "assets/hutan.jpg",
        content: "Shinrin-yoku, or forest bathing, is the practice of spending time in nature to restore sensory clarity and reduce anxiety. The organic compounds released by trees, known as phytoncides, have immediate calming effects when inhaled.\n\nOur 'Earth' and 'Energy' cartridges are infused with natural woodsy terpenes designed to simulate the phytoncide benefits of forest bathing, bringing the sanctuary of nature straight to your daily lifestyle."
      },
      {
        id: 3,
        title: "Understanding HRV (Heart Rate Variability)",
        category: "BIOMETRIC",
        read_time: "8 min read",
        author: "Marcus Vance",
        date: "July 02, 2026",
        cover_image: "assets/HRV.webp",
        content: "Heart Rate Variability (HRV) is the variation in the time interval between consecutive heartbeats. A higher HRV is associated with physical fitness, low stress levels, and better cardiovascular health.\n\nBy monitoring HRV in real-time, AETHER's emotion AI can predict stressful situations before you even feel them consciously, and preemptively emit calming scents to soothe your nervous system."
      }
    ];
    renderArticles(mockArticles);
    return;
  }
  try {
    const res = await fetch(`${API_HOST}/api/articles`);
    const data = await res.json();

    if (res.ok) {
      renderArticles(data);
    }
  } catch (err) {
    console.error(err);
  }
}

function renderArticles(articles) {
  const container = document.getElementById('articles-list-container');
  if (!container) return;
  container.innerHTML = '';

  articles.forEach(art => {
    const card = document.createElement('div');
    card.style.cssText = "width: 192px; flex-shrink: 0; align-self: stretch; background: white; box-shadow: 0px 2px 12px rgba(0, 0, 0, 0.06); overflow: hidden; border-radius: 16px; flex-direction: column; justify-content: flex-start; align-items: flex-start; display: inline-flex; cursor: pointer; transition: transform 0.2s ease;";
    
    // Set fallback local cover images for the 3 main articles
    let coverSrc = art.cover_image;
    if (!coverSrc || coverSrc.startsWith('http')) {
      if (art.title.includes('Aromatherapy') || art.title.includes('Scent')) coverSrc = 'assets/stress relieve.webp';
      else if (art.title.includes('Forest')) coverSrc = 'assets/hutan.jpg';
      else if (art.title.includes('HRV')) coverSrc = 'assets/HRV.webp';
      else coverSrc = 'assets/stress relieve.webp';
    }


    card.innerHTML = `
      <div style="align-self: stretch; position: relative; flex-direction: column; justify-content: flex-start; align-items: flex-start; display: flex">
        <img style="width: 192px; height: 112px; position: relative; object-fit: cover;" src="${coverSrc}" alt="${art.title}" />
        <div style="width: 192px; height: 112px; left: 0px; top: 0px; position: absolute; background: linear-gradient(0deg, rgba(0, 0, 0, 0.30) 0%, rgba(0, 0, 0, 0) 100%)"></div>
      </div>
      <div style="align-self: stretch; padding: 12px; flex-direction: column; justify-content: flex-start; align-items: flex-start; display: flex">
        <div style="align-self: stretch; justify-content: flex-start; align-items: center; gap: 6px; display: inline-flex">
          <div style="padding: 2px 8px; background: rgba(63, 99, 247, 0.08); border-radius: 33554400px; display: flex; align-items: center; justify-content: center;">
            <div style="color: #3F63F7; font-size: 9px; font-family: DM Sans; font-weight: 500; line-height: 13.50px; word-wrap: break-word">${art.category}</div>
          </div>
          <div style="color: #90A1B9; font-size: 9px; font-family: DM Sans; font-weight: 400; line-height: 13.50px; word-wrap: break-word">${art.read_time}</div>
        </div>
        <div style="align-self: stretch; height: 32px; padding-top: 4px; flex-direction: column; justify-content: flex-start; align-items: flex-start; display: flex; overflow: hidden;">
          <div style="color: #1D293D; font-size: 12px; font-family: DM Sans; font-weight: 600; line-height: 14px; word-wrap: break-word">${art.title}</div>
        </div>
      </div>
    `;

    card.addEventListener('mouseenter', () => card.style.transform = 'scale(1.02)');
    card.addEventListener('mouseleave', () => card.style.transform = 'scale(1.0)');
    card.addEventListener('click', () => showArticleDetail(art));
    container.appendChild(card);
  });
}

function showArticleDetail(art) {
  const detailPage = document.getElementById('page-article-detail');
  const container = document.getElementById('article-detail-content');

  // Load article detail html template
  container.innerHTML = `
    <div class="article-header" style="background-image: linear-gradient(rgba(0,0,0,0.1), rgba(0,0,0,0.6)), url('${art.cover_image}')">
      <div class="btn-back-circle" id="btn-article-back"><i class="fa-solid fa-arrow-left"></i></div>
    </div>
    
    <div class="article-body">
      <div class="art-meta-row">
        <span class="art-tag-btn">${art.category}</span>
        <span class="art-readtime"><i class="fa-regular fa-clock"></i> ${art.read_time}</span>
      </div>

      <h2>${art.title}</h2>

      <div class="art-author-card">
        <div class="author-initials">${art.author.charAt(0)}${art.author.split(' ')[1] ? art.author.split(' ')[1].charAt(0) : ''}</div>
        <div class="author-info">
          <h5>${art.author}</h5>
          <p>Published • ${art.date}</p>
        </div>
      </div>

      <div class="art-paragraphs">
        ${art.content.split('\n\n').map(p => `<p>${p}</p>`).join('')}
      </div>

      <div class="art-checklist-card">
        <h4>TIPS MEMBACA & MINDFULNESS</h4>
        <div class="check-item"><i class="fa-solid fa-circle-check"></i> Gunakan headphone jika tersedia</div>
        <div class="check-item"><i class="fa-solid fa-circle-check"></i> Aktifkan wewangian AETHER ${appState.activeCartridge}</div>
        <div class="check-item"><i class="fa-solid fa-circle-check"></i> Cari ruang yang tenang dan rileks</div>
      </div>
    </div>
  `;

  // Bind Back Button inside article
  document.getElementById('btn-article-back').addEventListener('click', () => {
    detailPage.classList.remove('active');
    document.getElementById('page-analytics').classList.add('active');
    document.getElementById('header-back-btn').style.display = 'none';
    document.getElementById('header-title-text').innerText = 'DISCOVERY';
  });

  // Switch page states
  const pages = document.querySelectorAll('.main-layout .page');
  pages.forEach(p => p.classList.remove('active'));
  detailPage.classList.add('active');

  // Show header back button
  document.getElementById('header-back-btn').style.display = 'block';
  document.getElementById('header-title-text').innerText = 'READING';
  
  document.getElementById('header-back-btn').onclick = () => {
    document.getElementById('btn-article-back').click();
  };
}


/* ==========================================================================
   CHART.JS DRAW ENGINE
   ========================================================================== */

function initCharts() {
  // 1. Home Dashboard Stress Line Chart
  const ctxStress = document.getElementById('realtimeStressChart').getContext('2d');
  
  // Create beautiful gradient matching Figma #3F63F7 style
  const primaryGrad = ctxStress.createLinearGradient(0, 0, 0, 160);
  primaryGrad.addColorStop(0, 'rgba(63, 99, 247, 0.25)');
  primaryGrad.addColorStop(1, 'rgba(63, 99, 247, 0.0)');

  // Static line data representation for the dashboard matching the dots in Figma chart
  const historyData = [72, 68, 76, 71, 66, 70];

  stressChartInstance = new Chart(ctxStress, {
    type: 'line',
    data: {
      labels: ['10:00', '11:00', '12:00', '13:00', '14:00', '15:00'],
      datasets: [{
        label: 'Stress Index',
        data: historyData,
        borderColor: '#3F63F7',
        borderWidth: 2.5,
        tension: 0.4,
        fill: true,
        backgroundColor: primaryGrad,
        pointRadius: 4,
        pointBackgroundColor: '#3F63F7',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1.5,
        pointHoverRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { 
          grid: { display: false },
          ticks: { color: '#6B7280', font: { size: 9, family: 'Inter' } }
        },
        y: {
          min: 0,
          max: 80,
          ticks: { 
            stepSize: 20,
            color: '#6B7280', 
            font: { size: 9, family: 'Inter' } 
          },
          grid: { 
            color: 'rgba(0, 0, 0, 0.04)',
            borderDash: [3, 3]
          }
        }
      }
    }
  });

  // 2. Weekly Stress reduction bar chart
  const canvasWeekly = document.getElementById('weeklyStressReductionChart');
  if (canvasWeekly) {
    const ctxWeekly = canvasWeekly.getContext('2d');
    weeklyChartInstance = new Chart(ctxWeekly, {
      type: 'bar',
      data: {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        datasets: [{
          label: 'Reduction %',
          data: [20, 25, 30, 22, 28, 36, 32],
          backgroundColor: '#1d4ed8',
          borderRadius: 4,
          barThickness: 12
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { font: { size: 8 } } },
          y: { min: 0, max: 50, ticks: { font: { size: 8 } }, grid: { color: '#f1f5f9' } }
        }
      }
    });
  }
}


/* ==========================================================================
   SCENT EMITTER: HTML5 CANVAS PARTICLE SYSTEM
   ========================================================================== */

function initScentCanvas() {
  canvas = document.getElementById('scentDispersionCanvas');
  ctx = canvas.getContext('2d');
  
  resizeScentCanvas();
  window.addEventListener('resize', resizeScentCanvas);
}

function resizeScentCanvas() {
  if (canvas) {
    canvas.width = 350;
    canvas.height = 200;
  }
}

class Particle {
  constructor(x, y, colorPalette) {
    this.x = x;
    this.y = y;
    
    // Radial explosion speed vectors
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 1.6 + 0.4;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    
    this.radius = Math.random() * 4 + 2;
    this.color = colorPalette[Math.floor(Math.random() * colorPalette.length)];
    this.alpha = 1;
    this.decay = Math.random() * 0.015 + 0.005;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.alpha -= this.decay;
  }

  draw() {
    ctx.save();
    ctx.globalAlpha = this.alpha;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.shadowBlur = 8;
    ctx.shadowColor = this.color;
    ctx.fill();
    ctx.restore();
  }
}

function animateParticles() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  // Loop backward to safely splice faded particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.update();
    p.draw();
    
    if (p.alpha <= 0) {
      particles.splice(i, 1);
    }
  }

  if (particles.length > 0) {
    animationId = requestAnimationFrame(animateParticles);
  } else {
    cancelAnimationFrame(animationId);
    animationId = null;
  }
}

function triggerSprayEffect() {
  // Generate dispersion particles from center of Canvas
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;
  const curScentColor = scentColors[appState.activeCartridge] || scentColors.Lavender;
  
  // Inject 60 active particles
  for (let i = 0; i < 60; i++) {
    particles.push(new Particle(centerX, centerY, curScentColor.particles));
  }

  showToast(`Menyemprotkan aroma terapeutik: ${appState.activeCartridge}...`, 'fa-wind');
  
  triggerSprayAPI();

  if (!animationId) {
    animateParticles();
  }
}


/* ==========================================================================
   HELPERS
   ========================================================================== */

function hexToRgb(hex) {
  let c;
  if (/^#([A-Fa-f0-9]{3}){1,2}$/.test(hex)) {
    c = hex.substring(1).split('');
    if (c.length == 3) {
      c = [c[0], c[0], c[1], c[1], c[2], c[2]];
    }
    c = '0x' + c.join('');
    return [(c >> 16) & 255, (c >> 8) & 255, c & 255].join(',');
  }
  return '255, 255, 255';
}
