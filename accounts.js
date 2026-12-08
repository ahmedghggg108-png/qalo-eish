// accounts.js — حفظ الحسابات في السيرفر (ملف accounts.json) + اختيار سؤال ما شافه أحد من الموجودين
// الحساب = { name, look, seen: [أرقام الأسئلة اللي شافها], updated }
const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, 'accounts.json');
const MAX_SEEN = 100000;

let db = {};
try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')) || {}; } catch (e) { db = {}; }

let timer = null;
function flush() {
  timer = null;
  try { fs.writeFileSync(FILE + '.tmp', JSON.stringify(db)); fs.renameSync(FILE + '.tmp', FILE); } catch (e) { console.error('accounts save', e.message); }
}
function dirty() { if (!timer) timer = setTimeout(flush, 1000); }
process.on('exit', () => { if (timer) flush(); });

const okId = (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(id);

function get(id) { return okId(id) ? db[id] || null : null; }

function save(id, data) {
  if (!okId(id)) return null;
  const a = db[id] || (db[id] = { name: '', look: {}, seen: [] });
  if (typeof data.name === 'string') a.name = data.name.trim().slice(0, 20);
  if (data.look && typeof data.look === 'object') {
    const l = {};
    Object.keys(data.look).forEach((k) => { if (typeof data.look[k] === 'string' && data.look[k].length <= 12) l[k] = data.look[k]; });
    a.look = l;
  }
  a.updated = Date.now();
  dirty();
  return a;
}

// يسجّل إن هذا الحساب شاف هذا السؤال
function markSeen(ids, qid) {
  ids.forEach((id) => {
    const a = get(id); if (!a) return;
    if (a.seen.indexOf(qid) < 0) { a.seen.push(qid); if (a.seen.length > MAX_SEEN) a.seen.shift(); }
  });
  dirty();
}

// يختار سؤال ما شافه ولا واحد من الحسابات الموجودة الحين.
// إذا خلصت الأسئلة الجديدة: يختار الأقل تكراراً بين الموجودين، وإذا الكل شاف الكل يصفّر سجلهم.
function pickQuestion(ids, pool, excludeIds) {
  const skip = new Set(excludeIds || []);
  const accts = ids.map(get).filter(Boolean);
  const avail = pool.filter((q) => !skip.has(q.id));
  let fresh = avail.filter((q) => accts.every((a) => a.seen.indexOf(q.id) < 0));
  if (!fresh.length) {
    let best = Infinity, bucket = [];
    avail.forEach((q) => {
      const n = accts.filter((a) => a.seen.indexOf(q.id) >= 0).length;
      if (n < best) { best = n; bucket = [q]; } else if (n === best) bucket.push(q);
    });
    fresh = bucket;
    if (best >= accts.length && accts.length) { const pids = new Set(pool.map((q) => q.id)); accts.forEach((a) => { a.seen = a.seen.filter((x) => !pids.has(x)); }); } // الكل شاف هالأسئلة: نصفّرها
  }
  const q = fresh[Math.floor(Math.random() * fresh.length)];
  if (q) markSeen(ids, q.id);
  return q || null;
}

module.exports = { get, save, markSeen, pickQuestion, okId };