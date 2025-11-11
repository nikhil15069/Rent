/* =======================================================
   Find Home – Landing + Auth + Dashboards (file:// friendly)
   - Stacked Login/Signup fields
   - Smooth nav to Homes / Our Aim
   - Owner listings with Address
   - Renter search (required filters; vacant only)
   ======================================================= */

// Storage keys
const LS_USERS   = 'fh_users_v4';
const LS_SESSION = 'fh_session_v4';
const LS_LIST    = 'fh_listings_v4';

// Helpers
const $ = (id) => document.getElementById(id);
const show = (el, yes = true) => (el.style.display = yes ? '' : 'none');
const setHTML = (el, html) => (el.innerHTML = html);
const now = () => Date.now();
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;

const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));

// ID + hash (no WebCrypto needed)
function makeId(){
  if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'id-' + Math.random().toString(36).slice(2) + '-' + Date.now().toString(36);
}
// NOT secure — demo only
function hashLite(str){
  let h1 = 0x811c9dc5, h2 = 0x811c9dc5;
  for (let i=0; i<str.length; i++){
    const c = str.charCodeAt(i);
    h1 ^= c; h1 = (h1 * 16777619) >>> 0;
    h2 += c + (h2<<1) + (h2<<4) + (h2<<7) + (h2<<8) + (h2<<24);
    h2 >>>= 0;
  }
  return (h1.toString(16)+h2.toString(16)).padEnd(16,'0');
}

// Alerts
function flash(el, msg, type='danger'){
  if(!msg){ el.style.display='none'; el.textContent=''; el.className='notice'; return; }
  el.className = `notice ${type === 'ok' || type==='success' ? 'success' : 'danger'}`;
  el.textContent = msg;
  el.style.display = 'block';
}

// Storage helpers
const users = () => load(LS_USERS, []);
const saveUsers = (u) => save(LS_USERS, u);
const listings = () => load(LS_LIST, []);
const saveListings = (l) => save(LS_LIST, l);

const uniqueEmail = (email) => !users().some(u => u.email.toLowerCase() === email.toLowerCase());
const getUser = (email) => users().find(u => u.email.toLowerCase() === email.toLowerCase());
function upsertUser(user){
  const all = users();
  const i = all.findIndex(u => u.email.toLowerCase() === user.email.toLowerCase());
  if (i>=0) all[i] = user; else all.push(user);
  saveUsers(all);
}

/* ---------- Landing/Auth toggle ---------- */
function showLanding(){
  show($('landing'), true);
  show($('auth-card'), false);
  document.getElementById('viewport').classList.remove('center');
}
function showAuth(mode='login'){
  show($('landing'), false);
  show($('auth-card'), true);
  document.getElementById('viewport').classList.add('center'); // center the auth panel
  window.scrollTo({top:0, behavior:'smooth'});
  switchMode(mode);
}
function switchMode(mode){
  const isSignup = mode === 'signup';
  show($('signupForm'), isSignup);
  show($('loginForm'), !isSignup);
  $('title').textContent = isSignup ? 'Create your Find Home account' : 'Welcome back';
  $('subtitle').textContent = isSignup
    ? 'Sign up as a Renter or an Owner. Your email must be unique.'
    : 'Login with your email & password.';
  $('switchText').textContent = isSignup ? 'Already have an account?' : 'No account?';
}

/* ---------- Smooth scroll for Homes / Our Aim ---------- */
function bindSmoothNav(){
  const scrollToId = (id) => {
    const el = document.querySelector(id);
    if(!el) return;
    showLanding(); // ensure landing is visible
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const add = (id, target) => {
    const el = $(id); if(!el) return;
    el.addEventListener('click', (e)=>{ e.preventDefault(); scrollToId(target); });
  };
  add('navHomes', '#gallery');
  add('navAim', '#about');
}

/* ---------- Header/CTA buttons ---------- */
function bindLandingNav(){
  const toSignup = () => showAuth('signup');
  const toLogin  = () => showAuth('login');

  ['ctaSignup','navSignup'].forEach(id => { const el=$(id); if(el) el.onclick = toSignup; });
  ['ctaLogin','navLogin'].forEach(id  => { const el=$(id); if(el) el.onclick = toLogin; });

  // in-auth switches
  $('toLogin').addEventListener('click', ()=>switchMode('login'));
  $('toSignup').addEventListener('click', ()=>switchMode('signup'));
}

/* ---------- Signup ---------- */
$('signupForm').addEventListener('submit', (e)=>{
  e.preventDefault();
  const name = $('su_name').value.trim();
  const email = $('su_email').value.trim();
  const role = $('su_role').value;
  const pw   = $('su_password').value;
  const pw2  = $('su_confirm').value;

  if(!name) return flash($('su_err'), 'Please enter your full name.');
  if(!emailRegex.test(email)) return flash($('su_err'), 'Please enter a valid email address.');
  if(!uniqueEmail(email)) return flash($('su_err'), 'This email is already registered.');
  if(pw.length < 8) return flash($('su_err'), 'Password must be at least 8 characters.');
  if(pw !== pw2) return flash($('su_err'), 'Passwords do not match.');

  const passHash = hashLite(pw);
  upsertUser({ name, email, role, passHash, createdAt: now() });

  flash($('su_ok'), 'Signup successful! You can log in now.', 'ok');
  $('signupForm').reset();
  setTimeout(()=>switchMode('login'), 600);
});

/* ---------- Login ---------- */
$('loginForm').addEventListener('submit', (e)=>{
  e.preventDefault();
  const email = $('li_email').value.trim();
  const pw    = $('li_password').value;

  if(!emailRegex.test(email)) return flash($('li_err'), 'Enter a valid email.');
  const user = getUser(email);
  if(!user) return flash($('li_err'), 'No account found with that email.');

  const passHash = hashLite(pw);
  if(user.passHash !== passHash) return flash($('li_err'), 'Incorrect password.');

  save(LS_SESSION, { email: user.email, at: now() });
  flash($('li_ok'), 'Login successful! Redirecting…', 'ok');
  setTimeout(()=>bootDashboard(), 400);
});

/* ---------- Boot ---------- */
(function init(){
  const y = $('year'); if(y) y.textContent = new Date().getFullYear();

  const session = load(LS_SESSION, null);
  if(session){ bootDashboard(); return; }

  showLanding();
  bindLandingNav();
  bindSmoothNav();
})();

/* =======================
   OWNER DASHBOARD
   ======================= */
function bootDashboard(){
  const session = load(LS_SESSION, null);
  if(!session) return showLanding();

  const user = getUser(session.email) || {};
  show($('landing'), false); show($('auth-card'), true);
  document.getElementById('viewport').classList.remove('center'); // dashboards use normal layout

  if(user.role === 'owner') renderOwner(user);
  else renderRenter(user);
}

function renderOwner(user){
  setHTML($('auth-card'), `
    <div class="header-row" style="display:flex;align-items:center;justify-content:space-between">
      <div>
        <h2>Hi, ${user.name.split(' ')[0]}! ✨</h2>
        <div class="meta">Owner · <code>${user.email}</code></div>
      </div>
      <div class="actions">
        <button class="btn primary" id="btnLogout">Logout</button>
      </div>
    </div>

    <div class="section">
      <div class="tag">Create Listing</div>
      <div class="form-row" style="margin-top:10px">
        <div class="field"><label>House Type</label>
          <select id="l_type">
            <option>Apartment</option><option>Independent House</option>
            <option>Villa</option><option>Studio</option><option>PG/Hostel</option>
          </select>
        </div>
        <div class="field"><label>Bedrooms</label><input id="l_bed" type="number" min="0" value="2"></div>
        <div class="field"><label>Bathrooms</label><input id="l_bath" type="number" min="0" value="1"></div>
        <div class="field"><label>Kitchens</label><input id="l_kitchen" type="number" min="0" value="1"></div>

        <div class="field"><label>Giving for</label>
          <select id="l_for"><option>Family</option><option>Bachelors</option><option>Students</option></select>
        </div>
        <div class="field"><label>Monthly Rent (₹)</label><input id="l_rent" type="number" min="0" placeholder="15000"></div>

        <!-- Address block -->
        <div class="field" style="grid-column:1/-1"><label>Address (Door/Street)</label>
          <input id="l_address" placeholder="Flat 301, Maple Residency, Road No. 10">
        </div>
        <div class="field"><label>Area / Locality</label><input id="l_area" placeholder="Madhapur"></div>
        <div class="field"><label>City</label><input id="l_city" placeholder="Hyderabad"></div>
        <div class="field"><label>State</label><input id="l_state" placeholder="Telangana"></div>

        <div class="field"><label>Status</label>
          <select id="l_status"><option>Vacant</option><option>Occupied</option></select>
        </div>

        <div class="field" style="grid-column:1/-1">
          <label>Description</label>
          <textarea id="l_desc" placeholder="Highlights, nearby landmarks..."></textarea>
        </div>
      </div>
      <div id="owner_msg" class="notice" style="display:none"></div>
      <div class="actions" style="margin-top:10px">
        <button class="btn primary" id="btnSaveListing">Save listing</button>
        <button class="btn" id="btnClearForm">Clear</button>
      </div>
    </div>

    <div class="section">
      <div class="tag">Your Listings</div>
      <div class="cards" id="owner_list"></div>
    </div>
  `);

  $('btnLogout').addEventListener('click', ()=>{ localStorage.removeItem(LS_SESSION); location.reload(); });
  $('btnClearForm').addEventListener('click', clearOwnerForm);
  $('btnSaveListing').addEventListener('click', ()=>saveOwnerListing(user));
  renderOwnerListings(user);
}

function clearOwnerForm(){
  ['l_type','l_bed','l_bath','l_kitchen','l_for','l_rent','l_address','l_area','l_city','l_state','l_status','l_desc']
    .forEach(id=>{ const el=$(id); if(el.tagName==='SELECT') el.selectedIndex=0; else el.value=''; });
  $('l_bed').value=2; $('l_bath').value=1; $('l_kitchen').value=1;
  flash($('owner_msg'),'');
}
function saveOwnerListing(user){
  const v = id => $(id).value.trim();
  const n = (x,d=0)=>Number(x||d);

  const item = {
    id: makeId(),
    ownerEmail: user.email,
    type: v('l_type'),
    bed: n(v('l_bed')), bath: n(v('l_bath')), kitchen: n(v('l_kitchen')),
    for: v('l_for'),
    rent: n(v('l_rent')),
    address: v('l_address'),
    area: v('l_area'),
    city: v('l_city'),
    state: v('l_state'),
    status: v('l_status'),
    desc: v('l_desc'),
    createdAt: now(), updatedAt: now()
  };

  if(!item.address || !item.area || !item.city || !item.state)
    return flash($('owner_msg'),'Please fill Address, Area, City, and State.');
  if(item.rent<=0) return flash($('owner_msg'),'Please enter a valid monthly rent.');
  if(item.bed<0 || item.bath<0 || item.kitchen<0) return flash($('owner_msg'),'Room counts cannot be negative.');

  const all = listings(); all.push(item); saveListings(all);
  flash($('owner_msg'),'Listing saved ✔','ok');
  clearOwnerForm();
  renderOwnerListings(user);
}
function renderOwnerListings(user){
  const mine = listings().filter(x => x.ownerEmail.toLowerCase()===user.email.toLowerCase());
  const box = $('owner_list');
  if(mine.length===0){
    box.innerHTML = `<div class="meta">No listings yet. Create your first listing above.</div>`;
    return;
  }
  box.innerHTML = mine.map(l => `
    <div class="card-sm">
      <h3>${l.type} • ₹${l.rent.toLocaleString('en-IN')}/mo</h3>
      <div class="meta">${l.address}</div>
      <div class="meta">${l.area}, ${l.city}, ${l.state}</div>
      <div class="kv">
        <span class="chip">${l.bed} BR</span>
        <span class="chip">${l.bath} Bath</span>
        <span class="chip">${l.kitchen} Kitchen</span>
        <span class="chip">For: ${l.for}</span>
        <span class="chip">Status: ${l.status}</span>
      </div>
      ${l.desc ? `<div class="meta" style="margin-top:6px">${l.desc}</div>`:''}
      <div class="actions" style="margin-top:10px">
        <button class="btn" id="toggle_${l.id}">${l.status==='Vacant'?'Mark Occupied':'Mark Vacant'}</button>
        <button class="btn primary" id="del_${l.id}">Delete</button>
      </div>
    </div>
  `).join('');
  mine.forEach(l=>{
    $(`toggle_${l.id}`).addEventListener('click', ()=>toggleStatus(l.id, user));
    $(`del_${l.id}`).addEventListener('click', ()=>deleteListing(l.id, user));
  });
}
function toggleStatus(id, user){
  const all = listings();
  const i = all.findIndex(x=>x.id===id);
  if(i>=0){
    all[i].status = all[i].status==='Vacant'?'Occupied':'Vacant';
    all[i].updatedAt = now();
    saveListings(all);
  }
  renderOwnerListings(user);
}
function deleteListing(id, user){
  saveListings(listings().filter(x=>x.id!==id));
  renderOwnerListings(user);
}

/* =======================
   RENTER DASHBOARD
   ======================= */
function renderRenter(user){
  setHTML($('auth-card'), `
    <div class="header-row" style="display:flex;align-items:center;justify-content:space-between">
      <div>
        <h2>Welcome, ${user.name.split(' ')[0]}! ✨</h2>
        <div class="meta">Renter · <code>${user.email}</code></div>
      </div>
      <div class="actions">
        <button class="btn primary" id="btnLogout">Logout</button>
      </div>
    </div>

    <div class="section">
      <div class="tag">Search (required fields)</div>
      <div class="form-row" style="margin-top:10px">
        <div class="field"><label>Area / Locality *</label><input id="f_area" placeholder="Madhapur"></div>
        <div class="field"><label>House Type *</label>
          <select id="f_type">
            <option value="">Select type</option>
            <option>Apartment</option><option>Independent House</option>
            <option>Villa</option><option>Studio</option><option>PG/Hostel</option>
          </select>
        </div>
        <div class="field"><label>Bedrooms *</label><input id="f_bed" type="number" min="0" placeholder="2"></div>
        <div class="field"><label>Bathrooms *</label><input id="f_bath" type="number" min="0" placeholder="2"></div>
        <div class="field"><label>Kitchens *</label><input id="f_kitchen" type="number" min="0" placeholder="1"></div>

        <!-- Optional -->
        <div class="field"><label>City</label><input id="f_city" placeholder="Hyderabad"></div>
        <div class="field"><label>State</label><input id="f_state" placeholder="Telangana"></div>
        <div class="field"><label>Giving for</label>
          <select id="f_for"><option value="">Any</option><option>Family</option><option>Bachelors</option><option>Students</option></select>
        </div>
        <div class="field"><label>Max Rent (₹)</label><input id="f_maxrent" type="number" min="0" placeholder="20000"></div>
      </div>

      <div id="rent_msg" class="notice" style="display:none"></div>
      <div class="actions" style="margin-top:10px">
        <button class="btn primary" id="btnSearch">Search vacant homes</button>
        <button class="btn" id="btnClearFilters">Clear</button>
      </div>
    </div>

    <div class="section">
      <div class="tag">Results</div>
      <div class="cards" id="rent_results"></div>
    </div>
  `);

  $('btnLogout').addEventListener('click', ()=>{ localStorage.removeItem(LS_SESSION); location.reload(); });
  $('btnClearFilters').addEventListener('click', clearFilters);
  $('btnSearch').addEventListener('click', doSearch);

  // Guidance first
  flash($('rent_msg'), 'Fill Area, House Type, Bedrooms, Bathrooms and Kitchens, then press Search.');
  $('rent_results').innerHTML = '';
}

function clearFilters(){
  ['f_city','f_state','f_area','f_bed','f_bath','f_kitchen','f_maxrent'].forEach(id => $(id).value='');
  ['f_type','f_for'].forEach(id => $(id).selectedIndex=0);
  flash($('rent_msg'), 'Fill required fields and press Search.');
  $('rent_results').innerHTML = '';
}

function doSearch(){
  const v = id => $(id).value.trim();
  const n = x => Number(x || 0);

  // Required
  const area = v('f_area'), type = v('f_type');
  const bed = v('f_bed'), bath = v('f_bath'), kitchen = v('f_kitchen');
  if(!area || !type || bed==='' || bath==='' || kitchen===''){
    return flash($('rent_msg'), 'Please fill Area, House Type, Bedrooms, Bathrooms and Kitchens to search.');
    }

  // Optional
  const city = v('f_city').toLowerCase();
  const state = v('f_state').toLowerCase();
  const forType = v('f_for');
  const maxrent = n(v('f_maxrent'));

  const list = listings()
    .filter(x => x.status === 'Vacant')
    .filter(x => x.area.toLowerCase().includes(area.toLowerCase()))
    .filter(x => x.type === type)
    .filter(x => x.bed >= Number(bed))
    .filter(x => x.bath >= Number(bath))
    .filter(x => x.kitchen >= Number(kitchen))
    .filter(x => !city || x.city.toLowerCase().includes(city))
    .filter(x => !state || x.state.toLowerCase().includes(state))
    .filter(x => !forType || x.for === forType)
    .filter(x => !maxrent || x.rent <= maxrent);

  const results = $('rent_results');
  if(list.length===0){
    flash($('rent_msg'), 'No matches. Try reducing room counts or increasing max rent.');
    results.innerHTML = '';
    return;
  }

  flash($('rent_msg'), '', 'ok');
  results.innerHTML = list.map(cardListing).join('');
  list.forEach(l => {
    $(`contact_${l.id}`).addEventListener('click', ()=> {
      alert(`Contact owner: ${l.ownerEmail}\nAddress: ${l.address}, ${l.area}, ${l.city}, ${l.state}`);
    });
  });
}

function cardListing(l){
  return `
    <div class="card-sm">
      <h3>${l.type} • ₹${l.rent.toLocaleString('en-IN')}/mo</h3>
      <div class="meta">${l.address}</div>
      <div class="meta">${l.area}, ${l.city || ''}${l.city && l.state ? ', ' : ''}${l.state || ''}</div>
      <div class="kv">
        <span class="chip">${l.bed} BR</span>
        <span class="chip">${l.bath} Bath</span>
        <span class="chip">${l.kitchen} Kitchen</span>
        <span class="chip">For: ${l.for}</span>
        <span class="chip">Status: ${l.status}</span>
      </div>
      ${l.desc ? `<div class="meta" style="margin-top:6px">${l.desc}</div>` : ''}
      <div class="actions" style="margin-top:10px">
        <button class="btn primary" id="contact_${l.id}">Contact Owner</button>
      </div>
    </div>
  `;
}
