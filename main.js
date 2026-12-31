// main.js - Three.js racing game: 1 or 2 players, several tracks and cars, laps, HUD, minimap, pause
(function() {
  console.log('main.js loaded (enhanced)');
  window._CAR_DEMO = window._CAR_DEMO || {};

  let scene, camera, camera2, renderer, container, clock, ground, hemi, amb, sun, sky;
  const WORLD_SIZE = 700;
  const SHADOWS = !(window.matchMedia && matchMedia('(pointer: coarse)').matches); // real shadows cost too much on phones

  // ---------------------------------------------------------------------------
  // Data: themes, tracks, cars
  // ---------------------------------------------------------------------------
  const THEMES = {
    // tuft: colour of the grass clumps by the track (none on snow), sea: water round the track, lamps: street lights and headlights
    // top: sky colour overhead (sky is the colour at the horizon), ridge: [height, colour] of the far hills painted on the sky, cap: colour of the tree tops
    meadow: { ground: 0x6aa84f, sky: 0x9ecff3, top: 0x2f7fd6, ridge: [26, 0x3f7a55], fogDensity: 0.0025, hemi: 0.6, amb: 0.08, sun: 1.2, sunColor: 0xffffff, props: 'pine', leaf: 0x2f6b34, tuft: 0x4f8f36 },
    desert: { ground: 0xd9b26f, sky: 0xf0c98e, top: 0x5fa0d8, ridge: [16, 0xb9814a], fogDensity: 0.0022, hemi: 0.7, amb: 0.1, sun: 1.3, sunColor: 0xfff0d0, props: 'rock', leaf: 0xa8744a, tuft: 0xb39554 },
    snow:   { ground: 0xe9eff3, sky: 0xbdd2e2, top: 0x5f8fc0, ridge: [48, 0x7f93a8], fogDensity: 0.0035, hemi: 0.75, amb: 0.12, sun: 1.0, sunColor: 0xf2f6ff, props: 'pine', leaf: 0x3f6b50, cap: 0xf4f8fb },
    night:  { ground: 0x2f4636, sky: 0x141c36, top: 0x04060f, ridge: [40, 0x05070d], fogDensity: 0.003, hemi: 1.0, amb: 0.4, sun: 0.7, sunColor: 0x9db4ff, props: 'city', leaf: 0x000000, tuft: 0x2d4a30, lamps: true },
    coast:  { ground: 0xe3cf9f, sky: 0x7fcff0, top: 0x1f78d0, ridge: [12, 0x3f8fa8], fogDensity: 0.0018, hemi: 0.8, amb: 0.12, sun: 1.35, sunColor: 0xfff3d6, props: 'palm', leaf: 0x2f9a4a, tuft: 0x9aa860, sea: 0x1f7fae },
    canyon: { ground: 0xa8512f, sky: 0xe9a87a, top: 0x6f8fc8, ridge: [34, 0x8a3f25], fogDensity: 0.0024, hemi: 0.65, amb: 0.14, sun: 1.25, sunColor: 0xffd9b0, props: 'mesa', leaf: 0xc2693f, tuft: 0x8f6a35 }
  };

  // Each track is a closed Catmull-Rom curve through [x, z] points (metres), driven in this order.
  const TRACKS = {
    circuit: {
      name: 'Grand Circuit', theme: 'meadow', halfWidth: 8,
      desc: 'Fast and flowing, a good first track',
      points: [[0, -163], [195, -143], [260, -52], [208, 52], [78, 65], [26, 143], [-91, 169], [-221, 117], [-260, -13], [-195, -143]]
    },
    speedway: {
      name: 'Desert Speedway', theme: 'desert', halfWidth: 12,
      desc: 'Wide, flat-out oval with a dip on the back straight',
      points: [[0, 170], [-165, 147], [-285, 85], [-330, 0], [-285, -85], [-165, -150], [-60, -135], [60, -135], [165, -150], [285, -85], [330, 0], [285, 85], [165, 147]]
    },
    alpine: {
      name: 'Alpine Twist', theme: 'snow', halfWidth: 8,
      desc: 'Narrow and technical, lots of braking',
      points: [[0, -200], [150, -200], [240, -150], [220, -70], [130, -30], [200, 30], [250, 110], [190, 190], [90, 170], [40, 100], [-30, 170], [-120, 200], [-220, 150], [-200, 70], [-120, 30], [-210, -30], [-250, -110], [-170, -190]]
    },
    city: {
      name: 'Night City Loop', theme: 'night', halfWidth: 9,
      desc: 'Tight corners between the tower blocks, after dark',
      points: [[-200, -150], [0, -160], [200, -150], [260, -90], [260, 20], [200, 60], [120, 60], [90, 110], [100, 190], [40, 230], [-60, 230], [-100, 170], [-90, 100], [-160, 70], [-250, 60], [-290, -10], [-270, -100]]
    },
    coast: {
      name: 'Coastal Run', theme: 'coast', halfWidth: 10,
      desc: 'Long sweeping bends along the beach, with a twisty middle',
      points: [[-260, -150], [-90, -160], [100, -150], [260, -110], [330, -20], [310, 80], [220, 130], [120, 90], [100, 10], [20, -30], [-70, 0], [-110, 80], [-200, 140], [-300, 100], [-330, 0], [-310, -90]]
    },
    canyon: {
      name: 'Red Canyon', theme: 'canyon', halfWidth: 9,
      desc: 'Switchbacks between the rock pillars, hard on the brakes',
      points: [[0, -220], [120, -210], [200, -150], [180, -70], [90, -40], [60, 30], [130, 90], [220, 110], [250, 190], [170, 250], [60, 230], [0, 160], [-60, 230], [-170, 250], [-250, 190], [-220, 100], [-130, 70], [-100, 0], [-180, -40], [-240, -110], [-190, -190], [-100, -230]]
    }
  };

  // length: metres, flip: turn the model 180 degrees if it faces backwards, steerWheels: false keeps the front wheels straight
  const CARS = {
    GTR_R35: { name: 'Nissan GTR R35', file: 'models/GTR_R35.glb', length: 4.7, plate: 'GTR-035', rearPlate: "CHEENU'S CAR" },
    CarConcept: { name: 'Concept Car', file: 'models/CarConcept.glb', length: 4.4, plate: 'CON-001', steerWheels: false },
    RacerRed: { name: 'Racer (red)', file: 'models/RacerRed.glb', length: 4.2, plate: 'RED-001' },
    RacerPurple: { name: 'Racer (purple)', file: 'models/RacerPurple.glb', length: 4.2, plate: 'PUR-001' },
    RacerYellow: { name: 'Racer (yellow)', file: 'models/RacerYellow.glb', length: 4.2, plate: 'YEL-001' },
    RacerGreen: { name: 'Racer (green)', file: 'models/RacerGreen.glb', length: 4.2, plate: 'GRN-001' },
    FutureRacer: { name: 'Future Racer', file: 'models/carkit/race-future.glb', length: 4.4, plate: 'FUT-001' },
    SportsSedan: { name: 'Sports Sedan', file: 'models/carkit/sedan-sports.glb', length: 4.6, plate: 'SED-001' },
    SportsHatch: { name: 'Sports Hatchback', file: 'models/carkit/hatchback-sports.glb', length: 4.0, plate: 'HAT-001' },
    LuxurySUV: { name: 'Luxury SUV', file: 'models/carkit/suv-luxury.glb', length: 4.8, plate: 'SUV-001' },
    PoliceCar: { name: 'Police Car', file: 'models/carkit/police.glb', length: 4.6, plate: 'POL-001' },
    MiniCar: { name: 'Mini Car', file: 'models/BabylonCar.glb', length: 3.8, plate: 'MIN-001' },
    GroundVehicle: { name: 'Ground Vehicle', file: 'models/GroundVehicle.glb', length: 5.0, plate: 'GRV-001' },
    Buggy: { name: 'Dune Buggy', file: 'models/Buggy.glb', length: 3.8, plate: 'BUG-508' },
    CesiumMilkTruck: { name: 'Milk Truck', file: 'models/CesiumMilkTruck.glb', length: 5.2, plate: 'CMT-314' },
    McLarenF1LM: { name: 'McLaren F1 LM', file: 'models/McLarenF1LM.glb', length: 4.4, plate: 'F1-LM' },
    Porsche911: { name: 'Porsche 911 Turbo (1975)', file: 'models/Porsche911Turbo.glb', length: 4.3, plate: 'P-930' },
    Mercedes300SL: { name: 'Mercedes 300 SL Gullwing', file: 'models/Mercedes300SL.glb', length: 4.5, plate: '300-SL' },
    McLarenMCL35M: { name: 'McLaren F1 car (2021)', file: 'models/McLarenMCL35M.glb', length: 5.4, plate: 'MCL-35' },
    primitive: { name: 'Classic Lambo (built-in)', file: null, length: 4.2, plate: 'LMB-001' }
  };
  const DEFAULT_CAR = 'GTR_R35';

  // Driving stats per car. top: km/h, accel and brake: m/s^2, lock: steering lock at top speed in radians (bigger turns tighter),
  // response: how quickly the wheels follow the keys, grass: share of top speed kept off the tarmac. The faster, more
  // expensive cars are better at everything; trucks and the buggy are slow but the buggy copes with grass.
  const CAR_STATS = {
    McLarenMCL35M:   { top: 310, accel: 36, brake: 62, lock: 0.115, response: 9.0, grass: 0.35 },
    McLarenF1LM:     { top: 290, accel: 31, brake: 54, lock: 0.105, response: 8.5, grass: 0.38 },
    GTR_R35:         { top: 270, accel: 28, brake: 50, lock: 0.100, response: 8.0, grass: 0.40 },
    FutureRacer:     { top: 265, accel: 28, brake: 48, lock: 0.100, response: 8.0, grass: 0.40 },
    CarConcept:      { top: 260, accel: 27, brake: 48, lock: 0.100, response: 8.0, grass: 0.40 },
    primitive:       { top: 250, accel: 24, brake: 44, lock: 0.095, response: 7.5, grass: 0.40 },
    Porsche911:      { top: 240, accel: 22, brake: 42, lock: 0.090, response: 7.0, grass: 0.40 },
    Mercedes300SL:   { top: 225, accel: 19, brake: 38, lock: 0.085, response: 6.5, grass: 0.40 },
    SportsSedan:     { top: 215, accel: 19, brake: 40, lock: 0.085, response: 6.5, grass: 0.42 },
    PoliceCar:       { top: 215, accel: 20, brake: 40, lock: 0.085, response: 6.5, grass: 0.42 },
    SportsHatch:     { top: 200, accel: 18, brake: 38, lock: 0.090, response: 7.0, grass: 0.42 },
    RacerRed:        { top: 195, accel: 18, brake: 36, lock: 0.090, response: 7.0, grass: 0.42 },
    RacerPurple:     { top: 190, accel: 17.5, brake: 36, lock: 0.090, response: 7.0, grass: 0.42 },
    RacerYellow:     { top: 185, accel: 17, brake: 36, lock: 0.090, response: 7.0, grass: 0.42 },
    RacerGreen:      { top: 180, accel: 16.5, brake: 36, lock: 0.090, response: 7.0, grass: 0.42 },
    LuxurySUV:       { top: 185, accel: 16, brake: 34, lock: 0.075, response: 5.5, grass: 0.50 },
    Buggy:           { top: 165, accel: 17, brake: 34, lock: 0.090, response: 7.5, grass: 0.75 },
    MiniCar:         { top: 150, accel: 15, brake: 32, lock: 0.100, response: 8.0, grass: 0.50 },
    GroundVehicle:   { top: 130, accel: 12, brake: 30, lock: 0.060, response: 4.5, grass: 0.55 },
    CesiumMilkTruck: { top: 120, accel: 10, brake: 28, lock: 0.055, response: 4.5, grass: 0.50 }
  };
  const statsFor = id => CAR_STATS[id] || CAR_STATS[DEFAULT_CAR];
  function applyCarStats(state, id) {
    const c = statsFor(id);
    state.baseMaxSpeed = state.maxSpeed = c.top / 3.6;
    state.accel = c.accel; state.brake = c.brake; state.lockMin = c.lock; state.response = c.response; state.grassFactor = c.grass;
  }

  // ---------------------------------------------------------------------------
  // Career (mode 1 with sel.career set): you own the slowest car, win coins by racing and buy faster cars in the store. The computer's car
  // moves one step up the ladder with every win, but never past your best car. The other modes have every car.
  // ---------------------------------------------------------------------------
  const LADDER = Object.keys(CARS).sort((a, b) => statsFor(a).top - statsFor(b).top || statsFor(a).accel - statsFor(b).accel); // slowest first
  const priceOf = id => { const i = LADDER.indexOf(id); return Math.round(400 * i * (1 + i / 19) / 50) * 50; };
  const CAREER_KEY = 'racing-career';
  const readLocal = key => { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }; // no storage or damaged data: start afresh
  const career = cleanCareer(readLocal(CAREER_KEY));
  function cleanCareer(d) { // anything read from storage or the cloud goes through here
    const count = v => Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
    const owned = LADDER.filter((id, i) => i === 0 || (d && Array.isArray(d.owned) && d.owned.includes(id)));
    return { coins: count(d && d.coins), wins: count(d && d.wins), owned, car: d && owned.includes(d.car) ? d.car : owned[0] };
  }
  // signed in, the career is kept per account (a local copy plus the cloud); signed out, it is the guest save on this device
  const careerKey = () => CAREER_KEY + (account.user ? ':' + account.user.uid : '');
  function saveCareer() {
    try { localStorage.setItem(careerKey(), JSON.stringify(career)); } catch (e) { /* private window: progress lasts until the page closes */ }
    if (account.user) queueCloudSave();
  }
  // switch to another save (signing in or out); the cars change at once unless a race is on
  function useCareer(d) {
    Object.assign(career, cleanCareer(d));
    if (inCareer()) useCareerCars();
    refreshMenuLabels(); if (storeOpen()) renderStore();
    if (race.phase === 'menu') applySelection();
  }

  // ---------------------------------------------------------------------------
  // Accounts (Firebase). Signing in (Google, or email and password) keeps the career in the cloud document players/<uid>,
  // so it follows the player to any device. Fill in FIREBASE_CONFIG from the Firebase console (Project settings > General >
  // Your apps > Web app); these values are public by design, the Firestore rules in firestore.rules protect the saves.
  // While apiKey is empty there is no sign-in and the career only saves on this device.
  // ---------------------------------------------------------------------------
  const FIREBASE_CONFIG = { apiKey: '', authDomain: '', projectId: '', appId: '' };
  const FIREBASE_URL = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const account = { fb: null, user: null, loaded: false, timer: null, status: '' };
  const firebaseOn = () => !!FIREBASE_CONFIG.apiKey;

  function firebase() { // loads the Firebase library the first time it is needed
    if (!account.fb) {
      account.fb = Promise.all(['app', 'auth', 'firestore'].map(m => import(FIREBASE_URL + 'firebase-' + m + '.js'))).then(([app, auth, fs]) => {
        const a = app.initializeApp(FIREBASE_CONFIG);
        return { auth, fs, A: auth.getAuth(a), db: fs.getFirestore(a) };
      });
      account.fb.catch(() => { account.fb = null; });
    }
    return account.fb;
  }

  async function initAccounts() {
    if (!firebaseOn()) return;
    renderAccount();
    try {
      const f = await firebase();
      f.auth.onAuthStateChanged(f.A, onUser); // also fires at start-up for a player who signed in before
      f.auth.getRedirectResult(f.A).catch(showSignInError);
    } catch (e) { console.warn('Sign-in could not load:', e); account.status = 'Sign-in is unavailable right now'; renderAccount(); }
  }

  async function onUser(u) {
    account.user = u; account.loaded = false; clearTimeout(account.timer);
    toggleSignIn(false);
    if (!u) { account.status = ''; renderAccount(); useCareer(readLocal(CAREER_KEY)); return; }
    account.status = 'Loading your save...'; renderAccount();
    let data = null, ok = false;
    try {
      const f = await firebase(), snap = await f.fs.getDoc(f.fs.doc(f.db, 'players', u.uid));
      data = snap.exists() ? snap.data() : career; ok = true; // a new account keeps the progress made before signing in
    } catch (e) { console.warn('Could not load the online save:', e); data = readLocal(careerKey()) || career; }
    if (account.user !== u) return; // signed out (or in as someone else) meanwhile
    account.loaded = ok; // until the cloud save has been read, never write over it
    account.status = ok ? 'Saved online' : 'Offline: progress saves on this device';
    useCareer(data); saveCareer(); renderAccount();
  }

  function queueCloudSave() {
    if (!account.loaded) return;
    clearTimeout(account.timer);
    const u = account.user, data = { coins: career.coins, wins: career.wins, owned: career.owned.slice(), car: career.car };
    account.timer = setTimeout(async () => {
      try {
        const f = await firebase();
        await f.fs.setDoc(f.fs.doc(f.db, 'players', u.uid), Object.assign(data, { updated: f.fs.serverTimestamp() }));
        if (account.user === u) account.status = 'Saved online';
      } catch (e) { console.warn('Could not save online:', e); if (account.user === u) account.status = 'Not saved online (offline?)'; }
      renderAccount();
    }, 800);
  }

  function renderAccount() {
    const row = byId('accountRow'); if (!row) return;
    row.style.display = firebaseOn() ? '' : 'none';
    const u = account.user;
    byId('accountName').textContent = u ? (u.displayName || u.email || 'Signed in') : 'Sign in to save online';
    byId('accountStatus').textContent = account.status;
    byId('accountBtn').textContent = u ? 'Sign out' : 'Sign in';
  }

  function toggleSignIn(open) {
    const el = byId('signin'); if (!el) return;
    el.style.display = open ? 'flex' : 'none';
    if (open) { byId('signinError').textContent = ''; byId('signinPass').value = ''; }
  }
  const signInOpen = () => { const el = byId('signin'); return !!el && el.style.display === 'flex'; };

  function showSignInError(e) {
    const msg = {
      'auth/invalid-credential': 'Wrong email or password.', 'auth/wrong-password': 'Wrong email or password.', 'auth/user-not-found': 'No account with that email. Press Create account.',
      'auth/email-already-in-use': 'That email already has an account. Press Sign in.', 'auth/weak-password': 'The password needs at least 6 characters.',
      'auth/invalid-email': 'That email address does not look right.', 'auth/missing-password': 'Type a password.', 'auth/too-many-requests': 'Too many tries. Wait a minute and try again.',
      'auth/network-request-failed': 'No connection. Check the internet and try again.', 'auth/unauthorized-domain': 'This website is not on the authorized domains list in Firebase.',
      'auth/operation-not-allowed': 'This sign-in method is not turned on in Firebase.'
    }[e && e.code];
    if (e && /popup-closed|cancelled-popup/.test(e.code)) return; // the player closed the Google window
    console.warn('Sign-in failed:', e);
    byId('signinError').textContent = msg || 'Sign-in failed. Please try again.';
  }

  async function signInWith(how) {
    const email = byId('signinEmail').value.trim(), pass = byId('signinPass').value;
    byId('signinError').textContent = '';
    try {
      const f = await firebase(), a = f.auth;
      if (how === 'google') {
        const provider = new a.GoogleAuthProvider();
        try { await a.signInWithPopup(f.A, provider); } catch (e) { if (e.code === 'auth/popup-blocked') await a.signInWithRedirect(f.A, provider); else throw e; }
      } else if (how === 'reset') {
        if (!email) { byId('signinError').textContent = 'Type your email first.'; return; }
        await a.sendPasswordResetEmail(f.A, email);
        byId('signinError').textContent = 'Check your email for a link to set a new password.';
      } else await (how === 'create' ? a.createUserWithEmailAndPassword : a.signInWithEmailAndPassword)(f.A, email, pass);
    } catch (e) { showSignInError(e); }
  }

  async function signOutNow() {
    try { const f = await firebase(); await f.auth.signOut(f.A); } catch (e) { console.warn('Sign-out failed:', e); }
  }
  const rivalCar = () => LADDER[Math.min(career.wins, Math.max(...career.owned.map(id => LADDER.indexOf(id))))];
  function useCareerCars() { sel.car1 = career.car; sel.car2 = rivalCar(); }
  const inCareer = () => sel.mode === 1 && sel.career;
  let freeCars = [DEFAULT_CAR, DEFAULT_CAR]; // the cars picked outside the career, put back when you leave it
  function setCareer(on) {
    if (on === sel.career) return;
    if (on) { freeCars = [sel.car1, sel.car2]; useCareerCars(); } else [sel.car1, sel.car2] = freeCars;
    sel.career = on;
  }
  const coinText = n => n.toLocaleString('en-US') + ' coins';

  // prize for a finished race: longer races and faster rivals pay more, losing still pays a third.
  function payCareer(won) {
    const before = rivalCar();
    const prize = Math.round(100 * laps * trackLength / 1000 * (1 + 0.25 * LADDER.indexOf(before)) * (won ? 1 : 1 / 3) / 10) * 10;
    career.coins += prize; if (won) career.wins++;
    sel.car2 = rivalCar(); // loaded when the next race starts
    saveCareer(); refreshMenuLabels();
    return '<br><b class="prize">+' + coinText(prize) + '</b> &nbsp; (you have ' + coinText(career.coins) + ')' +
      (sel.car2 !== before ? '<br>The computer moves up to the ' + CARS[sel.car2].name : '');
  }

  // ---------------------------------------------------------------------------
  // Game state
  // ---------------------------------------------------------------------------
  const carState = {
    speed: 0,
    baseMaxSpeed: 69.4, // m/s on tarmac (250 km/h)
    maxSpeed: 69.4,
    accel: 24,
    brake: 48,
    friction: 5,
    steering: 0,
    onTrack: false
  };
  const GRASS_SPEED_FACTOR = 0.4; // top speed on grass relative to tarmac
  const WHEELBASE = 2.6;
  // ?wheels=static (no spin, no steering), nospin or nosteer in the page address helps pin down a wheel problem
  const WHEEL_MODE = new URLSearchParams(location.search).get('wheels') || 'full';
  const MAX_WHEEL_STEP = 0.2; // rad per frame (about 11 degrees): below half the gap between rim spokes, so the wheel never seems to turn backwards
  const LOCK_MAX = 0.55, LOCK_MIN = 0.08; // steering lock at standstill / at top speed (radians)
  const STEER_FEEL = 0.75; // people steer with this share of the lock and wheel speed (gentler on keys); the computer driver uses the full amount

  const controls = { forward: false, backward: false, left: false, right: false, handbrake: false };
  const controls2 = { forward: false, backward: false, left: false, right: false, handbrake: false };
  const IDLE = { forward: false, backward: false, left: false, right: false, handbrake: false };
  const player2State = { ...carState };
  const players = [
    { controls, state: carState, camera: null, car: null, info: null, race: null, color: '#ffd24a' },
    { controls: controls2, state: player2State, camera: null, car: null, info: null, race: null, color: '#2aa9ff' }
  ];

  // phase: 'menu' -> 'countdown' -> 'racing' -> 'finished'
  const race = { phase: 'menu', countdown: 3, time: 0, paused: false };
  // 1 = you against a computer driver (full screen), 2 = two humans on a split screen
  let mode = 1;
  let laps = 3;
  const sel = { mode: 1, career: true, track: 'circuit', car1: career.car, car2: rivalCar(), laps: 3 };
  const nameOf = i => mode === 1 ? (i === 0 ? 'You' : 'Computer') : 'Player ' + (i + 1);
  const singleView = () => mode !== 2 || race.phase === 'menu';
  const activePlayers = () => mode === 3 ? [players[0]] : players; // online: one local car, the others are remote
  function syncModeClasses() { document.body.classList.toggle('one-player', mode !== 2); document.body.classList.toggle('online', mode === 3); }

  // current track
  let currentTrack = null, trackGroup = null, trackHalfWidth = 8, trackLength = 0, trackDs = 3;
  let trackPts = [], trackTan = [], trackVmax = [], trackKappa = [];
  const nSamples = () => trackPts.length;
  // solid scenery for the current track: circles { x, z, r } (trees, rocks, pillars) and boxes { x, z, hx, hz } (buildings)
  let obstacles = [];
  const CAR_R = 1.0; // collision radius of each of the two circles that stand in for a car

  function setPhase(p) {
    race.phase = p;
    document.body.classList.toggle('in-menu', p === 'menu');
    if (container) onWindowResize();
  }

  // ---------------------------------------------------------------------------
  // Scene
  // ---------------------------------------------------------------------------
  function createRenderer() {
    renderer = new THREE.WebGLRenderer({ antialias: SHADOWS, /* smooth edges on computers; too slow on phones */ powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, SHADOWS ? 2 : 1.5));
    if ('outputColorSpace' in renderer && THREE.SRGBColorSpace !== undefined) renderer.outputColorSpace = THREE.SRGBColorSpace;
    if ('toneMapping' in renderer && THREE.ACESFilmicToneMapping !== undefined) renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = SHADOWS; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const width = Math.max(1, container.clientWidth || window.innerWidth || 1);
    const height = Math.max(1, container.clientHeight || window.innerHeight || 1);
    renderer.setSize(width, height);
    if (SHADOWS) renderer.domElement.style.filter = 'saturate(1.15) contrast(1.06)';
    container.appendChild(renderer.domElement);
  }

  function createScene() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9ecff3);
    scene.fog = new THREE.FogExp2(0x9ecff3, 0.0025);
  }

  function createCamera() {
    const width = Math.max(1, container.clientWidth || window.innerWidth || 1);
    const height = Math.max(1, container.clientHeight || window.innerHeight || 1);
    camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1200);
    camera2 = new THREE.PerspectiveCamera(60, width / 2 / height, 0.1, 1200);
    players[0].camera = camera;
    players[1].camera = camera2;
  }

  function createLights() {
    hemi = new THREE.HemisphereLight(0x87ceeb, 0x444444, 0.6); scene.add(hemi);
    amb = new THREE.AmbientLight(0xffffff, 0.08); scene.add(amb);
    sun = new THREE.DirectionalLight(0xffffff, 1.2);
    sun.position.copy(SUN_OFFSET);
    sun.castShadow = SHADOWS; // the shadow area is a 90 m square that follows the car being drawn (see aimView)
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
    Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 400 });
    scene.add(sun); scene.add(sun.target);
  }

  // tileable speckled texture (white with darker grains and soft patches), tinted by the material colour
  function noiseTexture(seed, grain, metres) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    const c = cv.getContext('2d'), r = rng(seed);
    c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 60; i++) { // soft patches, drawn 9 times so they wrap at the edges
      const x = r() * 256, y = r() * 256, rad = 14 + r() * 34, a = r() * 0.1;
      for (let ox = -256; ox <= 256; ox += 256) for (let oy = -256; oy <= 256; oy += 256) {
        const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
        g.addColorStop(0, 'rgba(0,0,0,' + a + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
      }
    }
    for (let i = 0; i < 9000; i++) { c.fillStyle = 'rgba(0,0,0,' + (r() * grain) + ')'; c.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.setScalar(1 / metres);
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createGround() {
    const size = WORLD_SIZE * 4, map = noiseTexture(3, 0.22, 1);
    map.repeat.setScalar(size / 24);
    const geo = new THREE.PlaneGeometry(size, size, 160, 160), at = geo.attributes.position, shade = [];
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i), y = at.getY(i);
      const k = 0.9 + 0.11 * Math.sin(x * 0.045 + Math.sin(y * 0.031) * 2) * Math.sin(y * 0.038 + Math.sin(x * 0.023) * 2) + 0.06 * Math.sin((x + y) * 0.011);
      shade.push(k, k, k * 0.96);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
    ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x6aa84f, map, vertexColors: true, roughness: 0.9, metalness: 0.01 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    scene.add(ground);
  }

  // sky dome with a painted texture: colour gradient, sun or moon, clouds or stars, far hills or a skyline
  const SKY_W = 2048, SKY_H = 512, SKY_ARC = 0.55; // the dome reaches a little below the horizon (0.55 of a half turn)
  function createSky() {
    const cv = document.createElement('canvas'); cv.width = SKY_W; cv.height = SKY_H;
    const tex = new THREE.CanvasTexture(cv);
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 16, 0, Math.PI * 2, 0, Math.PI * SKY_ARC),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }));
    sky.renderOrder = -1; sky.frustumCulled = false;
    scene.add(sky);
  }

  function paintSky(t) {
    const cv = sky.material.map.image, c = cv.getContext('2d'), W = SKY_W, H = SKY_H, hz = H * 0.5 / SKY_ARC, r = rng(t.ground);
    const css = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b === undefined ? a : b), k || 0).getHexString();
    const night = t.props === 'city';
    const g = c.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, css(t.top)); g.addColorStop(0.55, css(t.top, t.sky, 0.55)); g.addColorStop(1, css(t.sky));
    c.fillStyle = g; c.fillRect(0, 0, W, hz);
    // sun or moon, in the direction the light comes from
    const sx = W * (Math.atan2(SUN_OFFSET.z, -SUN_OFFSET.x) / (Math.PI * 2)), sy = H * Math.acos(SUN_OFFSET.y / Math.hypot(SUN_OFFSET.x, SUN_OFFSET.y, SUN_OFFSET.z)) / (Math.PI * SKY_ARC);
    const glow = c.createRadialGradient(sx, sy, 0, sx, sy, night ? 60 : 150);
    glow.addColorStop(0, '#ffffff'); glow.addColorStop(night ? 0.2 : 0.09, '#ffffff'); glow.addColorStop(night ? 0.24 : 0.13, css(t.sunColor) + '66'); glow.addColorStop(1, css(t.sunColor) + '00');
    c.fillStyle = glow; c.fillRect(sx - 150, sy - 150, 300, 300);
    if (night) {
      for (let i = 0; i < 900; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.2 + r() * 0.8) + ')'; c.fillRect(r() * W, r() * hz * 0.95, 1 + r(), 1 + r()); }
    } else {
      c.filter = 'blur(5px)';
      for (let i = 0; i < 26; i++) { // clouds: flatter and smaller towards the horizon
        const y = hz * (0.3 + r() * 0.62), k = 1.5 - y / hz, x = r() * W;
        for (let j = 0; j < 9; j++) {
          const px = x + (r() - 0.5) * 150 * k, py = y + (r() - 0.5) * 14 * k, rx = (26 + r() * 44) * k, ry = (8 + r() * 11) * k;
          for (const ox of [-W, 0, W]) for (const [dy, f, fill] of [[ry * 0.45, 1, 'rgba(150,170,200,0.35)'], [0, 0.85, 'rgba(255,255,255,0.6)']]) { c.fillStyle = fill; c.beginPath(); c.ellipse(px + ox, py + dy, rx * f, ry * f, 0, 0, Math.PI * 2); c.fill(); }
        }
      }
      c.filter = 'none';
    }
    // far scenery in two layers, hazier the further away; whole-number wave counts make the ends meet
    for (let layer = 0; layer < 2; layer++) {
      const amp = t.ridge[0] * (layer ? 0.6 : 1), ph = [r() * 7, r() * 7, r() * 7, r() * 7];
      c.fillStyle = css(t.sky, t.ridge[1], layer ? 0.75 : 0.4);
      c.beginPath(); c.moveTo(0, H);
      let h = 0;
      for (let x = 0; x <= W; x += 2) {
        const a = x / W * Math.PI * 2;
        if (night) { if (x % 24 === 0) h = amp * (0.25 + r() * 0.75); } // skyline blocks
        else {
          h = amp * (0.45 + 0.3 * Math.sin(3 * a + ph[0]) + 0.2 * Math.sin(7 * a + ph[1]) + 0.12 * Math.sin(17 * a + ph[2]) + 0.06 * Math.sin(41 * a + ph[3]));
          if (t.props === 'mesa') h = Math.round(h / 9) * 9; // flat-topped
        }
        c.lineTo(x, hz - Math.max(0, h)); if (night) c.lineTo(x + 2, hz - Math.max(0, h));
      }
      c.lineTo(W, H); c.fill();
      if (night) for (let i = 0; i < 500; i++) { c.fillStyle = 'rgba(255,217,138,' + (0.3 + r() * 0.5) + ')'; c.fillRect(r() * W, hz - r() * amp * 0.3, 1.5, 1.5); }
    }
    sky.material.map.needsUpdate = true;
  }

  // before drawing a view: centre the sky and the sun's shadow area on that view's car
  const SUN_OFFSET = { x: 45, y: 120, z: 75 };
  function aimView(player) {
    sky.position.set(player.camera.position.x, 0, player.camera.position.z);
    const c = player.car ? player.car.obj.position : sky.position;
    sun.target.position.set(c.x, 0, c.z); sun.position.copy(sun.target.position).add(SUN_OFFSET);
    sun.target.updateMatrixWorld();
    if (puffs) puffs.material.uniforms.scale.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y / 2;
  }

  // car paint reflects the current track's sky: the painted sky and the ground colour are baked into a blurred environment map
  let envRT = null;
  const carMaterials = o => o.isMesh ? (Array.isArray(o.material) ? o.material : [o.material]).filter(m => m && m.userData.carPaint) : [];
  function updateEnvironment(t) {
    const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene();
    s.background = new THREE.Color(t.ground).multiplyScalar(0.6);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 12, 0, Math.PI * 2, 0, Math.PI * SKY_ARC), new THREE.MeshBasicMaterial({ map: sky.material.map, side: THREE.BackSide }));
    s.add(dome);
    const rt = pm.fromScene(s, 0.03);
    pm.dispose(); dome.geometry.dispose(); dome.material.dispose();
    if (envRT) envRT.dispose();
    envRT = rt;
    scene.traverse(o => carMaterials(o).forEach(m => { m.envMap = rt.texture; m.needsUpdate = true; }));
  }
  function shineCar(root) {
    root.traverse(o => {
      if (!o.isMesh) return;
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
        if (!m || !m.isMeshStandardMaterial || m.userData.carPaint) return;
        m.userData.carPaint = true; m.envMap = envRT && envRT.texture; m.envMapIntensity = 0.7 - 0.4 * (m.metalness || 0); m.needsUpdate = true; // fully metallic paint would otherwise mirror the sky
      });
    });
  }

  // dust off the track and tyre smoke under the handbrake: one pool of soft points shared by every car
  const PUFF_N = 240;
  let puffs = null, puffNext = 0;
  function createPuffs() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PUFF_N * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(PUFF_N * 3), 3));
    geo.setAttribute('life', new THREE.BufferAttribute(new Float32Array(PUFF_N).fill(1), 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: new THREE.CanvasTexture(cv) }, scale: { value: 400 } },
      vertexShader: 'attribute float life; attribute vec3 color; varying float vLife; varying vec3 vColor; uniform float scale;' +
        'void main() { vLife = life; vColor = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;' +
        ' gl_PointSize = life >= 1.0 ? 0.0 : (1.2 + 4.0 * life) * scale / -mv.z; }',
      fragmentShader: 'uniform sampler2D map; varying float vLife; varying vec3 vColor;' +
        'void main() { float a = texture2D(map, gl_PointCoord).a * 0.8 * (1.0 - vLife); if (a < 0.01) discard; gl_FragColor = vec4(vColor, a); }',
      transparent: true, depthWrite: false
    });
    puffs = new THREE.Points(geo, mat); puffs.frustumCulled = false; scene.add(puffs);
    puffs.userData.vel = new Float32Array(PUFF_N * 3);
  }
  let puffTint = null;
  function emitPuffs(player, dt) {
    const st = player.state, obj = player.car.obj, sp = Math.abs(st.speed), ctl = player.controls;
    const dust = !st.onTrack && sp > 4, smoke = ctl.handbrake && sp > 8 && st.onTrack;
    if (!dust && !smoke) { player.puffAcc = 0; return; }
    player.puffAcc = (player.puffAcc || 0) + dt * Math.min(40, 10 + sp);
    puffTint = puffTint || new THREE.Color();
    if (dust) puffTint.setHex(THEMES[TRACKS[currentTrack].theme].ground).multiplyScalar(0.85); else puffTint.setRGB(0.82, 0.82, 0.84);
    const pos = puffs.geometry.attributes.position, col = puffs.geometry.attributes.color, life = puffs.geometry.attributes.life, vel = puffs.userData.vel;
    const yaw = obj.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (; player.puffAcc >= 1; player.puffAcc--) {
      const i = puffNext, side = i % 2 ? 0.85 : -0.85; puffNext = (puffNext + 1) % PUFF_N;
      pos.setXYZ(i, obj.position.x - fx * 1.7 + fz * side, 0.35, obj.position.z - fz * 1.7 - fx * side);
      col.setXYZ(i, puffTint.r, puffTint.g, puffTint.b); life.setX(i, 0);
      vel[i * 3] = -fx * sp * 0.15 + (Math.random() - 0.5) * 2; vel[i * 3 + 1] = 0.8 + Math.random(); vel[i * 3 + 2] = -fz * sp * 0.15 + (Math.random() - 0.5) * 2;
    }
  }
  function updatePuffs(dt, clear) {
    if (!puffs) return;
    const pos = puffs.geometry.attributes.position, life = puffs.geometry.attributes.life, vel = puffs.userData.vel, k = Math.exp(-2 * dt);
    for (let i = 0; i < PUFF_N; i++) {
      if (clear) { life.setX(i, 1); continue; }
      const l = life.getX(i); if (l >= 1) continue;
      life.setX(i, Math.min(1, l + dt / 1.4));
      pos.setXYZ(i, pos.getX(i) + vel[i * 3] * dt, pos.getY(i) + vel[i * 3 + 1] * dt, pos.getZ(i) + vel[i * 3 + 2] * dt);
      vel[i * 3] *= k; vel[i * 3 + 2] *= k;
    }
    pos.needsUpdate = true; life.needsUpdate = true; puffs.geometry.attributes.color.needsUpdate = true;
  }

  function applyTheme(t) {
    paintSky(t); updateEnvironment(t);
    ground.material.color.setHex(t.ground);
    scene.background.setHex(t.sky); scene.fog.color.setHex(t.sky); scene.fog.density = t.fogDensity;
    hemi.intensity = t.hemi * 1.2; hemi.groundColor.setHex(t.ground).multiplyScalar(0.55); amb.intensity = t.amb; sun.intensity = t.sun * 1.35; sun.color.setHex(t.sunColor);
  }

  // ---------------------------------------------------------------------------
  // Track
  // ---------------------------------------------------------------------------
  function rng(seed) { // small deterministic random generator so a track always looks the same
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // speed at which the steering lock still lets the car follow a bend of the given radius
  function vFromRadius(r, st = carState) {
    const lock = Math.atan(WHEELBASE / r);
    const pace = (LOCK_MAX - lock) / (LOCK_MAX - (st.lockMin ?? LOCK_MIN));
    if (pace >= 1) return st.baseMaxSpeed * 2; // a bend this gentle never limits the car
    return Math.max(14, Math.max(0, pace) * st.baseMaxSpeed * 0.72);
  }

  // sample a track definition into evenly spaced points, tangents and per-point corner speeds
  function samplePath(def) {
    const curve = new THREE.CatmullRomCurve3(def.points.map(p => new THREE.Vector3(p[0], 0, p[1])), true, 'centripetal');
    const length = curve.getLength();
    const n = Math.max(300, Math.min(800, Math.round(length / 3)));
    const pts = curve.getSpacedPoints(n).slice(0, n);
    const tan = pts.map((p, i) => pts[(i + 1) % n].clone().sub(pts[(i + n - 1) % n]).normalize());
    const ds = length / n;
    // sharpest curvature over a few window sizes, so an S-bend inside one long window does not cancel out
    const kappa = tan.map((t, i) => {
      let k = 1e-4;
      for (let w = 1; w <= 3; w++) {
        const a = tan[(i + n - w) % n], b = tan[(i + w) % n];
        k = Math.max(k, Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.z * b.z))) / (2 * w * ds));
      }
      return k;
    });
    const vmax = kappa.map(k => vFromRadius(1 / k));
    return { pts, tan, length, ds, vmax, kappa };
  }

  // nearest centreline sample to a position: { index, dist, onTrack }
  function trackInfo(pos) {
    let best = 0, bestD = Infinity;
    for (let i = 0; i < trackPts.length; i++) {
      const dx = pos.x - trackPts[i].x, dz = pos.z - trackPts[i].z;
      const d = dx * dx + dz * dz;
      if (d < bestD) { bestD = d; best = i; }
    }
    const dist = Math.sqrt(bestD);
    return { index: best, dist, onTrack: dist <= trackHalfWidth };
  }

  // flat strip following the track between lateral offsets a and b; keep(i) selects segments
  function ribbon(a, b, y, color, keep, map) {
    const n = trackPts.length, pos = [], nor = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const p = trackPts[i % n], t = trackTan[i % n];
      pos.push(p.x + t.z * a, y, p.z - t.x * a, p.x + t.z * b, y, p.z - t.x * b);
      nor.push(0, 1, 0, 0, 1, 0); uv.push(a, i * trackDs, b, i * trackDs);
      if (i < n && (!keep || keep(i))) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, map: map || null, roughness: 0.85, side: THREE.DoubleSide }));
    mesh.receiveShadow = true;
    trackGroup.add(mesh);
  }

  function windowTexture() {
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
    const c = cv.getContext('2d'); c.fillStyle = '#15171f'; c.fillRect(0, 0, 64, 128);
    const r = rng(7);
    for (let y = 6; y < 124; y += 10) for (let x = 6; x < 58; x += 10) { c.fillStyle = r() < 0.55 ? '#ffd98a' : '#242836'; c.fillRect(x, y, 6, 6); }
    const tex = new THREE.CanvasTexture(cv);
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // trees, rocks, pillars or tower blocks beside the track (instanced, so they cost few draw calls)
  // near/spread: distance from the track edge, clear: minimum distance from any part of the track
  const PROP_LAYOUT = {
    pine: { near: 8, spread: 18, clear: 6 }, rock: { near: 8, spread: 18, clear: 6 }, palm: { near: 9, spread: 16, clear: 7 },
    mesa: { near: 16, spread: 45, clear: 12 }, city: { near: 16, spread: 22, clear: 14 }
  };
  const PROP_SIZE = { pine: 1, rock: 2.4, palm: 1, mesa: 8, city: 14 };
  function addProps(def, theme, seed) {
    const rand = rng(seed), n = trackPts.length, hw = def.halfWidth, lay = PROP_LAYOUT[theme.props];
    const spots = [];
    for (let i = 0; i < n; i += 4) for (const side of [-1, 1]) {
      const off = side * (hw + lay.near + rand() * lay.spread);
      const p = trackPts[i], t = trackTan[i];
      const pos = new THREE.Vector3(p.x + t.z * off, 0, p.z - t.x * off);
      if (trackInfo(pos).dist < hw + lay.clear) continue;
      const sp = { pos, s: 0.8 + rand() * 0.8, r: rand() * Math.PI * 2, k: rand() }, size = PROP_SIZE[theme.props] * sp.s;
      if (!obstacles.some(o => Math.hypot(o.x - pos.x, o.z - pos.z) < (o.r || 6) + size + 1)) spots.push(sp); // keep clear of the grandstand and tyre walls
    }
    spots.forEach(sp => { // what a car can hit
      const x = sp.pos.x, z = sp.pos.z;
      if (theme.props === 'pine' || theme.props === 'palm') obstacles.push({ x, z, r: 0.9 * sp.s });
      else if (theme.props === 'rock') obstacles.push({ x, z, r: 2.4 * sp.s });
      else if (theme.props === 'mesa') obstacles.push({ x, z, r: (4 + sp.s * 4) * 0.95 });
      else { const h = (12 + sp.s * 8) / 2; obstacles.push({ x, z, hx: h, hz: h }); }
    });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const tint = new THREE.Color();
    const inst = (geo, mat, fn) => {
      const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
      spots.forEach((s, i) => { fn(s, v, q, sc); m.compose(v, q, sc); mesh.setMatrixAt(i, m); mesh.setColorAt(i, tint.setScalar(0.75 + (s.k * 7 % 1) * 0.5)); }); // each one a little lighter or darker
      mesh.instanceMatrix.needsUpdate = true; mesh.castShadow = mesh.receiveShadow = true; trackGroup.add(mesh);
    };
    const std = (color, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.9 }, extra));
    if (theme.props === 'pine') {
      inst(new THREE.CylinderGeometry(0.35, 0.45, 2.4, 6), std(0x6b4a2b), (s, v, q, sc) => { v.set(s.pos.x, 1.2 * s.s, s.pos.z); q.identity(); sc.setScalar(s.s); });
      const cap = theme.cap === undefined ? theme.leaf : theme.cap; // three tiers of branches, the upper ones in the cap colour (snow)
      [[2.7, 3.6, 3.6, theme.leaf], [2.1, 3.2, 5.5, cap], [1.4, 2.8, 7.2, cap]].forEach(([rad, h, y, col]) =>
        inst(new THREE.ConeGeometry(rad, h, 8), std(col, { flatShading: true }), (s, v, q, sc) => { v.set(s.pos.x, y * s.s, s.pos.z); q.setFromAxisAngle(up, s.r); sc.setScalar(s.s); }));
    } else if (theme.props === 'palm') {
      inst(new THREE.CylinderGeometry(0.3, 0.5, 6, 6), std(0x8a6a43), (s, v, q, sc) => { v.set(s.pos.x, 3 * s.s, s.pos.z); q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), (s.k - 0.5) * 0.25); sc.setScalar(s.s); });
      // crown: an open cone whose rim is pulled in at every other point, which leaves eight drooping fronds
      const crown = new THREE.ConeGeometry(4.2, 2.2, 16, 1, true), cp = crown.attributes.position;
      for (let i = 0; i < cp.count; i++) if (cp.getY(i) < 0 && Math.round(Math.atan2(cp.getX(i), cp.getZ(i)) / (Math.PI / 8) + 16) % 2) cp.setXYZ(i, cp.getX(i) * 0.12, 0.7, cp.getZ(i) * 0.12);
      crown.computeVertexNormals();
      inst(crown, std(theme.leaf, { side: THREE.DoubleSide, flatShading: true }), (s, v, q, sc) => { v.set(s.pos.x, 6.3 * s.s, s.pos.z); q.setFromAxisAngle(up, s.r); sc.setScalar(s.s); });
      inst(new THREE.SphereGeometry(0.55, 6, 5), std(0x5a4326), (s, v, q, sc) => { v.set(s.pos.x, 6.6 * s.s, s.pos.z); q.identity(); sc.setScalar(s.s); });
    } else if (theme.props === 'rock') {
      inst(new THREE.DodecahedronGeometry(2.2, 0), std(theme.leaf, { roughness: 1, flatShading: true }), (s, v, q, sc) => { v.set(s.pos.x, 0.9 * s.s, s.pos.z); q.setFromAxisAngle(up, s.r); sc.set(s.s * 1.4, s.s * (0.6 + s.k * 0.7), s.s); });
    } else if (theme.props === 'mesa') {
      const cv = document.createElement('canvas'); cv.width = 4; cv.height = 128; // rock layers: bands of lighter and darker stone
      const c = cv.getContext('2d'), r = rng(seed + 1);
      for (let y = 0; y < 128;) { const h = 3 + Math.floor(r() * 9), g = Math.round(150 + r() * 105); c.fillStyle = 'rgb(' + g + ',' + g + ',' + g + ')'; c.fillRect(0, y, 4, h); y += h; }
      const bands = new THREE.CanvasTexture(cv);
      if ('colorSpace' in bands && THREE.SRGBColorSpace) bands.colorSpace = THREE.SRGBColorSpace;
      inst(new THREE.CylinderGeometry(0.8, 1, 1, 7), std(theme.leaf, { roughness: 1, flatShading: true, map: bands }), (s, v, q, sc) => { const h = 12 + s.k * 34, w = 4 + s.s * 4; v.set(s.pos.x, h / 2, s.pos.z); q.setFromAxisAngle(up, s.r); sc.set(w, h, w); });
    } else {
      const mat = new THREE.MeshStandardMaterial({ map: windowTexture(), color: 0xbfc4d6, roughness: 0.8 });
      mat.emissive = new THREE.Color(0x555a6e); mat.emissiveMap = mat.map;
      inst(new THREE.BoxGeometry(1, 1, 1), mat, (s, v, q, sc) => { const h = 22 + s.k * 50; v.set(s.pos.x, h / 2, s.pos.z); q.identity(); sc.set(12 + s.s * 8, h, 12 + s.s * 8); });
    }
  }

  const glowTexture = (inner, outer) => { // soft white spot, transparent at the edge
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,' + inner + ')'); g.addColorStop(1, 'rgba(255,255,255,' + outer + ')');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  };

  // clumps of grass (or dry scrub) scattered beside the track: two crossed cut-out cards per clump, all in one draw call
  function addTufts(def, theme, seed) {
    if (theme.tuft === undefined) return;
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const c = cv.getContext('2d'), r = rng(seed);
    c.fillStyle = '#000'; c.fillRect(0, 0, 64, 64); // used as a cut-out mask (white = blade), so the blade colour never mixes with black at a distance
    for (let i = 0; i < 14; i++) {
      const x = 8 + r() * 48, lean = (r() - 0.5) * 22, h = 30 + r() * 32;
      c.fillStyle = '#fff';
      c.beginPath(); c.moveTo(x - 3, 64); c.lineTo(x + lean, 64 - h); c.lineTo(x + 3, 64); c.fill();
    }
    const tex = new THREE.CanvasTexture(cv);
    const pos = [], uv = [], idx = [];
    // two upright cards at right angles, each drawn facing both ways (a double-sided card would be lit from below on its back)
    [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([ax, az], k) => {
      pos.push(-0.7 * ax, 0, -0.7 * az, 0.7 * ax, 0, 0.7 * az, 0.7 * ax, 0.9, 0.7 * az, -0.7 * ax, 0.9, -0.7 * az);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(48).fill(0).map((v, i) => i % 3 === 1 ? 1 : 0), 3)); // lit like the ground
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const mat = new THREE.MeshStandardMaterial({ color: theme.tuft, alphaMap: tex, alphaTest: 0.5, roughness: 1 });
    const n = trackPts.length, hw = def.halfWidth, spots = [];
    for (let k = 0, tries = SHADOWS ? 2600 : 1200; k < tries; k++) { // fewer on phones
      const i = Math.floor(r() * n), side = r() < 0.5 ? -1 : 1, off = side * (hw + 1.8 + Math.pow(r(), 1.6) * 45);
      const p = trackPts[i], t = trackTan[i], x = p.x + t.z * off, z = p.z - t.x * off;
      if (trackInfo({ x, z }).dist < hw + 1.6) continue;
      spots.push([x, z, 0.6 + r() * 0.9, r() * Math.PI, 0.8 + r() * 0.4]);
    }
    const mesh = new THREE.InstancedMesh(geo, mat, spots.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
    spots.forEach(([x, z, s, a, b], i) => {
      m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, a), new THREE.Vector3(s, s * (0.7 + b * 0.5), s));
      mesh.setMatrixAt(i, m); mesh.setColorAt(i, tint.setScalar(b));
    });
    mesh.receiveShadow = true; trackGroup.add(mesh);
  }

  // Coastal Run: the sea, beyond the beach all round the track, with a line of surf; it mirrors the sky
  let seaMap = null;
  function addSea(theme) {
    let ex = 0, ez = 0; trackPts.forEach(p => { ex = Math.max(ex, Math.abs(p.x)); ez = Math.max(ez, Math.abs(p.z)); });
    seaMap = noiseTexture(5, 0.35, 1); seaMap.repeat.set(60, 60);
    const ring = (a, b, mat, y) => {
      const mesh = new THREE.Mesh(new THREE.RingGeometry(a, b, 128, 1), mat);
      mesh.rotation.x = -Math.PI / 2; mesh.scale.set(ex + 90, ez + 90, 1); mesh.position.y = y; mesh.receiveShadow = true; trackGroup.add(mesh); return mesh;
    };
    ring(1, 9, new THREE.MeshStandardMaterial({ color: theme.sea, map: seaMap, roughness: 0.15, metalness: 0.2, envMap: envRT && envRT.texture, envMapIntensity: 1.2 }), 0.12);
    ring(0.985, 1.012, new THREE.MeshBasicMaterial({ color: 0xf4f8f6, transparent: true, opacity: 0.75, depthWrite: false }), 0.13).userData.surf = true;
  }

  // Night City: street lights along the track, each throwing a pool of warm light on the road
  function addLamps(def) {
    const n = trackPts.length, hw = def.halfWidth, every = Math.max(1, Math.round(38 / trackDs)), spots = [];
    for (let i = 0, k = 0; i < n - every / 2; i += every, k++) {
      const side = k % 2 ? 1 : -1, off = side * (hw + 2.4), p = trackPts[i], t = trackTan[i];
      const x = p.x + t.z * off, z = p.z - t.x * off;
      if (trackInfo({ x, z }).dist < hw + 1.8) continue; // inside of a tight bend
      spots.push({ x, z, dx: -t.z * side, dz: t.x * side }); // dx, dz: towards the track
      obstacles.push({ x, z, r: 0.35 });
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
    const inst = (geo, mat, fn, shadow) => {
      const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
      spots.forEach((s, i) => { fn(s); m.compose(v, q, one); mesh.setMatrixAt(i, m); });
      mesh.castShadow = !!shadow; trackGroup.add(mesh);
    };
    const face = s => q.setFromAxisAngle(up, Math.atan2(s.dx, s.dz));
    inst(new THREE.CylinderGeometry(0.1, 0.16, 7, 6), new THREE.MeshStandardMaterial({ color: 0x3a3f4a, roughness: 0.6 }), s => { v.set(s.x, 3.5, s.z); q.identity(); }, true);
    inst(new THREE.BoxGeometry(0.12, 0.12, 2), new THREE.MeshStandardMaterial({ color: 0x3a3f4a, roughness: 0.6 }), s => { v.set(s.x + s.dx, 6.95, s.z + s.dz); face(s); }, true);
    inst(new THREE.BoxGeometry(0.45, 0.14, 0.8), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), s => { v.set(s.x + s.dx * 1.9, 6.85, s.z + s.dz * 1.9); face(s); });
    const pool = new THREE.MeshBasicMaterial({ color: 0xffc46a, map: glowTexture(0.75, 0), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const plane = new THREE.PlaneGeometry(14, 14); plane.rotateX(-Math.PI / 2);
    inst(plane, pool, s => { v.set(s.x + s.dx * 3.5, 0.045, s.z + s.dz * 3.5); q.identity(); });
  }

  // grandstand with a crowd, a roof and flags beside the start straight, on whichever side has room; it is solid
  let flags = [];
  function addStand(def) {
    const hw = def.halfWidth, len = 32, depth = 8, back = hw + 6, at = Math.round(20 / trackDs), p = trackPts[at], t = trackTan[at];
    const side = [1, -1].find(sd => [-len / 2, 0, len / 2].every(a => [back, back + depth].every(b =>
      trackInfo({ x: p.x + t.x * a + t.z * sd * b, z: p.z + t.z * a - t.x * sd * b }).dist > hw + 4)));
    if (!side) return;
    const mid = back + depth / 2, g = new THREE.Group();
    g.position.set(p.x + t.z * side * mid, 0, p.z - t.x * side * mid);
    g.rotation.y = Math.atan2(t.x, t.z) + (side < 0 ? Math.PI : 0); // the track is always towards local -x
    for (let a = -len / 2 + 3; a <= len / 2 - 3; a += 3) obstacles.push({ x: g.position.x + t.x * a, z: g.position.z + t.z * a, r: depth / 2 });
    const concrete = new THREE.MeshStandardMaterial({ color: 0xa3a7ae, roughness: 0.85 }), steel = new THREE.MeshStandardMaterial({ color: 0x3a3f4a, roughness: 0.5, metalness: 0.4 });
    const box = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    for (let k = 0; k < 4; k++) box(2, 1 + 0.9 * k, len, -depth / 2 + 1 + 2 * k, (1 + 0.9 * k) / 2, 0, concrete); // tiers
    box(0.3, 6.6, len, depth / 2, 3.3, 0, concrete);
    const roof = box(depth + 1.5, 0.2, len + 1, -0.4, 7.4, 0, new THREE.MeshStandardMaterial({ color: 0xd22a2a, roughness: 0.6 }));
    roof.rotation.z = -0.06;
    for (let a = -len / 2; a <= len / 2; a += len / 4) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 7.4, 6), steel); post.position.set(-depth / 2 + 0.2, 3.7, a); post.castShadow = true; g.add(post); }
    // advertising board along the front
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 64;
    const c = cv.getContext('2d'), ads = [['#174a9c', '#fff', 'NICE RACING'], ['#ffd24a', '#111', 'TURBO OIL'], ['#d22a2a', '#fff', 'FAST TYRES'], ['#111', '#ffd24a', 'GO GO GO']];
    c.font = 'bold 40px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
    ads.forEach(([bg, fg, txt], i) => { c.fillStyle = bg; c.fillRect(i * 256, 0, 256, 64); c.fillStyle = fg; c.fillText(txt, i * 256 + 128, 34); });
    const tex = new THREE.CanvasTexture(cv); if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(len, 1), new THREE.MeshBasicMaterial({ map: tex }));
    board.position.set(-depth / 2 - 0.01, 0.5, 0); board.rotation.y = -Math.PI / 2; g.add(board);
    // the crowd: a body and a head per seat, in shirt colours, with some empty seats
    const r = rng(len * 31 + hw), seats = [];
    for (let k = 0; k < 4; k++) for (const row of [0.5, 1.4]) for (let a = -len / 2 + 0.5; a < len / 2; a += 0.75) if (r() < 0.82) seats.push([-depth / 2 + 2 * k + row, 1 + 0.9 * k, a + (r() - 0.5) * 0.2, r()]);
    const shirts = [0xd22a2a, 0x174a9c, 0xffd24a, 0xf2f2f2, 0x2f9a4a, 0xff7a1a, 0x222222, 0x8a3fc2], skin = [0xf1c9a5, 0xc68e62, 0x8d5a3b, 0xe0ac7e];
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    const crowd = (geo, y, colours) => {
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), seats.length);
      seats.forEach((s, i) => { mesh.setMatrixAt(i, m4.makeTranslation(s[0], s[1] + y, s[2])); mesh.setColorAt(i, col.setHex(colours[Math.floor(s[3] * 997) % colours.length])); });
      mesh.castShadow = SHADOWS; g.add(mesh);
    };
    crowd(new THREE.BoxGeometry(0.42, 0.6, 0.38), 0.3, shirts);
    crowd(new THREE.SphereGeometry(0.15, 8, 6), 0.76, skin);
    // flags on poles along the back, waving (see waveFlags)
    const flagCols = ['#d22a2a', '#174a9c', '#ffd24a', '#2f9a4a', '#ffffff'];
    for (let i = 0; i < 5; i++) {
      const a = -len / 2 + 2 + i * (len - 4) / 4;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 11, 6), steel); pole.position.set(depth / 2 + 0.3, 5.5, a); g.add(pole);
      const geo = new THREE.PlaneGeometry(2.4, 1.4, 10, 1); geo.translate(1.2, 0, 0);
      const flag = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: flagCols[i], roughness: 0.8, side: THREE.DoubleSide }));
      flag.position.set(depth / 2 + 0.3, 10.2, a); flag.rotation.y = Math.PI / 2 + 0.6; flag.castShadow = true; g.add(flag);
      flags.push({ geo, base: Float32Array.from(geo.attributes.position.array), phase: i * 1.7 });
    }
    trackGroup.add(g);
  }
  function waveFlags(time) {
    flags.forEach(f => {
      const at = f.geo.attributes.position, b = f.base;
      for (let i = 0; i < at.count; i++) { const x = b[i * 3]; at.array[i * 3 + 2] = Math.sin(time * 5 + f.phase - x * 2.2) * 0.14 * x; }
      at.needsUpdate = true; f.geo.computeVertexNormals();
    });
  }

  // tyre walls on the outside of the tighter bends, where a car that runs wide ends up; every stack is solid
  function addBarriers(def) {
    const n = trackPts.length, hw = def.halfWidth, off = hw + 5, gap = Math.round(45 / trackDs), bend = [];
    for (let i = 0; i < n; i++) bend.push(trackKappa[i] > 1 / 55);
    const wide = bend.map((b, i) => [-2, -1, 0, 1, 2].some(d => bend[(i + d + n) % n])); // run each wall a little past the bend
    const outer = i => { // a point beside sample i on the outside of the bend
      const t = trackTan[i], a = trackTan[(i + n - 1) % n], b = trackTan[(i + 1) % n];
      const sd = (b.x - a.x) * t.z - (b.z - a.z) * t.x > 0 ? -1 : 1, p = trackPts[i];
      return { x: p.x + t.z * sd * off, z: p.z - t.x * sd * off, sd };
    };
    const spots = [];
    for (let i = gap; i < n - gap; i++) {
      if (!wide[i] || !wide[i + 1]) continue;
      const a = outer(i), b = outer(i + 1);
      if (a.sd !== b.sd) continue;
      const len = Math.hypot(b.x - a.x, b.z - a.z), k = Math.max(1, Math.round(len / 0.95));
      for (let j = 0; j < k; j++) {
        const x = a.x + (b.x - a.x) * j / k, z = a.z + (b.z - a.z) * j / k;
        if (trackInfo({ x, z }).dist < hw + 3) continue; // too close to another part of the track
        spots.push({ x, z }); obstacles.push({ x, z, r: 0.45 });
      }
    }
    if (!spots.length) return;
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    const cv = document.createElement('canvas'); cv.width = 8; cv.height = 64;
    const c = cv.getContext('2d'); c.fillStyle = '#1b1b1d'; c.fillRect(0, 0, 8, 64);
    c.fillStyle = '#3a3a3e'; for (let y = 0; y < 64; y += 21) c.fillRect(0, y + 9, 8, 3); // the gaps between three stacked tyres
    const tyres = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.45, 0.45, 0.95, 12, 1, true), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(cv), roughness: 0.95 }), spots.length);
    const belt = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.47, 0.47, 0.3, 12, 1, true), new THREE.MeshStandardMaterial({ roughness: 0.7 }), spots.length);
    const tops = new THREE.InstancedMesh(new THREE.CircleGeometry(0.45, 12).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 1 }), spots.length);
    spots.forEach((s, i) => {
      tyres.setMatrixAt(i, m4.makeTranslation(s.x, 0.475, s.z));
      belt.setMatrixAt(i, m4.makeTranslation(s.x, 0.6, s.z)); belt.setColorAt(i, col.setHex(Math.floor(i / 3) % 2 ? 0xf2f2f2 : 0xd22a2a));
      tops.setMatrixAt(i, m4.makeTranslation(s.x, 0.95, s.z));
    });
    [tyres, belt, tops].forEach(mesh => { mesh.castShadow = mesh.receiveShadow = true; trackGroup.add(mesh); });
  }

  // skid marks on the tarmac under the handbrake or at full steering lock at speed: a ring of dark strips, oldest replaced first
  const SKID_N = 900;
  let skids = null, skidNext = 0;
  function createSkids() {
    const geo = new THREE.BufferGeometry(), idx = [];
    for (let i = 0; i < SKID_N; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SKID_N * 12), 3)); geo.setIndex(idx);
    skids = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x0c0c0e, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }));
    skids.frustumCulled = false; skids.renderOrder = 1; trackGroup.add(skids);
  }
  function clearSkids() { if (!skids) return; skids.geometry.attributes.position.array.fill(0); skids.geometry.attributes.position.needsUpdate = true; players.forEach(p => { p.skid = null; }); }
  function laySkids(player) {
    const st = player.state, obj = player.car.obj, sp = Math.abs(st.speed);
    const pace = Math.min(1, sp / st.baseMaxSpeed), lock = LOCK_MAX + ((st.lockMin ?? LOCK_MIN) - LOCK_MAX) * pace;
    const sliding = player.sliding = st.onTrack && ((player.controls.handbrake && sp > 6) || (pace > 0.5 && Math.abs(st.steering) > 0.85 * lock));
    if (!sliding || !skids) { player.skid = null; return; }
    const fx = Math.sin(obj.rotation.y), fz = Math.cos(obj.rotation.y);
    const wheels = [-0.8, 0.8].map(sd => [obj.position.x - fx * 1.3 + fz * sd, obj.position.z - fz * 1.3 - fx * sd]);
    const last = player.skid;
    if (last && Math.hypot(wheels[0][0] - last[0][0], wheels[0][1] - last[0][1]) < 0.7) return;
    if (last) {
      const pos = skids.geometry.attributes.position, w = 0.13;
      wheels.forEach((a, k) => {
        const b = last[k], i = skidNext; skidNext = (skidNext + 1) % SKID_N;
        const dx = a[0] - b[0], dz = a[1] - b[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w, nz = dx / l * w;
        if (l > 3) return; // a jump (respawn): no strip
        pos.setXYZ(i * 4, b[0] + nx, 0.036, b[1] + nz); pos.setXYZ(i * 4 + 1, b[0] - nx, 0.036, b[1] - nz);
        pos.setXYZ(i * 4 + 2, a[0] - nx, 0.036, a[1] - nz); pos.setXYZ(i * 4 + 3, a[0] + nx, 0.036, a[1] + nz);
      });
      pos.needsUpdate = true;
    }
    player.skid = wheels;
  }

  function buildTrack(key) {
    const def = TRACKS[key] || TRACKS.circuit;
    key = TRACKS[key] ? key : 'circuit';
    if (trackGroup) {
      scene.remove(trackGroup);
      trackGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); if (o.material.alphaMap) o.material.alphaMap.dispose(); o.material.dispose(); } });
    }
    trackGroup = new THREE.Group(); scene.add(trackGroup);
    seaMap = null; skids = null; flags = [];
    obstacles = [];
    const s = samplePath(def);
    trackPts = s.pts; trackTan = s.tan; trackVmax = s.vmax; trackKappa = s.kappa; trackLength = s.length; trackDs = s.ds; trackHalfWidth = def.halfWidth;
    currentTrack = key;
    const theme = THEMES[def.theme]; applyTheme(theme);
    const hw = def.halfWidth;

    ribbon(-hw, hw, 0.02, 0x4a4a52, null, noiseTexture(11, 0.28, 5));   // tarmac
    ribbon(hw, hw + 1.2, 0.025, 0xd22a2a, i => (i >> 1) % 2 === 0);    // kerbs, red
    ribbon(hw, hw + 1.2, 0.025, 0xf2f2f2, i => (i >> 1) % 2 === 1);    // kerbs, white
    ribbon(-hw - 1.2, -hw, 0.025, 0xd22a2a, i => (i >> 1) % 2 === 0);
    ribbon(-hw - 1.2, -hw, 0.025, 0xf2f2f2, i => (i >> 1) % 2 === 1);
    ribbon(hw - 0.5, hw - 0.2, 0.03, 0xffffff);                        // edge lines
    ribbon(-hw + 0.2, -hw + 0.5, 0.03, 0xffffff);
    ribbon(-0.15, 0.15, 0.03, 0xfff1a8, i => i % 4 < 2);               // dashed centre line

    // start/finish line and gantry at sample 0
    const p = trackPts[0], t = trackTan[0];
    const gate = new THREE.Group();
    gate.position.set(p.x, 0, p.z);
    gate.rotation.y = Math.atan2(t.x, t.z);
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 16;
    const cx = cv.getContext('2d');
    for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { cx.fillStyle = (i + j) % 2 ? '#111' : '#fff'; cx.fillRect(i * 8, j * 8, 8, 8); }
    const line = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) }));
    line.rotation.x = -Math.PI / 2; line.position.y = 0.035; gate.add(line);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x333842, roughness: 0.6 });
    [-1, 1].forEach(sd => { const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7, 0.6), postMat); post.position.set(sd * (hw + 2), 3.5, 0); post.castShadow = true; gate.add(post); });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 4.6, 1.2, 0.6), new THREE.MeshStandardMaterial({ color: 0xd22a2a, roughness: 0.5, emissive: 0x330000 }));
    beam.position.y = 7; beam.castShadow = true; gate.add(beam);
    const sv = document.createElement('canvas'); sv.width = 512; sv.height = 128;
    const sx = sv.getContext('2d');
    sx.fillStyle = '#ffd24a'; sx.fillRect(0, 0, 512, 128);
    sx.fillStyle = '#111'; sx.font = 'bold 96px Arial'; sx.textAlign = 'center'; sx.textBaseline = 'middle'; sx.fillText('START', 256, 68);
    const signMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sv) });
    [-1, 1].forEach(sd => { const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.75), signMat); sign.position.set(0, 7, sd * 0.32); sign.rotation.y = sd < 0 ? Math.PI : 0; gate.add(sign); }); // readable from both sides
    trackGroup.add(gate);
    [-1, 1].forEach(sd => { const off = sd * (hw + 2); obstacles.push({ x: p.x + t.z * off, z: p.z - t.x * off, r: 0.7 }); });

    addStand(def);
    addBarriers(def);
    addProps(def, theme, key.length * 977 + 13);
    addTufts(def, theme, key.length * 131 + 7);
    if (theme.sea) addSea(theme);
    if (theme.lamps) addLamps(def);
    createSkids();
    scene.traverse(o => { if (o.userData.headlight) o.visible = !!theme.lamps; });
    initMinimapTransform();
  }

  // put a car on the starting grid, just behind the start line
  function placeOnGrid(obj, playerIndex) {
    const i = nSamples() - 6 - 3 * (playerIndex >> 1), p = trackPts[i], t = trackTan[i]; // two cars per row, rows about 9 m apart
    const lat = playerIndex % 2 === 0 ? 3.5 : -3.5;
    obj.position.set(p.x + t.z * lat, 0, p.z - t.x * lat);
    obj.rotation.set(0, Math.atan2(t.x, t.z), 0);
  }

  // ---------------------------------------------------------------------------
  // Cars
  // ---------------------------------------------------------------------------
  function addNumberPlates(parent, front, rear, width, height, length, y) {
    function plate(label, registration) {
      const canvas = document.createElement('canvas');
      canvas.width = 512; canvas.height = 128;
      const context = canvas.getContext('2d');
      context.fillStyle = '#f7f7f2'; context.fillRect(0, 0, canvas.width, canvas.height);
      const wide = label === "CHEENU'S CAR";
      const strip = wide ? 220 : 58;
      context.fillStyle = '#174a9c'; context.fillRect(0, 0, strip, canvas.height);
      context.fillStyle = '#f7f7f2'; context.textAlign = 'center'; context.textBaseline = 'middle';
      context.font = wide ? 'bold 18px Arial' : 'bold 34px Arial'; context.fillText('GB', strip / 2, 38);
      context.font = wide ? 'bold 19px Arial' : 'bold 13px Arial'; context.fillText(label, strip / 2, 94);
      context.strokeStyle = '#111111'; context.lineWidth = 7; context.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
      context.fillStyle = '#111111';
      context.font = registration.length > 10 ? 'bold 38px Arial' : 'bold 64px Arial';
      context.fillText(registration, strip + (canvas.width - strip) / 2, canvas.height / 2 + 3);
      const texture = new THREE.CanvasTexture(canvas);
      if ('colorSpace' in texture && THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
    }
    const geo = new THREE.BoxGeometry(width, height, 0.04);
    const f = new THREE.Mesh(geo, plate(front.replace(/-/g, ''), front)); f.position.set(0, y, length / 2 + 0.03); f.userData.owned = true; parent.add(f);
    const r = new THREE.Mesh(geo.clone(), plate(rear.replace(/-/g, ''), rear)); r.position.set(0, y, -length / 2 - 0.03); r.userData.owned = true; parent.add(r);
  }

  // on phones (no real shadows) a soft dark patch under the car
  let blobTex = null;
  function addGlow(root, player) {
    const flat = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.y = 0.05; m.userData.owned = true; root.add(m); return m; };
    if (SHADOWS) return;
    if (!blobTex) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 64;
      const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 6, 32, 32, 32);
      g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
      blobTex = new THREE.CanvasTexture(cv);
    }
    const blob = flat(new THREE.PlaneGeometry(2.4, 5), new THREE.MeshBasicMaterial({ color: 0xffffff, map: blobTex, transparent: true, depthWrite: false }));
    blob.position.y = 0.04; blob.material.userData.keepMap = true;
  }

  // built-in low-poly car, used as a choice and as a fallback when a model fails to load
  function createPrimitiveCar(playerIndex, color) {
    const car = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: color || players[playerIndex].color, metalness: 0.35, roughness: 0.25 });
    const add = (geo, mat, x, y, z, rx) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rx) m.rotation.x = rx; car.add(m); return m; };
    add(new THREE.BoxGeometry(2.2, 0.28, 4.2), bodyMat, 0, 0.34, 0);
    add(new THREE.BoxGeometry(2.0, 0.12, 1.6), bodyMat, 0, 0.48, 1.0, -0.18);
    add(new THREE.BoxGeometry(1.6, 0.5, 1.2), new THREE.MeshStandardMaterial({ color: 0x223344, transparent: true, opacity: 0.9, roughness: 0.1 }), 0, 0.78, -0.6, -0.12);
    const intakeMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 });
    add(new THREE.BoxGeometry(0.4, 0.18, 0.8), intakeMat, -1.05, 0.48, -0.2); add(new THREE.BoxGeometry(0.4, 0.18, 0.8), intakeMat, 1.05, 0.48, -0.2);
    add(new THREE.BoxGeometry(1.6, 0.06, 0.18), new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.7 }), 0, 0.62, -1.9);
    const rearLightMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 0 });
    const rearL = add(new THREE.BoxGeometry(0.32, 0.08, 0.06), rearLightMat, -0.5, 0.46, -2.05), rearR = add(new THREE.BoxGeometry(0.32, 0.08, 0.06), rearLightMat, 0.5, 0.46, -2.05);
    const lightMat = new THREE.MeshStandardMaterial({ color: 0xffffcc, emissive: 0xffffcc, emissiveIntensity: 0.9 });
    add(new THREE.BoxGeometry(0.28, 0.08, 0.06), lightMat, -0.6, 0.42, 1.95); add(new THREE.BoxGeometry(0.28, 0.08, 0.06), lightMat, 0.6, 0.42, 1.95);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 0.9, roughness: 0.2 });
    const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.4, 20), rimGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.42, 16);
    const wheels = [], spokeMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5 });
    for (const [wx, wz] of [[-0.9, 1.0], [0.9, 1.0], [-0.9, -1.0], [0.9, -1.0]]) {
      const steer = new THREE.Group(); steer.position.set(wx, 0.35, wz); car.add(steer);
      const spin = new THREE.Group(); steer.add(spin);
      const tyre = new THREE.Mesh(wheelGeo, wheelMat); tyre.rotation.z = Math.PI / 2; spin.add(tyre);
      const rim = new THREE.Mesh(rimGeo, rimMat); rim.rotation.z = Math.PI / 2; spin.add(rim);
      spin.add(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.32, 0.05), spokeMat)); // a mark on the rim so the spin is visible
      wheels.push({ spin, steer: wz > 0 ? steer : null, r: 0.35 });
    }
    car.userData.rearLights = [rearL, rearR];
    car.userData.ownedAll = true; // every part of the built-in car is created fresh for it
    return { root: car, wheels };
  }

  // Turn a loaded glTF scene into a car 'length' metres long: long axis along +Z, wheels on the ground, centred.
  function normalizeModel(scn, cfg) {
    scn.updateMatrixWorld(true);
    const all = new THREE.Box3().setFromObject(scn, true), sz = all.getSize(new THREE.Vector3());
    const flat = [];
    scn.traverse(o => { // drop ground patches that some models ship with
      if (!o.isMesh) return;
      const s = new THREE.Box3().setFromObject(o, true).getSize(new THREE.Vector3());
      if (s.y < 0.02 * Math.max(s.x, s.z) && s.x * s.z > 0.8 * sz.x * sz.z) flat.push(o);
    });
    flat.forEach(o => o.removeFromParent());
    scn.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = false; o.receiveShadow = false;
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
        if (!m) return;
        m.side = THREE.DoubleSide;
        // transmission forces an extra full-scene render pass per view, which makes detailed cars lag
        if (m.transmission) { m.transmission = 0; m.transparent = true; m.opacity = Math.min(m.opacity, 0.35); }
      });
    });
    const pivot = new THREE.Group(); pivot.add(scn);
    const root = new THREE.Group(); root.add(pivot);
    root.updateMatrixWorld(true);
    let size = new THREE.Box3().setFromObject(root, true).getSize(new THREE.Vector3());
    if (size.x > size.z) pivot.rotation.y = Math.PI / 2;
    if (cfg.flip) pivot.rotation.y += Math.PI;
    root.updateMatrixWorld(true);
    size = new THREE.Box3().setFromObject(root, true).getSize(new THREE.Vector3());
    pivot.scale.setScalar(cfg.length / size.z);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root, true), c = box.getCenter(new THREE.Vector3());
    pivot.position.set(-c.x, -box.min.y + 0.02, -c.z);
    return root;
  }

  // Find the wheels of a loaded model by name and rig them: each gets a steer pivot (front wheels only, +Z is the front)
  // and a spin pivot at its centre. Models whose wheels are not named (the Dune Buggy) simply keep rigid wheels.
  function rigWheels(root, cfg) {
    root.updateMatrixWorld(true);
    const parts = [];
    root.traverse(o => {
      if (o === root || !/wheel|rim|tyre|tire/i.test(o.name) || /brake|pad|disc|caliper|steering|interior|pedal/i.test(o.name)) return;
      for (let a = o.parent; a && a !== root; a = a.parent) if (parts.includes(a)) return; // already inside a wheel
      parts.push(o);
    });
    const clusters = [];
    parts.forEach(o => {
      const b = new THREE.Box3().setFromObject(o, true), c = b.getCenter(new THREE.Vector3());
      const hit = clusters.find(k => k.center.distanceTo(c) < 0.45);
      if (hit) { hit.parts.push(o); hit.box.union(b); hit.center = hit.box.getCenter(new THREE.Vector3()); } else clusters.push({ parts: [o], box: b, center: c });
    });
    // a single mesh that holds all four wheels (some detailed models) cannot be spun or steered; leave those rigid
    for (let i = clusters.length - 1; i >= 0; i--) { const sz = clusters[i].box.getSize(new THREE.Vector3()); if (sz.z > 1.8 || sz.y > 1.8) clusters.splice(i, 1); }
    if (!clusters.length) return [];
    const zs = clusters.map(k => k.center.z), mid = (Math.max(...zs) + Math.min(...zs)) / 2;
    return clusters.map(k => {
      const size = k.box.getSize(new THREE.Vector3());
      const steer = new THREE.Group(), spin = new THREE.Group();
      steer.position.copy(k.center); steer.add(spin); root.add(steer);
      root.updateMatrixWorld(true);
      // brake pads and calipers sit inside some wheel groups; they must turn with the steering but not roll with the tyre
      k.parts.forEach(o => {
        const fixed = [];
        o.traverse(d => { if (d !== o && /pad|caliper/i.test(d.name)) fixed.push(d); });
        fixed.forEach(d => steer.attach(d));
      });
      k.parts.forEach(o => spin.attach(o)); // attach keeps each part exactly where it was
      return { spin, steer: (k.center.z > mid + 0.01 && cfg.steerWheels !== false) ? steer : null, r: Math.max(0.15, Math.max(size.y, size.z) / 2) };
    });
  }

  let gltfLoader = null;
  const templates = {};
  function getTemplate(id) {
    if (!templates[id]) {
      const cfg = CARS[id];
      templates[id] = new Promise((resolve, reject) => {
        gltfLoader = gltfLoader || new window.GLTFLoader();
        gltfLoader.load(cfg.file, g => { try { resolve(normalizeModel(g.scene || g.scenes[0], cfg)); } catch (e) { reject(e); } }, undefined, reject);
      });
      templates[id].catch(() => { delete templates[id]; });
    }
    return templates[id];
  }

  let beamTex = null;
  function headlightTexture() { // a fan of light, brightest near the car (the bottom of the texture)
    if (beamTex) return beamTex;
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
    const c = cv.getContext('2d');
    for (let y = 0; y < 128; y++) {
      const k = y / 127, half = 10 + 22 * (1 - k), a = 0.55 * Math.pow(k, 0.7);
      const g = c.createLinearGradient(32 - half, 0, 32 + half, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,' + a + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(32 - half, y, half * 2, 1);
    }
    return (beamTex = new THREE.CanvasTexture(cv));
  }

  async function makeCar(id, playerIndex, color) {
    if (id === null) return null; // no car for this slot (online play uses one local car)
    const cfg = CARS[id] || CARS[DEFAULT_CAR];
    const player = { color: color || players[playerIndex].color };
    let root, wheels = [];
    if (!cfg.file) {
      ({ root, wheels } = createPrimitiveCar(playerIndex, player.color));
    } else {
      try { root = (await getTemplate(id)).clone(true); wheels = rigWheels(root, cfg); } catch (e) {
        console.warn('Car model failed to load, using the built-in car instead:', id, e);
        ({ root, wheels } = createPrimitiveCar(playerIndex, player.color));
      }
    }
    root.traverse(o => { if (o.isMesh) o.castShadow = true; });
    shineCar(root);
    const outer = new THREE.Group(), body = new THREE.Group(); // body: the part that leans and pitches (the model and its plates)
    body.add(root); outer.add(body);
    addGlow(outer, player);
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 15), new THREE.MeshBasicMaterial({ color: 0xfff1c8, map: headlightTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    beam.rotation.x = -Math.PI / 2; beam.position.set(0, 0.06, cfg.length / 2 + 7); beam.userData.owned = true; beam.userData.headlight = true; beam.material.userData.keepMap = true;
    beam.visible = !!(currentTrack && THEMES[TRACKS[currentTrack].theme].lamps); outer.add(beam);
    addNumberPlates(body, cfg.plate, cfg.rearPlate || cfg.plate, 0.9, 0.22, cfg.length, 0.45);
    outer.userData.rearLights = root.userData.rearLights;
    return { obj: outer, body, wheels };
  }

  // free what a removed car owned (its plates, glow disc and, for the built-in car, everything) so choosing cars again
  // and again in the menu does not pile up graphics memory; the cached model shared by all clones is kept
  function disposeCar(obj) {
    const all = !!(obj.children[0] && obj.children[0].userData.ownedAll);
    obj.traverse(o => {
      if (!o.isMesh || !(all || o.userData.owned)) return;
      if (o.geometry) o.geometry.dispose();
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (!m) return; if (m.map && !m.userData.keepMap) m.map.dispose(); m.dispose(); });
    });
  }

  let carToken = 0, currentCars = [null, null];
  async function setCars(ids) {
    const token = ++carToken;
    const cars = await Promise.all(ids.map((id, i) => makeCar(id, i)));
    if (token !== carToken) return;
    players.forEach((p, i) => {
      if (p.car) { scene.remove(p.car.obj); disposeCar(p.car.obj); }
      p.car = cars[i];
      if (cars[i]) { scene.add(cars[i].obj); placeOnGrid(cars[i].obj, i === 0 && mode === 3 ? NET.mySlot : i); applyCarStats(p.state, ids[i]); }
      p.state.speed = 0; p.state.steering = 0;
    });
    currentCars = ids.slice();
    window._CAR_DEMO.car = players[0].car;
  }

  // ---------------------------------------------------------------------------
  // Sound: an engine from three detuned oscillators that rev up through six gears, and tyre squeal from filtered noise when
  // the car slides. Only the first local car is heard. Browsers allow sound only after a tap or key press, so it starts
  // then; M or the speaker button mutes it, remembered on this device.
  // ---------------------------------------------------------------------------
  const sound = { ctx: null, on: true, eng: null, squeal: null, master: null };
  try { sound.on = localStorage.getItem('racing-sound') !== 'off'; } catch (e) { /* no storage: sound on */ }
  function initSound() {
    if (sound.ctx) { if (sound.ctx.state === 'suspended') sound.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = sound.ctx = new AC(), master = sound.master = ctx.createGain();
    master.gain.value = sound.on ? 0.5 : 0; master.connect(ctx.destination);
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 600; filter.Q.value = 2.5;
    const gain = ctx.createGain(); gain.gain.value = 0; filter.connect(gain); gain.connect(master);
    const oscs = [['sawtooth', 1, 0.35], ['square', 0.5, 0.22], ['sawtooth', 2.02, 0.15]].map(([type, mul, vol]) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; g.gain.value = vol; o.connect(g); g.connect(filter); o.start(); return { o, mul };
    });
    sound.eng = { oscs, filter, gain };
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), sg = ctx.createGain();
    src.buffer = buf; src.loop = true; bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 5; sg.gain.value = 0;
    src.connect(bp); bp.connect(sg); sg.connect(master); src.start();
    sound.squeal = sg;
  }
  function updateSound() {
    if (!sound.ctx || !sound.eng) return;
    const p = players[0], st = p.state, t = sound.ctx.currentTime, set = (param, v, k) => param.setTargetAtTime(v, t, k || 0.05);
    const live = !!p.car && race.phase !== 'menu' && !race.paused && !document.hidden;
    const pace = Math.min(1, Math.abs(st.speed) / st.baseMaxSpeed), gear = Math.min(5, Math.floor(pace * 6)), inGear = pace * 6 - gear;
    const gas = race.phase !== 'finished' && p.controls.forward ? 1 : 0;
    const rpm = race.phase === 'countdown' ? (p.controls.forward ? 0.75 : 0.08) : 0.08 + 0.92 * (gear === 0 ? inGear : 0.4 + 0.6 * inGear);
    const base = 28 + st.baseMaxSpeed * 3.6 / 9; // slow trucks sound deep, fast cars higher
    sound.eng.oscs.forEach(({ o, mul }) => set(o.frequency, base * (1 + 2.4 * rpm) * mul, 0.04));
    set(sound.eng.filter.frequency, 350 + 2600 * rpm * (0.45 + 0.55 * gas));
    set(sound.eng.gain.gain, live ? 0.09 + 0.11 * gas + 0.05 * rpm : 0, 0.08);
    set(sound.squeal.gain, live && p.sliding && race.phase === 'racing' ? 0.07 + 0.06 * pace : 0, 0.06);
  }
  function setSound(on) {
    sound.on = on;
    try { localStorage.setItem('racing-sound', on ? 'on' : 'off'); } catch (e) { /* not remembered */ }
    if (sound.master) sound.master.gain.setTargetAtTime(on ? 0.5 : 0, sound.ctx.currentTime, 0.05);
    const b = document.getElementById('soundBtn'); if (b) { b.innerHTML = on ? '&#x1F50A;' : '&#x1F507;'; b.title = on ? 'Sound on (M)' : 'Sound off (M)'; }
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------
  const KEYMAP = {
    KeyW: [controls, 'forward'], KeyS: [controls, 'backward'], KeyA: [controls, 'left'], KeyD: [controls, 'right'], Space: [controls, 'handbrake'],
    ArrowUp: [controls2, 'forward'], ArrowDown: [controls2, 'backward'], ArrowLeft: [controls2, 'left'], ArrowRight: [controls2, 'right'], ShiftRight: [controls2, 'handbrake']
  };
  // in 1 player mode the arrow keys drive your car too
  const keyTarget = m => (m[0] === controls2 && mode === 1) ? controls : m[0];

  const isTyping = e => !!e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);

  function keyDown(e) {
    if (isTyping(e)) return;
    const m = KEYMAP[e.code];
    if (m) { if (race.phase === 'menu') return; e.preventDefault(); keyTarget(m)[m[1]] = true; return; }
    if (e.repeat) return;
    const cr = document.getElementById('credits');
    if (e.code === 'Escape' && cr && cr.style.display === 'flex') { e.preventDefault(); cr.style.display = 'none'; }
    else if (e.code === 'Escape' && signInOpen()) { e.preventDefault(); toggleSignIn(false); }
    else if (e.code === 'Escape' && storeOpen()) { e.preventDefault(); toggleStore(false); }
    else if (e.code === 'Escape' && pickerOpen()) { e.preventDefault(); togglePicker(false); }
    else if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); togglePause(); }
    else if (e.code === 'KeyR') respawn(players[0]);
    else if (e.code === 'KeyM') setSound(!sound.on);
    else if (e.code === 'Enter') { if (race.phase !== 'menu') { e.preventDefault(); respawn(players[mode === 1 ? 0 : 1]); } }
  }

  function keyUp(e) {
    if (isTyping(e)) return;
    const m = KEYMAP[e.code];
    if (m) { if (race.phase !== 'menu') e.preventDefault(); keyTarget(m)[m[1]] = false; }
  }

  // ---------------------------------------------------------------------------
  // Driving
  // ---------------------------------------------------------------------------
  // Keep a car out of the scenery: two circles (front and back of the car) are pushed out of whatever they overlap,
  // the car loses speed in proportion to how head-on the hit was, and a glancing hit turns it along the obstacle.
  function collideScenery(obj, state) {
    const yaw = obj.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw), dir = state.speed >= 0 ? 1 : -1;
    let worst = 0, tx = 0, tz = 0;
    for (const off of [1.4, -1.4]) {
      let cx = obj.position.x + fx * off, cz = obj.position.z + fz * off;
      for (const o of obstacles) {
        let nx, nz, pen;
        if (o.hx === undefined) {
          const dx = cx - o.x, dz = cz - o.z, rr = o.r + CAR_R;
          if (dx * dx + dz * dz >= rr * rr) continue;
          const d = Math.hypot(dx, dz) || 0.001; nx = dx / d; nz = dz / d; pen = rr - d;
        } else {
          const qx = Math.max(o.x - o.hx, Math.min(o.x + o.hx, cx)), qz = Math.max(o.z - o.hz, Math.min(o.z + o.hz, cz));
          const dx = cx - qx, dz = cz - qz, d2 = dx * dx + dz * dz;
          if (d2 >= CAR_R * CAR_R) continue;
          if (d2 > 1e-6) { const d = Math.sqrt(d2); nx = dx / d; nz = dz / d; pen = CAR_R - d; }
          else { // the circle's centre is inside the box: leave through the nearest face
            const px = o.hx - Math.abs(cx - o.x), pz = o.hz - Math.abs(cz - o.z);
            if (px < pz) { nx = Math.sign(cx - o.x) || 1; nz = 0; pen = px + CAR_R; } else { nx = 0; nz = Math.sign(cz - o.z) || 1; pen = pz + CAR_R; }
          }
        }
        obj.position.x += nx * pen; obj.position.z += nz * pen; cx += nx * pen; cz += nz * pen;
        const into = -dir * (fx * nx + fz * nz);
        if (into > worst) { worst = into; tx = -nz; tz = nx; if (dir * (fx * tx + fz * tz) < 0) { tx = -tx; tz = -tz; } }
      }
    }
    if (worst > 0) {
      state.speed *= 1 - 0.85 * Math.min(1, worst);
      if (dir > 0) { // swing the nose toward the way along the obstacle
        let diff = Math.atan2(tx, tz) - obj.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        obj.rotation.y += diff * 0.3 * Math.min(1, worst);
      }
    }
  }

  function updateCar(dt, player = players[0]) {
    const c = player.car; if (!c) return;
    const state = player.state, obj = c.obj;
    const ctl = (player.race && player.race.finish != null) ? IDLE : player.controls;
    const prevSpeed = state.speed;

    const info = trackInfo(obj.position);
    player.info = info;
    state.onTrack = info.onTrack;
    state.maxSpeed = info.onTrack ? state.baseMaxSpeed : state.baseMaxSpeed * (state.grassFactor ?? GRASS_SPEED_FACTOR);

    // throttle, brake, coast
    if (ctl.forward) state.speed += (state.speed < 0 ? state.brake : state.accel) * dt;
    else if (ctl.backward) state.speed -= (state.speed > 0 ? state.brake : state.accel * 0.6) * dt;
    else state.speed -= Math.sign(state.speed) * Math.min(Math.abs(state.speed), state.friction * dt);
    if (ctl.handbrake) state.speed *= Math.max(0, 1 - 4 * dt);

    // above the surface's top speed (e.g. running onto grass): bleed speed off instead of snapping
    const over = Math.abs(state.speed) - state.maxSpeed;
    if (over > 0) state.speed -= Math.sign(state.speed) * Math.min(over, Math.max(30, state.accel + 12) * dt);
    state.speed = Math.max(-state.baseMaxSpeed * 0.3, state.speed);

    // steering lock shrinks with speed so the car stays controllable at pace
    const steerInput = typeof ctl.steer === 'number' ? ctl.steer : (ctl.left ? 1 : 0) - (ctl.right ? 1 : 0); // keys are -1/0/1, the computer driver is smooth
    const pace = Math.min(1, Math.abs(state.speed) / state.baseMaxSpeed);
    const feel = player.ai ? 1 : STEER_FEEL, lock = (LOCK_MAX + ((state.lockMin ?? LOCK_MIN) - LOCK_MAX) * pace) * feel;
    state.steering += (steerInput * lock - state.steering) * Math.min(1, (state.response ?? 6) * feel * dt);
    obj.rotation.y += state.speed * Math.tan(state.steering) / WHEELBASE * dt;

    // move
    const yaw = obj.rotation.y;
    obj.position.x += Math.sin(yaw) * state.speed * dt;
    obj.position.z += Math.cos(yaw) * state.speed * dt;

    // world bounds
    const lim = WORLD_SIZE - 1;
    const cxp = Math.max(-lim, Math.min(lim, obj.position.x)), czp = Math.max(-lim, Math.min(lim, obj.position.z));
    if (cxp !== obj.position.x || czp !== obj.position.z) state.speed = 0;
    obj.position.x = cxp; obj.position.z = czp;
    collideScenery(obj, state);

    // wheels roll with the road and the front ones turn with the steering
    // the wheel angle is eased and ignores tiny corrections, so the tyres do not twitch on a straight
    const raw = Math.max(-0.6, Math.min(0.6, state.steering * 1.6));
    c.visSteer = (c.visSteer || 0) + ((Math.abs(raw) < 0.03 ? 0 : raw) - (c.visSteer || 0)) * Math.min(1, 12 * dt);
    // A wheel that turns more than half the gap between its spokes in one frame looks like it jitters or runs backwards
    // (the 'wagon wheel' effect), and it did so whenever a frame took longer than usual, so the turn per frame is capped.
    c.wheels.forEach(w => {
      // however fast the car goes, or however slow the frame, a wheel turns at most MAX_WHEEL_STEP between two frames
      const step = (WHEEL_MODE === 'static' || WHEEL_MODE === 'nospin') ? 0 : Math.sign(state.speed) * Math.min(Math.abs(state.speed) / w.r * dt, MAX_WHEEL_STEP);
      w.spin.rotation.x = (w.spin.rotation.x + step) % (Math.PI * 2);
      if (w.steer) w.steer.rotation.y = (WHEEL_MODE === 'static' || WHEEL_MODE === 'nosteer') ? 0 : c.visSteer;
    });
    bodyMotion(c, state, prevSpeed, dt);
    const lights = obj.userData && obj.userData.rearLights;
    if (lights) {
      const braking = (ctl.backward || ctl.handbrake) ? 1.2 : 0;
      lights.forEach(l => { if (l.material) l.material.emissiveIntensity = braking; });
    }

    updateCamera(player, dt);
  }

  // the body leans out of bends, dips its nose under braking, squats under power and shakes on grass. Each angle follows its
  // target through a soft spring, so it overshoots a little and settles like a real suspension.
  function bodyMotion(c, st, prevSpeed, dt) {
    if (!c.body || dt <= 0) return;
    const m = c.motion || (c.motion = { pitch: 0, roll: 0, vp: 0, vr: 0, t: 0 });
    const accel = (st.speed - prevSpeed) / dt, lat = st.speed * st.speed * Math.tan(st.steering) / WHEELBASE;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sp = Math.abs(st.speed);
    const rough = !st.onTrack && sp > 3 ? Math.min(1, sp / 15) : 0;
    m.t += dt * sp;
    const tp = clamp(-accel * 0.0022, -0.035, 0.05) + rough * 0.012 * Math.sin(m.t * 1.7);
    const tr = clamp(lat * 0.0009, -0.055, 0.055) + rough * 0.014 * Math.sin(m.t * 2.3 + 1);
    m.vp += ((tp - m.pitch) * 60 - m.vp * 9) * dt; m.pitch += m.vp * dt;
    m.vr += ((tr - m.roll) * 60 - m.vr * 9) * dt; m.roll += m.vr * dt;
    c.body.rotation.set(m.pitch, 0, m.roll);
    c.body.position.y = rough * 0.03 * Math.abs(Math.sin(m.t * 1.3));
  }

  // Chase camera. It sits a fixed distance behind the car (a little further back at speed), so the car never slides around
  // on screen; only the direction it looks from is eased, and that easing does not depend on the frame time.
  function updateCamera(player, dt) {
    const c = player.car, cam = player.camera; if (!c || !cam) return;
    const pace = Math.min(1, Math.abs(player.state.speed) / player.state.baseMaxSpeed);
    if (player.camYaw === undefined || dt >= 1) player.camYaw = c.obj.rotation.y;
    let d = c.obj.rotation.y - player.camYaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    player.camYaw += d * (1 - Math.exp(-7 * dt));
    const dist = 9 + 2.5 * pace, height = 4.2 + 0.8 * pace;
    cam.position.set(c.obj.position.x - Math.sin(player.camYaw) * dist, c.obj.position.y + height, c.obj.position.z - Math.cos(player.camYaw) * dist);
    cam.lookAt(c.obj.position.x, c.obj.position.y + 1.2, c.obj.position.z);
    // widen the view slightly with speed
    const fov = 60 + 12 * pace;
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * (1 - Math.exp(-3 * dt)); cam.updateProjectionMatrix(); }
  }

  // slow camera orbit around the cars while the menu is open
  let menuAngle = 0.6;
  function updateMenuCamera(dt) {
    const c = players[0].car; if (!c) return;
    menuAngle += dt * 0.35;
    const mid = players[0].car.obj.position.clone();
    if (mode === 2 && players[1].car) mid.lerp(players[1].car.obj.position, 0.5);
    mid.y = 0.8;
    const dist = mode === 2 ? 13 : 9.5;
    camera.position.set(mid.x + Math.sin(menuAngle) * dist, 2.8, mid.z + Math.cos(menuAngle) * dist);
    const f = mid.clone().sub(camera.position).setY(0).normalize();
    const look = mid.clone().addScaledVector(new THREE.Vector3(-f.z, 0, f.x), -2.3); // car sits right of the menu panel
    if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
    camera.lookAt(look);
  }

  // keep the two cars from driving through each other
  function collideCars() {
    const a = players[0].car, b = players[1].car; if (!a || !b) return;
    const dx = b.obj.position.x - a.obj.position.x, dz = b.obj.position.z - a.obj.position.z;
    const d = Math.hypot(dx, dz), min = 2.6;
    if (d >= min || d < 0.001) return;
    const push = (min - d) / 2, nx = dx / d, nz = dz / d;
    a.obj.position.x -= nx * push; a.obj.position.z -= nz * push;
    b.obj.position.x += nx * push; b.obj.position.z += nz * push;
    players[0].state.speed *= 0.995; players[1].state.speed *= 0.995; // a light scrub, so cars bounce off rather than stick together
  }

  // put a car back on the centre line where it left the track
  function respawn(player) {
    if (race.phase !== 'racing' || race.paused || !player.car || !player.info || player.race.finish != null) return;
    const i = player.info.index, p = trackPts[i], t = trackTan[i];
    player.car.obj.position.set(p.x, 0, p.z);
    player.car.obj.rotation.set(0, Math.atan2(t.x, t.z), 0);
    player.state.speed = 0; player.state.steering = 0;
  }

  // ---------------------------------------------------------------------------
  // Computer driver
  // ---------------------------------------------------------------------------
  // Follows the centre line, brakes for bends it can see coming, and runs a little under the limit so it can be beaten.
  const AI = { skill: 0.96, brake: 28, steerGain: 4 }; // tunable from the console: _CAR_DEMO.ai
  function aiDrive(p, dt) {
    const c = p.car; if (!c) return;
    const ctl = p.controls, st = p.state, n = nSamples(), pos = c.obj.position;
    const info = trackInfo(pos), sp = Math.abs(st.speed);

    // steer toward a point ahead on the centre line
    const ahead = Math.max(2, Math.round((7 + sp * 0.4) / trackDs));
    const tp = trackPts[(info.index + ahead) % n];
    const yaw = c.obj.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw);
    const dx = tp.x - pos.x, dz = tp.z - pos.z, len = Math.hypot(dx, dz) || 1;
    const cross = (fx * dz - fz * dx) / len;
    ctl.steer = Math.max(-1, Math.min(1, -cross * AI.steerGain)); ctl.handbrake = false;

    // speed we can carry now and still make every bend inside braking distance
    const brk = Math.min(AI.brake, st.brake * 0.6);
    const reach = Math.ceil((sp * sp / (2 * brk) + 14) / trackDs);
    let target = st.baseMaxSpeed;
    for (let k = 0; k <= reach; k += 2) {
      const v = vFromRadius(1 / trackKappa[(info.index + k) % n], st);
      target = Math.min(target, Math.sqrt(v * v + 2 * brk * k * trackDs));
    }
    target *= AI.skill;
    ctl.forward = sp < target; ctl.backward = sp > target + 3;

    // if it gets stuck or lost, put it back on the centre line
    const ai = p.ai || (p.ai = { stuck: 0, off: 0 });
    ai.stuck = (race.time > 2 && sp < 1.5) ? ai.stuck + dt : 0;
    ai.off = info.dist > trackHalfWidth + 3 ? ai.off + dt : 0;
    if (ai.stuck > 2 || ai.off > 2.5) {
      const q = trackPts[info.index], t = trackTan[info.index];
      c.obj.position.set(q.x, 0, q.z); c.obj.rotation.set(0, Math.atan2(t.x, t.z), 0);
      st.speed = 0; st.steering = 0; ai.stuck = 0; ai.off = 0;
    }
  }

  // ---------------------------------------------------------------------------
  // Race
  // ---------------------------------------------------------------------------
  function newRaceState() { return { lap: 0, cp: 3, lapStart: 0, last: null, best: null, finish: null, wrongWay: false }; }

  function resetPlayers() {
    updatePuffs(0, true); clearSkids();
    players.forEach((p, i) => {
      if (p.car) placeOnGrid(p.car.obj, i === 0 && mode === 3 ? NET.mySlot : i);
      p.state.speed = 0; p.state.steering = 0; p.state.maxSpeed = p.state.baseMaxSpeed;
      p.race = newRaceState();
      p.ai = { stuck: 0, off: 0 };
      p.info = null;
      Object.assign(p.controls, IDLE); delete p.controls.steer;
    });
  }

  function startRace() {
    laps = sel.laps; mode = sel.mode;
    syncModeClasses();
    resetPlayers();
    race.countdown = 3; race.time = 0; race.paused = false; race.hold = false; tilt.zero = null;
    setPhase('countdown');
    activePlayers().forEach(p => { if (p.car && p.camera) updateCamera(p, 1); });
    showOverlay(null);
    const menu = document.getElementById('menu'); if (menu) menu.style.display = 'none';
  }

  // restart button: the computer may have a new car since the last race, so load the cars first
  function nextRace() { applySelection().then(() => { if (race.phase !== 'menu') startRace(); }); }

  function showMenu() {
    mode = sel.mode;
    syncModeClasses();
    resetPlayers();
    race.paused = false; race.time = 0; race.hold = false;
    if (mode === 3) leaveOnlineRace();
    showOverlay(null);
    setPhase('menu');
    const menu = document.getElementById('menu'); if (menu) menu.style.display = 'flex';
  }

  // laps are counted by passing the four quarters of the track in order
  function updateProgress(player) {
    const r = player.race, info = player.info, n = nSamples();
    if (!info || !player.car || r.finish != null) return;
    const sector = Math.floor(info.index / (n / 4));
    if (info.onTrack && sector === (r.cp + 1) % 4) {
      r.cp = sector;
      if (sector === 0) {
        if (r.lap > 0) { r.last = race.time - r.lapStart; r.best = r.best == null ? r.last : Math.min(r.best, r.last); }
        r.lapStart = race.time;
        if (r.lap >= laps) r.finish = race.time; else r.lap++;
      }
    }
    const yaw = player.car.obj.rotation.y, t = trackTan[info.index];
    r.wrongWay = player.state.speed > 2 && (Math.sin(yaw) * t.x + Math.cos(yaw) * t.z) < -0.4;
  }

  function score(player) {
    const r = player.race, n = nSamples();
    if (r.finish != null) return 1e9 - r.finish;
    const idx = player.info ? player.info.index : 0;
    const inSector = Math.floor(idx / (n / 4)) === r.cp;
    return r.lap * n + (inSector ? idx : r.cp * n / 4);
  }

  function togglePause() {
    if (race.phase === 'finished' || race.phase === 'menu') return;
    if (mode === 3) { // online: the race goes on for everyone else, so nothing is frozen
      const o = document.getElementById('overlay');
      if (o && o.style.display === 'flex') showOverlay(null); else showOverlay('Race menu', 'The race keeps going for everyone else.<br>Menu leaves the race and goes back to the lobby.');
      return;
    }
    race.paused = !race.paused;
    showOverlay(race.paused ? 'Paused' : null, mode === 1
      ? 'W A S D or arrow keys drive, Space handbrake, R back to track<br>Esc or P: pause'
      : 'Player 1: W A S D drive, Space handbrake, R back to track<br>Player 2: Arrow keys drive, Right Shift handbrake, Enter back to track<br>Esc or P: pause');
  }

  // ---------------------------------------------------------------------------
  // HUD and menu
  // ---------------------------------------------------------------------------
  const hud = [];
  let overlayEl, countdownEl, minimap, mapCtx, mapXform;

  function fmt(t) {
    if (t == null) return '--:--.-';
    const m = Math.floor(t / 60), s = t - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
  }

  function initMinimapTransform() {
    if (!minimap) return;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    trackPts.forEach(p => { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); });
    const pad = 14, s = Math.min((minimap.width - pad * 2) / (maxX - minX), (minimap.height - pad * 2) / (maxZ - minZ));
    // viewed from above with +Z up, so +X is to the left
    mapXform = p => [minimap.width / 2 - (p.x - (minX + maxX) / 2) * s, minimap.height / 2 - (p.z - (minZ + maxZ) / 2) * s];
  }

  function initHud() {
    ['hud1', 'hud2'].forEach((id, i) => {
      const el = document.getElementById(id); if (!el) return;
      el.innerHTML = '<div class="stats"><div class="place"></div><div class="lap"></div><div class="time"></div><div class="best"></div></div>' +
        '<div class="msg"></div><div class="speedo"><span class="kmh">0</span> km/h<div class="bar"><i></i></div></div>';
      el.style.setProperty('--accent', players[i].color);
      const q = s => el.querySelector(s);
      hud[i] = { place: q('.place'), lap: q('.lap'), time: q('.time'), best: q('.best'), msg: q('.msg'), kmh: q('.kmh'), bar: q('.bar i'), el };
    });
    overlayEl = document.getElementById('overlay');
    countdownEl = document.getElementById('countdown');
    minimap = document.getElementById('minimap');
    if (minimap) mapCtx = minimap.getContext('2d');
  }

  function showOverlay(title, body) {
    if (!overlayEl) return;
    overlayEl.style.display = title ? 'flex' : 'none';
    if (!title) return;
    document.getElementById('overlayTitle').textContent = title;
    document.getElementById('overlayBody').innerHTML = body || '';
    document.getElementById('resumeBtn').style.display = race.phase === 'finished' ? 'none' : '';
    document.getElementById('restartBtn').style.display = mode === 3 ? 'none' : '';
  }

  function updateHud() {
    if (race.phase === 'menu') return;
    if (mode === 3) { updateHudOnline(); return; }
    const ahead = score(players[0]) >= score(players[1]) ? 0 : 1;
    players.forEach((p, i) => {
      if (i === 1 && mode === 1) return; // the computer car has no HUD
      const h = hud[i], r = p.race; if (!h || !r) return;
      const kmh = Math.abs(p.state.speed) * 3.6;
      h.place.textContent = i === ahead ? '1st' : '2nd';
      h.lap.textContent = 'Lap ' + Math.max(1, r.lap) + '/' + laps;
      h.time.textContent = 'Time ' + fmt(r.finish != null ? r.finish : race.time);
      h.best.textContent = 'Best lap ' + fmt(r.best);
      h.kmh.textContent = Math.round(kmh);
      h.bar.style.width = Math.min(100, kmh / (p.state.baseMaxSpeed * 3.6) * 100) + '%';
      speedShade(h, kmh / (p.state.baseMaxSpeed * 3.6));
      h.msg.textContent = r.finish != null ? 'Finished ' + (i === ahead ? '1st' : '2nd') : r.wrongWay ? 'Wrong way' : (race.phase === 'racing' && !p.state.onTrack) ? 'Off track' : '';
    });
    if (countdownEl) countdownEl.textContent = race.phase === 'countdown' ? String(Math.ceil(race.countdown)) : (race.phase === 'racing' && race.time < 1) ? 'GO!' : '';
  }

  function drawMinimap() {
    if (!mapCtx || !mapXform || race.phase === 'menu') return;
    const ctx = mapCtx;
    ctx.clearRect(0, 0, minimap.width, minimap.height);
    ctx.beginPath();
    trackPts.forEach((p, i) => { const [x, y] = mapXform(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 7; ctx.stroke();
    ctx.strokeStyle = '#d8d8d8'; ctx.lineWidth = 3; ctx.stroke();
    const [sx, sy] = mapXform(trackPts[0]);
    ctx.fillStyle = '#fff'; ctx.fillRect(sx - 2, sy - 5, 4, 10);
    players.forEach(p => {
      if (!p.car) return;
      const [x, y] = mapXform(p.car.obj.position);
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fillStyle = p.color; ctx.fill();
      ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
    });
    if (mode === 3) Object.values(remotes).forEach(r => {
      const [x, y] = mapXform(r.car.obj.position);
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fillStyle = r.color; ctx.fill();
      ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
    });
  }

  let loading = false;
  function setLoading(v) { loading = v; updateStartButton(); }

  // apply the menu choices to the scene so the player sees the track and cars behind the panel
  let applyChain = Promise.resolve();
  function applySelection() {
    applyChain = applyChain.then(async () => {
      setLoading(true);
      try {
        if (currentTrack !== sel.track) buildTrack(sel.track);
        const want = [sel.car1, mode === 3 ? null : sel.car2];
        const same = currentCars[0] === want[0] && currentCars[1] === want[1] && players[0].car && (want[1] === null ? !players[1].car : !!players[1].car);
        if (same) players.forEach((p, i) => { if (p.car) placeOnGrid(p.car.obj, i === 0 && mode === 3 ? NET.mySlot : i); }); else await setCars(want);
      } catch (e) { console.error(e); }
      setLoading(false);
    });
    return applyChain;
  }

  // small stat bars under each car choice and in the store; the best car in each row fills the bar
  function carStatsHtml(car) {
    const best = { top: 310, accel: 36, handling: 1 };
    const handling = c => Math.min(1, (c.lock / 0.115) * 0.6 + (c.response / 9) * 0.4);
    const c = statsFor(car), bar = (label, v) => '<div class="bar"><span>' + label + '</span><u><i style="width:' + Math.round(Math.min(1, v) * 100) + '%"></i></u></div>';
    return '<div class="top"><span>' + CARS[car].name + '</span><b>' + c.top + ' km/h</b></div>' +
      bar('Top speed', c.top / best.top) + bar('Acceleration', c.accel / best.accel) + bar('Handling', handling(c) / best.handling);
  }
  function renderCarStats() {
    [['car1Stats', sel.car1], ['car2Stats', sel.car2]].forEach(([id, car]) => {
      const el = document.getElementById(id); if (!el) return;
      el.innerHTML = carStatsHtml(car);
    });
  }

  // car lists: in the career only the cars you own, and the computer's car is set by your progress
  function fillCarSelects() {
    [['car1Select', sel.car1], ['car2Select', sel.car2]].forEach(([id, car], i) => {
      const el = document.getElementById(id); if (!el) return;
      const ids = !inCareer() ? Object.keys(CARS) : i ? [car] : LADDER.filter(k => k === car || career.owned.includes(k));
      el.innerHTML = ids.map(k => '<option value="' + k + '">' + CARS[k].name + '</option>').join('');
      el.value = car; el.disabled = inCareer() && i === 1;
    });
  }

  // car store: one card per car, slowest first
  function toggleStore(open) {
    const el = document.getElementById('store'); if (!el) return;
    if (open) renderStore();
    el.style.display = open ? 'flex' : 'none';
  }
  const storeOpen = () => { const el = document.getElementById('store'); return !!el && el.style.display === 'flex'; };

  function renderStore() {
    const grid = document.getElementById('storeGrid'); if (!grid) return;
    document.getElementById('storeCoins').textContent = coinText(career.coins);
    grid.innerHTML = '';
    LADDER.forEach(id => {
      const owned = career.owned.includes(id), price = priceOf(id), driving = career.car === id;
      const card = document.createElement('div'); card.className = 'scard' + (driving ? ' on' : '');
      card.innerHTML = '<img src="models/thumbs/' + id + '.webp" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'"><div class="cstat">' + carStatsHtml(id) + '</div>';
      const b = document.createElement('button'); b.type = 'button';
      b.textContent = driving ? 'Driving' : owned ? 'Drive' : career.coins >= price ? 'Buy for ' + coinText(price) : coinText(price) + ' (' + (price - career.coins).toLocaleString('en-US') + ' to go)';
      b.disabled = driving || (!owned && career.coins < price);
      b.addEventListener('click', () => {
        if (!owned) { career.coins -= price; career.owned.push(id); }
        career.car = id; saveCareer(); useCareerCars();
        refreshMenuLabels(); renderStore(); applySelection();
      });
      card.appendChild(b); grid.appendChild(card);
    });
  }

  function refreshMenuLabels() {
    renderCarStats(); fillCarSelects();
    const $ = id => document.getElementById(id);
    if ($('car1Label')) $('car1Label').textContent = sel.mode === 2 ? 'Player 1 car' : 'Your car';
    if ($('coins')) $('coins').textContent = coinText(career.coins);
    if ($('careerRow')) $('careerRow').style.display = inCareer() ? '' : 'none';
    if ($('car2Label')) $('car2Label').textContent = sel.mode === 1 ? 'Computer car' : 'Player 2 car';
    const t = TRACKS[sel.track];
    if ($('trackInfo')) $('trackInfo').textContent = t.desc;
    if ($('trackBtn')) $('trackBtn').textContent = t.name;
    document.querySelectorAll('.tcard').forEach(c => c.classList.toggle('on', c.dataset.key === sel.track));
    document.querySelectorAll('#modeSeg button').forEach(b => b.classList.toggle('on', Number(b.dataset.v) === sel.mode && ('career' in b.dataset) === inCareer()));
    mode = sel.mode;
    syncModeClasses();
    const online = sel.mode === 3, guest = online && !!NET.peer && !NET.isHost;
    if ($('onlinePanel')) $('onlinePanel').style.display = online ? 'block' : 'none';
    if ($('trackBtn')) $('trackBtn').disabled = guest;
    if ($('lapsSelect')) $('lapsSelect').disabled = guest;
    updateStartButton();
    if (container) onWindowResize();
  }

  // track picker: one card per track with a drawn outline, length and difficulty
  function togglePicker(open) {
    const el = document.getElementById('trackPicker');
    if (el) el.style.display = open ? 'flex' : 'none';
  }
  const pickerOpen = () => { const el = document.getElementById('trackPicker'); return !!el && el.style.display === 'flex'; };

  function buildTrackPicker() {
    const grid = document.getElementById('trackGrid'); if (!grid) return;
    grid.innerHTML = '';
    for (const [key, def] of Object.entries(TRACKS)) {
      const s = samplePath(def), th = THEMES[def.theme];
      const cv = document.createElement('canvas'); cv.width = 250; cv.height = 150;
      const c = cv.getContext('2d'), hex = h => '#' + h.toString(16).padStart(6, '0');
      c.fillStyle = hex(th.ground); c.fillRect(0, 0, 250, 150);
      c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(0, 0, 250, 150);
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      s.pts.forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); });
      const k = Math.min(210 / (x1 - x0), 112 / (z1 - z0));
      c.beginPath();
      s.pts.forEach((p, i) => { const x = 125 - (p.x - (x0 + x1) / 2) * k, y = 75 - (p.z - (z0 + z1) / 2) * k; if (i) c.lineTo(x, y); else c.moveTo(x, y); });
      c.closePath(); c.lineJoin = 'round';
      c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 9; c.stroke();
      c.strokeStyle = '#e8e8ec'; c.lineWidth = 5; c.stroke();
      const sx = 125 - (s.pts[0].x - (x0 + x1) / 2) * k, sy = 75 - (s.pts[0].z - (z0 + z1) / 2) * k;
      c.fillStyle = '#ffd24a'; c.beginPath(); c.arc(sx, sy, 5, 0, Math.PI * 2); c.fill();
      const slow = Math.min(...s.vmax) * 3.6, diff = slow > 300 ? 'easy' : slow > 140 ? 'medium' : 'hard';
      const card = document.createElement('button');
      card.type = 'button'; card.className = 'tcard'; card.dataset.key = key;
      card.appendChild(cv);
      const info = document.createElement('div'); info.className = 'tinfo';
      info.innerHTML = '<div class="tname"></div><div class="tmeta"></div><div class="tdesc"></div>';
      info.querySelector('.tname').textContent = def.name;
      info.querySelector('.tmeta').textContent = (s.length / 1000).toFixed(1) + ' km, ' + def.halfWidth * 2 + ' m wide ';
      const badge = document.createElement('span'); badge.className = 'tdiff ' + diff; badge.textContent = diff; info.querySelector('.tmeta').appendChild(badge);
      info.querySelector('.tdesc').textContent = def.desc;
      card.appendChild(info);
      card.addEventListener('click', () => { sel.track = key; refreshMenuLabels(); togglePicker(false); applySelection().then(() => { if (NET.isHost) broadcastLobby(); }); });
      grid.appendChild(card);
    }
  }

  // credits screen: reads models/CREDITS.md so the list only has to be kept in one place
  function showCredits() {
    const box = document.getElementById('credits'), body = document.getElementById('creditsBody');
    box.style.display = 'flex';
    fetch('models/CREDITS.md', { cache: 'no-store' }).then(r => r.ok ? r.text() : Promise.reject(r.status)).then(text => {
      const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
      const items = [], notes = [];
      text.split(/\r?\n/).forEach(line => {
        if (/^\|\s*-/.test(line) || /^\|\s*File\s*\|/i.test(line)) return;
        if (line.startsWith('|')) {
          const c = line.split('|').slice(1, -1).map(x => x.trim().replace(/`/g, ''));
          if (c.length >= 3) items.push('<li><b>' + esc(c[0]) + '</b><small>' + esc(c[1]) + ' (' + esc(c[2]) + ')</small></li>');
        } else if (line.trim() && !line.startsWith('#')) notes.push('<p>' + esc(line.replace(/`/g, '')) + '</p>');
      });
      body.innerHTML = '<ul style="padding-left:18px;margin:0">' + items.join('') + '</ul>' + notes.join('') +
        '<p>Three.js (MIT licence) is loaded from unpkg.</p>';
    }).catch(() => { body.textContent = 'The credits list could not be loaded.'; });
  }

  function initMenu() {
    const $ = id => document.getElementById(id);
    const fill = (id, entries, value) => {
      const el = $(id); if (!el) return;
      el.innerHTML = entries.map(([v, label]) => '<option value="' + v + '">' + label + '</option>').join('');
      el.value = String(value);
    };
    buildTrackPicker();
    fill('lapsSelect', [[1, '1 lap'], [3, '3 laps'], [5, '5 laps']], sel.laps);
    const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };
    document.querySelectorAll('#modeSeg button').forEach(b => b.addEventListener('click', () => {
      const prev = sel.mode, wasCareer = sel.career; sel.mode = Number(b.dataset.v); setCareer('career' in b.dataset);
      if (prev === 3 && sel.mode !== 3 && NET.peer) leaveRoom();
      refreshMenuLabels(); b.blur();
      if (prev !== sel.mode || wasCareer !== sel.career) applySelection(); // online uses one car, the others use two
    }));
    on('car1Select', 'change', e => { sel.car1 = e.target.value; if (inCareer()) { career.car = sel.car1; saveCareer(); } renderCarStats(); applySelection(); onOwnCarChanged(); e.target.blur(); });
    on('car2Select', 'change', e => { sel.car2 = e.target.value; renderCarStats(); applySelection(); e.target.blur(); });
    on('lapsSelect', 'change', e => { sel.laps = Number(e.target.value); if (NET.isHost) broadcastLobby(); e.target.blur(); });
    const click = (id, fn) => on(id, 'click', e => { e.currentTarget.blur(); fn(); });
    click('startBtn', () => { if (loading) return; if (mode === 3) hostStartRace(); else startRace(); });
    click('resetBtn', () => { if (race.phase !== 'menu') nextRace(); });
    click('restartBtn', nextRace); click('resumeBtn', togglePause);
    click('menuBtn', showMenu); click('menuBtn2', showMenu);
    click('trackBtn', () => togglePicker(true)); click('pickerBack', () => togglePicker(false));
    click('storeBtn', () => toggleStore(true)); click('storeBack', () => toggleStore(false));
    initOnlineMenu();
    click('accountBtn', () => { if (account.user) signOutNow(); else toggleSignIn(true); });
    click('signinGoogle', () => signInWith('google')); click('signinEmailBtn', () => signInWith('email'));
    click('signinCreate', () => signInWith('create')); click('signinReset', () => signInWith('reset')); click('signinClose', () => toggleSignIn(false));
    click('soundBtn', () => setSound(!sound.on)); setSound(sound.on);
    window.addEventListener('pointerdown', initSound); window.addEventListener('keydown', initSound); // sound may start only after a tap or key
    click('creditsBtn', showCredits); click('creditsClose', () => { document.getElementById('credits').style.display = 'none'; });
    refreshMenuLabels();
  }

  // ---------------------------------------------------------------------------
  // Online play
  // Players connect straight to each other with WebRTC; the free PeerJS broker only introduces them (it carries no game
  // data). The player who creates a room is its host: everyone connects to the host, and the host passes each player's
  // position on to the others. Every player drives their own car, so this suits friends, not strangers (no anti-cheat).
  // ---------------------------------------------------------------------------
  const PALETTE = ['#ffd24a', '#2aa9ff', '#ff5a5a', '#5be37d', '#c77dff', '#ff9f43', '#00e0d0', '#f2f2f2'];
  const MAX_ROOM = 8;
  const NET = {
    peer: null, isHost: false, code: '', myId: 0, mySlot: 0, name: '', conns: {}, hostConn: null, roster: [],
    nextId: 1, raceActive: false, ready: new Set(), goSent: false, timer: null, goTimer: null, holdTimer: null, status: ''
  };
  const remotes = {}; // other players' cars by id: { id, name, color, car, tgt, lap, cp, sc, fin, label }

  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cleanName = s => String(s || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 12) || 'Player';
  const validCar = id => (typeof id === 'string' && CARS[id]) ? id : DEFAULT_CAR;
  const isNum = v => typeof v === 'number' && isFinite(v);
  const colorOf = id => PALETTE[Math.abs(Number(id) || 0) % PALETTE.length];
  const ordinal = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
  const byId = id => document.getElementById(id);

  function netStatus(text) { NET.status = text; if (byId('roomStatus')) byId('roomStatus').textContent = text; }
  function netSend(conn, msg) { try { if (conn && conn.open) conn.send(msg); } catch (e) { /* the connection just closed */ } }
  function netBroadcast(msg, exceptId) { Object.keys(NET.conns).forEach(id => { if (Number(id) !== exceptId) netSend(NET.conns[id], msg); }); }
  function randomCode() { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = ''; for (let i = 0; i < 5; i++) c += a[Math.floor(Math.random() * a.length)]; return c; }

  function cleanEntry(p) {
    return { id: Math.max(0, Math.min(99, Math.floor(Number(p && p.id) || 0))), name: cleanName(p && p.name), car: validCar(p && p.car), slot: Math.max(0, Math.min(MAX_ROOM - 1, Math.floor(Number(p && p.slot) || 0))) };
  }

  function updateStartButton() {
    const b = byId('startBtn'); if (!b) return;
    let label = 'START RACE', off = loading;
    if (loading) label = 'Loading...';
    else if (mode === 3) {
      if (!NET.peer) { label = 'Create or join a room'; off = true; }
      else if (!NET.isHost) { label = 'Waiting for the host'; off = true; }
      else if (NET.raceActive && race.phase !== 'menu') { label = 'Race in progress'; off = true; }
    }
    b.textContent = label; b.disabled = off;
  }

  function renderRoom() {
    if (byId('roomSetup')) byId('roomSetup').style.display = NET.peer ? 'none' : 'block';
    if (byId('roomLive')) byId('roomLive').style.display = NET.peer ? 'block' : 'none';
    if (byId('roomCode')) byId('roomCode').textContent = NET.code || '';
    if (byId('roomLink')) byId('roomLink').value = NET.code ? location.origin + location.pathname + '?room=' + NET.code : '';
    const list = byId('roomPlayers');
    if (list) {
      list.innerHTML = '';
      NET.roster.forEach(p => {
        const li = document.createElement('li'), dot = document.createElement('i');
        dot.style.background = colorOf(p.id); li.appendChild(dot);
        li.appendChild(document.createTextNode(' ' + p.name + (p.id === 0 ? ' (host)' : '') + (p.id === NET.myId ? ' (you)' : '') + ' - ' + (CARS[p.car] ? CARS[p.car].name : '?')));
        list.appendChild(li);
      });
    }
    refreshMenuLabels();
  }

  function readName() {
    const el = byId('nameInput');
    NET.name = cleanName(el && el.value);
    try { localStorage.setItem('nice.name', NET.name); } catch (e) { /* storage blocked */ }
    if (el) el.value = NET.name;
    return NET.name;
  }

  function ensurePeerLib() {
    if (typeof Peer !== 'undefined') return true;
    netStatus('Online play needs an internet connection: the PeerJS library did not load.');
    return false;
  }

  function startNetTimer() { if (!NET.timer) NET.timer = setInterval(netTick, 50); }

  // my own colour (and so my car's glow) depends on the id the host gave me
  function recolourLocalCar(id) { players[0].color = colorOf(id); currentCars = [null, null]; applySelection(); }

  // ---- host side
  function createRoom(attempt = 0) {
    if (!ensurePeerLib() || NET.peer) return;
    readName();
    NET.isHost = true; NET.code = randomCode(); NET.myId = 0; NET.mySlot = 0; NET.nextId = 1; NET.raceActive = false; NET.conns = {};
    NET.roster = [{ id: 0, name: NET.name, car: sel.car1, slot: 0 }];
    netStatus('Creating the room...');
    const peer = new Peer('nicerace-' + NET.code);
    NET.peer = peer; renderRoom();
    peer.on('open', () => { recolourLocalCar(0); netStatus('Room ready. Share the code or the link.'); startNetTimer(); renderRoom(); });
    peer.on('connection', conn => hostAccept(conn));
    peer.on('error', e => {
      if (NET.peer !== peer) return;
      if (e.type === 'unavailable-id' && attempt < 4) { NET.peer = null; try { peer.destroy(); } catch (x) { /* already gone */ } createRoom(attempt + 1); return; }
      netStatus('Could not create the room (' + e.type + ').'); leaveRoom(true);
    });
    peer.on('disconnected', () => { if (NET.peer === peer) { try { peer.reconnect(); } catch (e) { /* closed */ } } });
  }

  function hostAccept(conn) {
    conn.on('data', d => hostMsg(conn, d));
    conn.on('close', () => { if (conn.__id !== undefined) dropPlayer(conn.__id); });
  }

  function hostMsg(conn, d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'hello') {
      if (conn.__id !== undefined) return;
      const refuse = reason => { netSend(conn, { t: 'reject', reason }); setTimeout(() => { try { conn.close(); } catch (e) { /* closed */ } }, 400); };
      if (NET.raceActive && race.phase !== 'menu') return refuse('A race is already running. Try again when it is over.');
      if (NET.roster.length >= MAX_ROOM) return refuse('The room is full (' + MAX_ROOM + ' players).');
      const id = NET.nextId++, used = new Set(NET.roster.map(p => p.slot));
      let slot = 0; while (used.has(slot)) slot++;
      conn.__id = id; NET.conns[id] = conn;
      NET.roster.push({ id, name: cleanName(d.name), car: validCar(d.car), slot });
      netSend(conn, { t: 'welcome', id, slot });
      broadcastLobby();
      return;
    }
    if (conn.__id === undefined) return;
    if (d.t === 'car') { const p = NET.roster.find(r => r.id === conn.__id); if (p) { p.car = validCar(d.car); broadcastLobby(); } }
    else if (d.t === 'ready') { NET.ready.add(conn.__id); checkReady(); }
    else if (d.t === 's') { const st = cleanState(d); if (st) { st.id = conn.__id; netBroadcast(st, conn.__id); onRemoteState(st.id, st); } }
  }

  function dropPlayer(id) {
    delete NET.conns[id];
    NET.roster = NET.roster.filter(p => p.id !== id);
    netBroadcast({ t: 'bye', id });
    removeRemote(id);
    broadcastLobby();
    if (NET.raceActive) checkReady();
  }

  function broadcastLobby() {
    if (!NET.isHost) return;
    netBroadcast({ t: 'lobby', roster: NET.roster, track: sel.track, laps: sel.laps });
    renderRoom();
  }

  // starting is in two steps so nobody is left behind: everyone loads the track and cars and says "ready", then the host says "go"
  function hostStartRace() {
    if (!NET.isHost || loading || race.phase !== 'menu') return;
    NET.raceActive = true; NET.ready = new Set(); NET.goSent = false; // the host counts as ready only once its own track and cars have loaded
    const msg = { t: 'start', roster: NET.roster, track: sel.track, laps: sel.laps };
    netBroadcast(msg);
    onStart(msg);
    clearTimeout(NET.goTimer); NET.goTimer = setTimeout(sendGo, 10000);
  }
  function checkReady() { if (NET.isHost && NET.raceActive && !NET.goSent && NET.roster.every(p => NET.ready.has(p.id))) sendGo(); }
  function sendGo() { if (NET.goSent) return; NET.goSent = true; clearTimeout(NET.goTimer); netBroadcast({ t: 'go' }); race.hold = false; }

  // ---- guest side
  function joinRoom(code) {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (code.length < 5) { netStatus('Enter the 5-character room code.'); return; }
    if (!ensurePeerLib() || NET.peer) return;
    readName();
    NET.isHost = false; NET.code = code; NET.conns = {}; NET.roster = [];
    netStatus('Connecting to room ' + code + '...');
    const peer = new Peer();
    NET.peer = peer; renderRoom();
    peer.on('open', () => {
      const conn = peer.connect('nicerace-' + code, { reliable: true });
      NET.hostConn = conn;
      const giveUp = setTimeout(() => { if (NET.peer === peer && !conn.open) { netStatus('Could not reach room ' + code + '. Check the code, or try another network.'); leaveRoom(true); } }, 15000);
      conn.on('open', () => { clearTimeout(giveUp); netSend(conn, { t: 'hello', name: NET.name, car: sel.car1 }); startNetTimer(); });
      conn.on('data', clientMsg);
      conn.on('close', () => { if (NET.peer === peer) { netStatus('The host left the room.'); leaveRoom(true); } });
    });
    peer.on('error', e => {
      if (NET.peer !== peer) return;
      if (e.type === 'peer-unavailable') { netStatus('Room ' + code + ' was not found. Check the code.'); leaveRoom(true); }
      else if (!NET.hostConn || !NET.hostConn.open) { netStatus('Connection problem (' + e.type + ').'); leaveRoom(true); }
    });
  }

  function clientMsg(d) {
    if (!d || typeof d !== 'object') return;
    switch (d.t) {
      case 'welcome':
        NET.myId = Math.max(0, Math.floor(Number(d.id) || 0)); NET.mySlot = Math.max(0, Math.min(MAX_ROOM - 1, Math.floor(Number(d.slot) || 0)));
        netStatus('Joined room ' + NET.code + '. Waiting for the host to start.');
        recolourLocalCar(NET.myId);
        break;
      case 'lobby': {
        NET.roster = Array.isArray(d.roster) ? d.roster.slice(0, MAX_ROOM).map(cleanEntry) : [];
        const me = NET.roster.find(p => p.id === NET.myId); if (me) NET.mySlot = me.slot;
        if (typeof d.track === 'string' && TRACKS[d.track] && d.track !== sel.track) { sel.track = d.track; applySelection(); }
        if ([1, 3, 5].includes(d.laps)) { sel.laps = d.laps; if (byId('lapsSelect')) byId('lapsSelect').value = String(d.laps); }
        renderRoom();
        break;
      }
      case 'start': onStart(d); break;
      case 'go': race.hold = false; break;
      case 's': { const st = cleanState(d); if (st && isNum(d.id)) onRemoteState(d.id, st); break; }
      case 'bye': removeRemote(d.id); break;
      case 'reject': netStatus(String(d.reason || 'Could not join the room.').slice(0, 120)); leaveRoom(true); break;
    }
  }

  function onOwnCarChanged() {
    if (mode !== 3 || !NET.peer) return;
    if (NET.isHost) { const me = NET.roster.find(p => p.id === 0); if (me) me.car = sel.car1; broadcastLobby(); }
    else netSend(NET.hostConn, { t: 'car', car: sel.car1 });
  }

  function leaveRoom(keepStatus) {
    const peer = NET.peer; NET.peer = null;
    clearInterval(NET.timer); NET.timer = null; clearTimeout(NET.goTimer); clearTimeout(NET.holdTimer);
    try { Object.values(NET.conns).forEach(c => c.close()); if (NET.hostConn) NET.hostConn.close(); if (peer) peer.destroy(); } catch (e) { /* already closed */ }
    NET.conns = {}; NET.hostConn = null; NET.roster = []; NET.isHost = false; NET.code = ''; NET.raceActive = false; NET.myId = 0; NET.mySlot = 0;
    clearRemotes();
    players[0].color = PALETTE[0]; currentCars = [null, null];
    if (!keepStatus) netStatus('');
    if (mode === 3 && race.phase !== 'menu') showMenu(); else applySelection();
    renderRoom();
  }

  // the player left the race (or the room ended): back to the lobby, but still in the room
  function leaveOnlineRace() {
    clearRemotes();
    clearTimeout(NET.holdTimer);
    if (NET.isHost) NET.raceActive = false;
  }

  // ---- the race
  async function onStart(d) {
    NET.roster = (d.roster || []).slice(0, MAX_ROOM).map(cleanEntry);
    const me = NET.roster.find(p => p.id === NET.myId); if (me) NET.mySlot = me.slot;
    if (typeof d.track === 'string' && TRACKS[d.track]) sel.track = d.track;
    if ([1, 3, 5].includes(d.laps)) sel.laps = d.laps;
    NET.raceActive = true; sel.mode = 3; mode = 3;
    clearRemotes();
    await applySelection();
    for (const p of NET.roster) if (p.id !== NET.myId) await addRemote(p);
    startRace(); // puts me on my own grid slot and starts the countdown
    race.hold = true; // stays at "get ready" until the host says go
    if (NET.isHost) { NET.ready.add(0); checkReady(); } else netSend(NET.hostConn, { t: 'ready' });
    clearTimeout(NET.holdTimer); NET.holdTimer = setTimeout(() => { race.hold = false; }, 15000);
  }

  function makeLabel(text, color) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    const c = cv.getContext('2d');
    c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(0, 8, 256, 48);
    c.fillStyle = color; c.fillRect(0, 8, 8, 48);
    c.fillStyle = '#fff'; c.font = 'bold 30px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 134, 33);
    const tex = new THREE.CanvasTexture(cv);
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, fog: false }));
    sp.scale.set(4.2, 1.05, 1);
    return sp;
  }

  async function addRemote(p) {
    const color = colorOf(p.id), car = await makeCar(p.car, 0, color);
    placeOnGrid(car.obj, p.slot); scene.add(car.obj);
    const label = makeLabel(p.name, color); label.position.set(0, 3.0, 0); car.obj.add(label);
    remotes[p.id] = { id: p.id, name: p.name, color, car, tgt: null, lap: 0, cp: 3, sc: 0, fin: null, label };
  }

  function removeRemote(id) {
    const r = remotes[id]; if (!r) return;
    scene.remove(r.car.obj); disposeCar(r.car.obj);
    if (r.label.material.map) r.label.material.map.dispose();
    r.label.material.dispose();
    delete remotes[id];
  }
  function clearRemotes() { Object.keys(remotes).forEach(id => removeRemote(id)); }

  // what a player sends about their car, about 20 times a second
  function netTick() {
    if (mode !== 3 || !NET.peer || !['countdown', 'racing', 'finished'].includes(race.phase)) return;
    const p = players[0]; if (!p.car || !p.race) return;
    const o = p.car.obj, r = p.race, q = v => Math.round(v * 100) / 100;
    const msg = { t: 's', x: q(o.position.x), z: q(o.position.z), ry: q(o.rotation.y), sp: q(p.state.speed), st: q(p.car.visSteer || 0), lap: r.lap, cp: r.cp, sc: Math.round(score(p)), fin: r.finish };
    if (NET.isHost) { msg.id = 0; netBroadcast(msg); } else netSend(NET.hostConn, msg);
  }

  // everything that comes from another computer is checked before it is used
  function cleanState(d) {
    if (!isNum(d.x) || !isNum(d.z) || !isNum(d.ry) || !isNum(d.sp)) return null;
    const lim = WORLD_SIZE;
    return {
      t: 's', x: Math.max(-lim, Math.min(lim, d.x)), z: Math.max(-lim, Math.min(lim, d.z)), ry: d.ry, sp: Math.max(-200, Math.min(200, d.sp)),
      st: isNum(d.st) ? Math.max(-1, Math.min(1, d.st)) : 0, lap: isNum(d.lap) ? Math.max(0, Math.min(99, Math.floor(d.lap))) : 0,
      cp: isNum(d.cp) ? Math.max(0, Math.min(3, Math.floor(d.cp))) : 0, sc: isNum(d.sc) ? d.sc : 0, fin: isNum(d.fin) ? d.fin : null
    };
  }

  function onRemoteState(id, d) {
    const r = remotes[id]; if (!r) return;
    const first = !r.tgt;
    r.tgt = { x: d.x, z: d.z, ry: d.ry, sp: d.sp, st: d.st, at: performance.now() };
    r.lap = d.lap; r.cp = d.cp; r.sc = d.sc; r.fin = d.fin;
    if (first) { r.car.obj.position.set(d.x, 0, d.z); r.car.obj.rotation.y = d.ry; }
    if (race.phase === 'finished' && mode === 3) renderOnlineResults();
  }

  // glide each remote car toward where its player says it is, carrying on at their speed between updates
  function updateRemotes(dt) {
    const now = performance.now(), k = 1 - Math.exp(-14 * dt);
    Object.values(remotes).forEach(r => {
      const t = r.tgt, o = r.car.obj; if (!t) return;
      const age = Math.min(0.25, (now - t.at) / 1000);
      const px = t.x + Math.sin(t.ry) * t.sp * age, pz = t.z + Math.cos(t.ry) * t.sp * age;
      if (Math.hypot(px - o.position.x, pz - o.position.z) > 25) o.position.set(px, 0, pz);
      else { o.position.x += (px - o.position.x) * k; o.position.z += (pz - o.position.z) * k; }
      let dy = t.ry - o.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); o.rotation.y += dy * k;
      const step = Math.sign(t.sp) * Math.min(Math.abs(t.sp) * dt, MAX_WHEEL_STEP * 0.5);
      r.car.wheels.forEach(w => { w.spin.rotation.x = (w.spin.rotation.x + step / w.r) % (Math.PI * 2); if (w.steer) w.steer.rotation.y = t.st * 0.6; });
    });
  }

  // other players' cars are solid for mine
  function collideRemotes() {
    const c = players[0].car; if (!c) return;
    Object.values(remotes).forEach(r => {
      const dx = c.obj.position.x - r.car.obj.position.x, dz = c.obj.position.z - r.car.obj.position.z, d = Math.hypot(dx, dz), min = 2.6;
      if (d >= min || d < 0.001) return;
      c.obj.position.x += dx / d * (min - d); c.obj.position.z += dz / d * (min - d);
      players[0].state.speed *= 0.995;
    });
  }

  function myRank() { const mine = score(players[0]); let rank = 1; Object.values(remotes).forEach(r => { if (r.sc > mine) rank++; }); return rank; }

  // the edges of the view darken near top speed (style.css .hud uses --fast)
  function speedShade(h, pace) {
    const f = Math.max(0, Math.min(1, (pace - 0.7) / 0.3)).toFixed(2);
    if (h.fast !== f) { h.fast = f; h.el.style.setProperty('--fast', f); }
  }

  function updateHudOnline() {
    const h = hud[0], p = players[0], r = p.race;
    if (h && r) {
      const kmh = Math.abs(p.state.speed) * 3.6, total = 1 + Object.keys(remotes).length, rank = myRank();
      h.place.textContent = ordinal(rank) + (total > 1 ? ' / ' + total : '');
      h.lap.textContent = 'Lap ' + Math.max(1, r.lap) + '/' + laps;
      h.time.textContent = 'Time ' + fmt(r.finish != null ? r.finish : race.time);
      h.best.textContent = 'Best lap ' + fmt(r.best);
      h.kmh.textContent = Math.round(kmh);
      h.bar.style.width = Math.min(100, kmh / (p.state.baseMaxSpeed * 3.6) * 100) + '%';
      speedShade(h, kmh / (p.state.baseMaxSpeed * 3.6));
      h.msg.textContent = r.finish != null ? 'Finished ' + ordinal(rank) : r.wrongWay ? 'Wrong way' : (race.phase === 'racing' && !p.state.onTrack) ? 'Off track' : '';
    }
    if (countdownEl) countdownEl.textContent = race.phase === 'countdown' ? (race.hold ? 'Get ready' : String(Math.ceil(race.countdown))) : (race.phase === 'racing' && race.time < 1) ? 'GO!' : '';
  }

  // results: finished players by time, then the rest by how far they have got; it refreshes as the others finish
  function renderOnlineResults() {
    const rows = [{ me: true, name: NET.name || 'You', fin: players[0].race.finish, sc: score(players[0]) }];
    Object.values(remotes).forEach(r => rows.push({ me: false, name: r.name, fin: r.fin, sc: r.sc }));
    rows.sort((a, b) => (a.fin != null && b.fin != null) ? a.fin - b.fin : a.fin != null ? -1 : b.fin != null ? 1 : b.sc - a.sc);
    const place = rows.findIndex(r => r.me) + 1;
    showOverlay(place === 1 ? 'You win!' : 'You finished ' + ordinal(place),
      rows.map((r, i) => (i + 1) + '. ' + (r.me ? '<b>' : '') + esc(r.name) + (r.me ? '</b>' : '') + ' &nbsp; ' + (r.fin != null ? fmt(r.fin) : 'still racing')).join('<br>'));
  }

  function initOnlineMenu() {
    const name = byId('nameInput');
    if (name) { let saved = ''; try { saved = localStorage.getItem('nice.name') || ''; } catch (e) { /* storage blocked */ } name.value = saved || 'Player' + (100 + Math.floor(Math.random() * 900)); }
    const click = (id, fn) => { const el = byId(id); if (el) el.addEventListener('click', e => { e.currentTarget.blur(); fn(); }); };
    click('createRoomBtn', () => createRoom());
    click('joinRoomBtn', () => joinRoom(byId('roomInput').value));
    click('leaveRoomBtn', () => leaveRoom());
    click('copyLinkBtn', () => {
      const el = byId('roomLink'); if (!el) return;
      const done = () => netStatus('Invite link copied.');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(el.value).then(done, () => { el.select(); document.execCommand('copy'); done(); });
      else { el.select(); document.execCommand('copy'); done(); }
    });
    const room = byId('roomInput');
    if (room) room.addEventListener('keydown', e => { if (e.key === 'Enter') joinRoom(room.value); });
  }

  // an invite link (?room=CODE) opens the game in online mode and joins that room
  function joinFromLink() {
    const m = /[?&]room=([A-Za-z0-9]{5})/.exec(location.search); if (!m) return;
    sel.mode = 3; refreshMenuLabels(); applySelection();
    if (byId('roomInput')) byId('roomInput').value = m[1].toUpperCase();
    setTimeout(() => joinRoom(m[1]), 400);
  }

  // ---------------------------------------------------------------------------
  // Tilt steering: turn the phone like a steering wheel
  // ---------------------------------------------------------------------------
  const tilt = { on: false, angle: null, zero: null, steer: 0, gotEvent: false };
  let toastTimer = null;
  function toast(text) {
    const el = byId('toast'); if (!el) return;
    el.textContent = text; el.style.display = 'block';
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.style.display = 'none'; }, 3200);
  }

  // How far the phone is turned clockwise, in degrees (positive = steer right), from the sensor's beta and gamma angles.
  // The direction of "up" is worked out in the phone's own frame, then read off in screen terms for the current rotation of
  // the screen, so it works in portrait and landscape, and when the phone is held upright where the angles themselves jump.
  function tiltDegrees(beta, gamma, screenAngle) {
    const b = beta * Math.PI / 180, g = gamma * Math.PI / 180;
    const ux = -Math.sin(g) * Math.cos(b), uy = Math.sin(b);
    let sx, sy; // up, as seen on the screen: sx to the right, sy upward
    switch (((Math.round(screenAngle) % 360) + 360) % 360) {
      case 90: sx = -uy; sy = ux; break;
      case 180: sx = -ux; sy = -uy; break;
      case 270: sx = uy; sy = -ux; break;
      default: sx = ux; sy = uy;
    }
    if (Math.hypot(sx, sy) < 0.25) return null; // lying nearly flat: no usable tilt
    return Math.atan2(-sx, sy) * 180 / Math.PI;
  }

  function onTilt(e) {
    if (e.beta == null || e.gamma == null) return;
    tilt.gotEvent = true;
    const rot = (screen.orientation && typeof screen.orientation.angle === 'number') ? screen.orientation.angle : (window.orientation || 0);
    const a = tiltDegrees(e.beta, e.gamma, rot);
    tilt.angle = a;
    if (a !== null && tilt.zero === null) tilt.zero = a; // however the phone is held when it starts counts as straight ahead
  }

  function setTilt(on) {
    tilt.on = on; tilt.zero = null; tilt.steer = 0; tilt.angle = null; tilt.gotEvent = false;
    document.body.classList.toggle('tilt', on);
    const b = byId('tTilt'); if (b) b.classList.toggle('down', on);
    window.removeEventListener('deviceorientation', onTilt);
    if (!on) { delete controls.steer; return; }
    window.addEventListener('deviceorientation', onTilt);
    setTimeout(() => { if (tilt.on && !tilt.gotEvent) { toast('No motion sensor found on this device.'); setTilt(false); } }, 2500);
  }

  // has to run from a tap: iPhones ask for permission before they share motion data
  function toggleTilt() {
    if (tilt.on) { setTilt(false); return; }
    const DOE = window.DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') {
      DOE.requestPermission().then(r => { if (r === 'granted') { setTilt(true); toast('Tilt on: hold the phone how you like, it counts as straight.'); } else toast('Motion access was refused. Allow it in the browser settings to steer by tilting.'); })
        .catch(() => toast(location.protocol === 'https:' ? 'Could not ask for motion access: tap TILT again.' : 'Could not ask for motion access (it needs https).'));
    } else { setTilt(true); toast('Tilt on: hold the phone how you like, it counts as straight.'); }
  }

  // each frame: turn the tilt into steering (a small dead zone, full lock at about 28 degrees)
  function applyTilt() {
    if (!tilt.on) return;
    if (tilt.angle === null || tilt.zero === null) tilt.steer = 0;
    else {
      let d = tilt.angle - tilt.zero; d = ((d + 540) % 360) - 180;
      tilt.steer = Math.sign(d) * Math.max(0, Math.min(1, (Math.abs(d) - 3) / 25));
    }
    controls.steer = -tilt.steer; // the game counts steering left as positive
    const dot = byId('tiltDot'); if (dot) dot.style.left = (50 + 50 * tilt.steer) + '%';
  }

  // ---------------------------------------------------------------------------
  // Touch controls (phones and tablets)
  // ---------------------------------------------------------------------------
  function initTouch() {
    const touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || /[?&]touch=1/.test(location.search);
    document.body.classList.toggle('touch', !!touch);
    document.querySelectorAll('#touch [data-k]').forEach(btn => {
      const key = btn.dataset.k;
      const press = on => { controls[key] = on; btn.classList.toggle('down', on); };
      btn.addEventListener('pointerdown', e => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch (x) { /* not supported */ } press(true); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => btn.addEventListener(ev, () => press(false)));
      btn.addEventListener('contextmenu', e => e.preventDefault());
    });
    const tap = (id, fn) => { const el = byId(id); if (el) el.addEventListener('pointerdown', e => { e.preventDefault(); fn(); }); };
    tap('tPause', togglePause);
    const tb = byId('tTilt'); if (tb) tb.addEventListener('click', toggleTilt); // a full tap: iPhones only ask for motion access from one, not from a finger going down
    tap('tCenter', () => { if (tilt.angle !== null) { tilt.zero = tilt.angle; toast('Straight ahead set.'); } });
    tap('tReset', () => respawn(players[0]));
    const fs = byId('fsBtn');
    if (fs) fs.addEventListener('click', () => {
      const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (document.fullscreenElement) { document.exitFullscreen && document.exitFullscreen(); return; }
      if (req) Promise.resolve(req.call(el)).then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* not supported */ } }).catch(() => {});
    });
  }

  // ---------------------------------------------------------------------------
  // Main loop and public API
  // ---------------------------------------------------------------------------
  // restart the race with both cars on the grid
  function resetCar() { startRace(); }

  // debug helper: center camera on car
  function focusCameraOnCar() { updateCamera(players[0], 1); }

  // Simulation helper: run a headless control sequence for player 1 and log results (run from browser console)
  // sequence: array of {t: time in seconds, controls: {forward,backward,left,right}} changes applied at given times
  window._CAR_DEMO.simulate = function(sequence, totalTime = 5, dt = 0.02) {
    const c = window._CAR_DEMO.car; if (!c) { console.warn('no car'); return; }
    resetCar();
    let time = 0; let idx = 0;
    const seq = sequence.slice().sort((a,b)=>a.t-b.t);
    while (time < totalTime) {
      while (idx < seq.length && seq[idx].t <= time) {
        const s = seq[idx++];
        Object.assign(controls, IDLE);
        Object.assign(controls, s.controls || {});
      }
      updateCar(dt);
      time += dt;
    }
    Object.assign(controls, IDLE);
    console.log('simulate done. pos=', c.obj.position, 'speed=', carState.speed, 'onTrack=', carState.onTrack);
  };

  // set the menu choices, apply them and start the race. opts: { mode, career, track, car1, car2, laps }
  async function start(opts = {}) {
    if (opts.mode) sel.mode = opts.mode;
    if (opts.mode || opts.career || opts.car1 || opts.car2) setCareer(!!opts.career);
    if (opts.track && TRACKS[opts.track]) sel.track = opts.track;
    if (opts.car1 && CARS[opts.car1]) sel.car1 = opts.car1;
    if (opts.car2 && CARS[opts.car2]) sel.car2 = opts.car2;
    if (opts.laps) sel.laps = opts.laps;
    refreshMenuLabels();
    await applySelection();
    startRace();
  }

  // measures every track: length, tightest bend, closest approach of distant parts (should be well over the track width)
  function checkTracks() {
    const out = {};
    for (const [k, def] of Object.entries(TRACKS)) {
      const s = samplePath(def), n = s.pts.length;
      let minR = Infinity, clear = Infinity;
      for (let i = 0; i < n; i++) {
        minR = Math.min(minR, 1 / s.kappa[i]);
        for (let j = i + Math.ceil(60 / s.ds); j < n - Math.ceil(60 / s.ds); j++) clear = Math.min(clear, s.pts[i].distanceTo(s.pts[j]));
      }
      let ext = 0; s.pts.forEach(p => { ext = Math.max(ext, Math.abs(p.x), Math.abs(p.z)); });
      out[k] = { length: Math.round(s.length), samples: n, minRadius: +minR.toFixed(1), clearance: +clear.toFixed(1), needClearance: def.halfWidth * 2 + 12, extent: Math.round(ext), slowest: Math.round(Math.min(...s.vmax) * 3.6) + ' km/h' };
    }
    return out;
  }

  function init() {
    container = document.getElementById('canvas-container'); if (!container) { console.error('Missing canvas container'); return; }
    clock = new THREE.Clock();
    createScene(); createCamera(); createRenderer(); createLights(); createGround(); createSky(); createPuffs(); initHud();
    buildTrack(sel.track);
    initMenu();
    initTouch();
    initAccounts();

    window.addEventListener('resize', onWindowResize);
    window.addEventListener('keydown', keyDown); window.addEventListener('keyup', keyUp);
    window._CAR_DEMO.scene = scene; window._CAR_DEMO.camera = camera; window._CAR_DEMO.renderer = renderer;
    showMenu();
    applySelection();
    animate();
    joinFromLink();
  }

  function onWindowResize() {
    const w = Math.max(1, container.clientWidth || window.innerWidth || 1);
    const h = Math.max(1, container.clientHeight || window.innerHeight || 1);
    camera.aspect = (singleView() ? w : w / 2) / h;
    camera.updateProjectionMatrix();
    camera2.aspect = (w / 2) / h;
    camera2.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  function renderSplitScreen() {
    const width = Math.max(1, container.clientWidth || window.innerWidth || 1);
    const height = Math.max(1, container.clientHeight || window.innerHeight || 1);
    if (singleView()) {
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, width, height);
      aimView(players[0]);
      renderer.render(scene, camera);
      return;
    }
    const halfWidth = Math.floor(width / 2);
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, halfWidth, height);
    renderer.setScissor(0, 0, halfWidth, height);
    aimView(players[0]);
    renderer.render(scene, camera);
    renderer.setViewport(halfWidth, 0, width - halfWidth, height);
    renderer.setScissor(halfWidth, 0, width - halfWidth, height);
    aimView(players[1]);
    renderer.render(scene, camera2);
    renderer.setScissorTest(false);
  }

  function step(dt) {
    if (race.phase === 'menu') { updateMenuCamera(dt); return; }
    if (race.paused) return;
    const act = activePlayers();
    if (race.phase === 'countdown') {
      if (!act.every(p => p.car)) return;
      if (race.hold) return; // online: waiting until every player has loaded the track and cars
      race.countdown -= dt;
      if (race.countdown <= 0) setPhase('racing');
      act.forEach(p => updateCamera(p, dt));
      return;
    }
    if (!act.every(p => p.car)) return; // a car model is still loading
    if (race.phase === 'racing') race.time += dt;
    if (mode === 1 && race.phase === 'racing') aiDrive(players[1], dt);
    act.forEach(p => { updateCar(dt, p); if (p.car) { emitPuffs(p, dt); laySkids(p); } });
    updatePuffs(dt);
    if (mode === 3) collideRemotes(); else collideCars();
    if (race.phase !== 'racing') return;
    act.forEach(updateProgress);
    if (mode === 3) { // online: you are done when you cross the line; the results list fills in as the others finish
      if (players[0].race.finish != null) { race.phase = 'finished'; renderOnlineResults(); }
      return;
    }
    // against the computer the race ends when you finish; with two players, when both have
    const done = mode === 1 ? players[0].race.finish != null : players.every(p => p.race.finish != null);
    if (done) {
      race.phase = 'finished';
      const order = players.map((p, i) => ({ i, r: p.race })).sort((a, b) => (a.r.finish ?? Infinity) - (b.r.finish ?? Infinity));
      const title = mode === 1 ? (order[0].i === 0 ? 'You win!' : 'Computer wins') : 'Player ' + (order[0].i + 1) + ' wins';
      showOverlay(title, order.map((o, k) => (k + 1) + '. ' + nameOf(o.i) + ' &nbsp; ' +
        (o.r.finish != null ? fmt(o.r.finish) + ' &nbsp; (best lap ' + fmt(o.r.best) + ')' : 'still racing')).join('<br>') + (inCareer() ? payCareer(order[0].i === 0) : ''));
    }
  }

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    if (flags.length) waveFlags(performance.now() / 1000);
    if (seaMap && trackGroup && seaMap.image) { seaMap.offset.x += dt * 0.004; seaMap.offset.y += dt * 0.0025; }
    try { applyTilt(); step(dt); if (mode === 3) updateRemotes(dt); updateHud(); drawMinimap(); updateSound(); } catch (e) { console.error(e); }
    renderSplitScreen();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  // export API
  Object.assign(window._CAR_DEMO, {
    update: updateCar, state: carState, reset: resetCar, step, race, players, ai: AI, tracks: TRACKS, cars: CARS, sel, sound, career: { state: career, ladder: LADDER, priceOf, rivalCar },
    start, checkTracks, showMenu, obstacles: () => obstacles, touch: { tilt, tiltDegrees, toggleTilt, setTilt, applyTilt },
    net: { NET, remotes, createRoom, joinRoom, leaveRoom, hostStartRace, tick: () => netTick(), updateRemotes: dt => updateRemotes(dt) },
    track: () => ({ points: trackPts, tangents: trackTan, halfWidth: trackHalfWidth, laps, vmax: trackVmax, ds: trackDs }),
    setMode: m => { sel.mode = m; setCareer(false); refreshMenuLabels(); startRace(); },
    // load one model for both cars (kept for the test scripts)
    loadModel: async name => { await start({ car1: name, car2: name }); },
    focus: function() { try { focusCameraOnCar(); } catch(e) { console.warn(e); } }
  });
})();
