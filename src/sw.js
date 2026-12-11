/* STT JOBTRACK Service Worker — ทำให้แอปเปิดได้แม้ไม่มีเน็ต (offline)
   กลยุทธ์: หน้าเว็บ (HTML) = network-first (มีเน็ตโหลดใหม่เสมอ, ไม่มีเน็ตใช้ตัวที่ cache ไว้)
   ★ ห้าม cache การเรียก API ของ Apps Script (script.google.com) เด็ดขาด — ปล่อยให้วิ่งเน็ตปกติ
      ถ้าไม่มีเน็ตมันจะ fail เอง แล้วแอปจะเก็บงานไว้ส่งทีหลัง */
const CACHE = 'jobtrack-v1';
const APP_SHELL = ['job_checkin_app.html'];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(APP_SHELL); }).catch(function () {}));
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

  // หน้าเว็บหลัก: network-first → fallback cache ตอนไม่มีเน็ต
  if (req.mode === 'navigate' || url.pathname.indexOf('job_checkin_app.html') >= 0) {
    e.respondWith(
      fetch(req).then(function (r) {
        var cp = r.clone();
        caches.open(CACHE).then(function (c) { c.put(req, cp); });
        return r;
      }).catch(function () {
        return caches.match(req).then(function (m) { return m || caches.match('job_checkin_app.html'); });
      })
    );
    return;
  }
  // ไฟล์อื่น ๆ ใน origin เดียวกัน: cache-first เบา ๆ
  e.respondWith(caches.match(req).then(function (m) { return m || fetch(req); }));
});
