/* STT JOBTRACK Service Worker — ทำให้แอปเปิดได้แม้ไม่มีเน็ต (offline)
   กลยุทธ์: หน้าเว็บ (HTML) = network-first
     - ออนไลน์: โหลดใหม่เสมอ + อัปเดต cache "ตัวจริง" (job_checkin_app.html) ทุกครั้ง
       (สำคัญมาก: ต้องเก็บทับคีย์เดียวเสมอ ไม่งั้นออฟไลน์ติดหน้าเวอร์ชันเก่า)
     - ไม่มีเน็ต: เสิร์ฟหน้าเว็บตัวล่าสุดที่ cache ไว้
   ★ ห้าม cache การเรียก API ของ Apps Script (script.google.com) — ปล่อยวิ่งเน็ตปกติ */
const CACHE = 'jobtrack-v3';
const PAGE = 'job_checkin_app.html';

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.add(PAGE); }).catch(function () {}));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;                 // POST (อัปรูป) ไม่ยุ่ง
  var url;
  try { url = new URL(req.url); } catch (err) { return; }

  // ★ ห้ามแตะ API ของ Apps Script — ปล่อยวิ่งเน็ตตรง ๆ
  if (url.href.indexOf('script.google.com') >= 0 || url.href.indexOf('googleusercontent.com') >= 0) return;

  // หน้าเว็บหลัก (รวม ...job_checkin_app.html?job=XXX): network-first
  if (req.mode === 'navigate' || url.pathname.indexOf(PAGE) >= 0) {
    e.respondWith(
      fetch(req).then(function (r) {
        var cp = r.clone();
        // เก็บทับ "คีย์ตัวจริง" เสมอ (ตัด query ทิ้ง) → ออฟไลน์ได้หน้าล่าสุดแน่นอน
        caches.open(CACHE).then(function (c) { c.put(PAGE, cp); });
        return r;
      }).catch(function () {
        return caches.match(PAGE);
      })
    );
    return;
  }
  // ไฟล์อื่นใน origin เดียวกัน: cache-first เบา ๆ
  e.respondWith(caches.match(req).then(function (m) { return m || fetch(req); }));
});
