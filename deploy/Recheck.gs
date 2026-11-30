/**
 * ============================================================================
 *  Recheck.gs — รายงานทดลอง "กฎคิดชั่วโมง v5" (โหมดอ่านอย่างเดียว)
 *
 *  ⛔ ไฟล์นี้ไม่แก้ข้อมูลเดิมแม้แต่ช่องเดียว
 *     - อ่าน  : JOBTRACK_Job_Log 2026 → แท็บ Job_Log_2569_08
 *     - อ่าน  : STT Jobcost Database  → แท็บ ประเภทวันทำงาน
 *     - เขียน : "ไฟล์ใหม่" ที่สร้างขึ้นเองใน Drive เท่านั้น
 *
 *  ⛔ ไฟล์นี้อยู่ในโปรเจกต์ nova-hr-hub — ไม่ได้แตะโปรเจกต์ JOBTRACK เลย
 *
 *  วิธีใช้ : เปิด Apps Script Editor → เลือกฟังก์ชัน runRecheck → กด Run
 *           เสร็จแล้วดูลิงก์ไฟล์รายงานใน Execution log
 *
 *  ชื่อฟังก์ชันขึ้นต้น rc ทุกตัว กันชนกับ Code.gs / Cal.gs ที่ใช้ scope เดียวกัน
 * ============================================================================
 */

var RC = {
  VER      : 'v6.3 (2569-09-01)',   /* ★ เลขนี้จะพิมพ์ในทุก log — ใช้เช็กว่ารันโค้ดตัวไหน */
  LOG_ID   : '1ZPl3uVRtM5r4sPA-yX1OwTyp34XCTIcKRC0Sx8qsr9s',  // JOBTRACK_Job_Log 2026
  DB_ID    : '1MYWORYN3sOjov3Gxv3UqCV1jRSxgxwGi1tRomFUGSr0',  // ฐานข้อมูลพนักงาน
  TAB      : '',            /* เว้นว่าง = หาแท็บงวดปัจจุบันเอง · ใส่ชื่อถ้าจะเจาะจงงวดเก่า */
  HALF     : true,          /* true = ปัดเวลาเป็นครึ่งชั่วโมง เข้าปัดขึ้น ออกปัดลง */
  MIN_UNIT : 30,            /* งานที่ปัดแล้วเหลือ 0 ให้ขั้นต่ำเท่านี้ (นาที) */
  MIN_SCAN : 5,             /* สแกนเข้า-ออกห่างน้อยกว่านี้ = สแกนพลาด ไม่ใช่งานจริง */
  MAX_SHIFT: 16,            /* ยาวเกินกี่ชั่วโมง = ลืมสแกนออก ไม่ใช่ทำงานจริง */
  NIGHT_IN : 1080,          /* กะข้ามคืนของจริง ต้องเข้างานตั้งแต่ 18:00 เป็นต้นไป */
  NIGHT_OUT: 480,           /* และออกไม่เกิน 08:00 ของวันรุ่งขึ้น */

  /* ★ กรอบเวลา OT มาตรฐานของบริษัท (นาทีจากเที่ยงคืน)
       17:00–19:30  = 2.5 ชม.
       19:30–20:00  = พักเย็น ไม่นับให้ (ตัดอัตโนมัติเหมือนพักเที่ยง)
       20:00–00:00  = 4.0 ชม.   (บล็อก 20:00–22:00 กับ 22:00–00:00 ต่อกัน)
     รวมสูงสุด 6.5 ชม./เย็น — เกินกว่านี้แปลว่าเลยกรอบ ต้องขึ้นธงให้ HR เห็น */
  BRK_FROM : 1170,          /* 19:30 */
  BRK_TO   : 1200,          /* 20:00 */
  OT_MAX   : 6.5,           /* เพดาน OT เย็นตามกรอบ (ชม.) */
  /* บล็อก OT สุดท้ายจบที่ 00:00 พอดี — ถ้าไม่ยอมให้ข้ามเที่ยงคืนตรงนี้
     คนที่ทำ OT เต็มกรอบแล้วสแกนออก 00:00 จะโดนธง ⛔ ทั้งที่ทำถูกกติกา
     เปิดแคบ ๆ เฉพาะ เข้าตั้งแต่ 17:00 และออกไม่เกิน 02:00 เท่านั้น
     (กว้างกว่านี้ = คนลืมสแกนออกข้ามคืนจะหลุดมาเป็นชั่วโมงจ่ายเงินได้) */
  OTN_IN   : 1020,          /* 17:00 */
  OTN_OUT  : 120,           /* 02:00 */

  /* ★ เวลาต่อเนื่องระหว่างจ๊อบ
     พนักงานสแกนออกจ๊อบเก่า 10:15 แล้วไปสแกนเข้าจ๊อบใหม่ 10:40 — 25 นาทีนั้น
     เขาไม่ได้หายไปไหน (ไปเบิกของ เข้าห้องน้ำ เดินไปอีกไลน์) แต่ระบบเดิมทิ้งทั้งดุ้น
     กติกาใหม่ : จ๊อบถัดไปเริ่มนับต่อจากจุดที่จ๊อบก่อนหน้าจบ เวลาจึงไม่หายอีก
     ช่องว่างจะถูกกลืนเข้าจ๊อบถัดไปเสมอ ไม่ต้องรออนุมัติ แต่ต้องมี Alert ให้ HR เห็น */
  GAP_ALERT: 30,            /* ช่องว่างเกินกี่นาที (ไม่นับเวลาพัก) ถึงจะเตือน HR */

  CAL_TAB  : 'ประเภทวันทำงาน',
  /* ตำแหน่งคอลัมน์ (0-based) — ตรงกับ JOBTRACK */
  C: { DATE:1, IN:2, OUT:3, HOURS:4, JOB:5, EMP:7, NAME:8, DEPT:9, TYPE:10,
       SESSION:11, PCOUNT:15, STATUS:16, DAYTYPE:19, HNORM:21, HOT:22, HPAY:23 }
};

/**
 *  ชื่อแท็บงวดปัจจุบัน — ใช้กติกาเดียวกับ JOBTRACK เป๊ะ (ตัดงวดวันที่ 26)
 *  พอถึง 26 ก.ย. มันจะชี้ไปที่ Job_Log_2569_09 ให้เอง ไม่ต้องมาแก้โค้ด
 */
function rcTab_() {
  if (RC.TAB) return RC.TAB;
  var d = new Date(), day = d.getDate();
  var mo = d.getMonth() + 1, yr = d.getFullYear() + 543;
  if (day >= 26) { mo += 1; if (mo > 12) { mo = 1; yr += 1; } }
  return 'Job_Log_' + yr + '_' + ('0' + mo).slice(-2);
}

/* ---------------------------------------------------------------- ตัวช่วยเวลา */
/** ปัดเป็นครึ่งชั่วโมง — เข้างานปัดขึ้น เลิกงานปัดลง (เสียประโยชน์ให้บริษัทเสมอ) */
function rcHalfIn_(m)  { return RC.HALF ? Math.ceil(m / 30) * 30  : m; }
function rcHalfOut_(m) { return RC.HALF ? Math.floor(m / 30) * 30 : m; }

function rcMin_(t) {
  if (t instanceof Date && !isNaN(t.getTime())) return t.getHours() * 60 + t.getMinutes();
  var s = String(t || '').trim();
  if (!s) return -1;
  /* คว้ารูปแบบ HH:MM ตัวแรกที่เจอ — ทนได้ทั้ง "08:30", "2026-08-24T08:30",
     และเซลล์เพี้ยนแบบ "Sat Dec 30 1899 12:00:00 GMT+0642" */
  var mm = s.match(/(\d{1,2}):(\d{2})/);
  if (!mm) return -1;
  var h = parseInt(mm[1], 10), mi = parseInt(mm[2], 10);
  if (isNaN(h) || isNaN(mi) || h > 23 || mi > 59) return -1;
  return h * 60 + mi;
}
function rcHHMM_(m) { m = ((m % 1440) + 1440) % 1440;
  return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
function rcDec_(m) { return m <= 0 ? 0 : Math.round(m / 60 * 100) / 100; }

/* ---------------------------------------------- ช่องว่างระหว่างจ๊อบ (เวลาต่อเนื่อง) */
/** นาทีที่ช่วง [a,b) กับ [c,d) ทับกัน */
function rcOverlap_(a, b, c, d) { var lo = Math.max(a, c), hi = Math.min(b, d); return hi > lo ? hi - lo : 0; }

/** ช่องว่าง "ของจริง" — หักเวลาพักออกก่อน ไม่งั้นพักเที่ยงจะโดนเตือนทุกวัน
    เทียบทั้งวันนี้และวันถัดไป เผื่อจ๊อบที่ลากข้ามเที่ยงคืน */
function rcGapReal_(fromM, toM) {
  if (toM <= fromM) return 0;
  var gap = toM - fromM;
  for (var d = 0; d <= Math.floor(toM / 1440); d++) {
    var b = d * 1440;
    gap -= rcOverlap_(fromM, toM, b + 720,          b + 780);           /* พักเที่ยง 12:00–13:00 */
    gap -= rcOverlap_(fromM, toM, b + RC.BRK_FROM,  b + RC.BRK_TO);     /* พักเย็น 19:30–20:00 */
  }
  return Math.max(0, gap);
}

/**
 *  วางแผน "ต่อเวลา" ของพนักงาน 1 คน ใน 1 วัน
 *  sessions = [{ key, iM, oM, iRaw, oRaw }] ← 1 รายการ = 1 รอบงาน (ไม่ใช่ 1 แถว)
 *      iM/oM  = เวลาที่ปัดแล้ว ใช้ "ต่อเวลา" ให้ชั่วโมงบรรจบกันพอดีไม่มีเศษ
 *      iRaw/oRaw = เวลาสแกนจริง ใช้ "วัดช่องว่าง" ที่เอาไปเตือน HR
 *  คืน { key : { chainIn, gap, overlap } }  เฉพาะรอบที่ต้องขยับ
 *
 *  เวลาออกไม่ขึ้นกับการต่อเวลา (ดึงเวลาเข้าให้เร็วขึ้นไม่ไปแตะเวลาออก)
 *  จึงคำนวณทุกรอบแยกกันก่อนแล้วค่อยเรียงต่อกันได้เลย ไม่ต้องวนคิดซ้ำ
 */
function rcChainPlan_(sessions) {
  var ok = [];
  for (var i = 0; i < sessions.length; i++) {
    var s = sessions[i];
    if (s && s.iM != null && s.oM != null && s.oM > s.iM) ok.push(s);
  }
  ok.sort(function (a, b) { return (a.iM - b.iM) || (a.oM - b.oM); });

  var plan = {}, prevOut = null, prevOutRaw = null;
  for (var k = 0; k < ok.length; k++) {
    var c = ok[k];
    if (prevOut !== null && prevOut !== c.iM) {
      if (prevOut >= c.oM) {
        /* จ๊อบนี้จมอยู่ในจ๊อบก่อนหน้าทั้งดุ้น — ต่อเวลาไม่ได้ ต้องให้คนมาดู */
        plan[c.key] = { chainIn: null, gap: 0, overlap: true };
      } else {
        /* ช่องว่างวัดจากเวลาสแกนจริง แล้วหักเวลาพักออก — เลขนี้คือตัวที่เอาไปเตือน */
        var g = (prevOutRaw !== null && c.iRaw != null && c.iRaw > prevOutRaw)
                ? rcGapReal_(prevOutRaw, c.iRaw) : 0;
        plan[c.key] = { chainIn: prevOut, gap: g, overlap: prevOut > c.iM };
      }
    }
    if (prevOut === null || c.oM > prevOut) { prevOut = c.oM; prevOutRaw = (c.oRaw != null ? c.oRaw : c.oM); }
  }
  return plan;
}

/* ------------------------------------------------- กฎปัดเวลา v5 (ตามข้อ 3) */
function rcSnapIn_(m) {
  if (m <= 420) return m;                 // ≤07:00  OT เช้า ใช้จริง
  if (m <= 495) return 480;               // 07:01–08:15 → 08:00
  if (m <  715) return m;                 // 08:16–11:54 ใช้จริง
  if (m <= 795) return 780;               // 11:55–13:15 → 13:00   ★ กฎใหม่
  return m;                               // ≥13:16 ใช้จริง
}
function rcSnapOut_(m, inSnapped) {
  if (m <  715)  return m;                // ≤11:54 ใช้จริง
  if (m <= 795) {                         // 11:55–13:15
    /* ดึงกลับไป 12:00 ได้เฉพาะกรณี "ปิดรอบเช้า" คือเข้างานก่อนเที่ยง
       ถ้าเข้ามาแล้วตั้งแต่เที่ยงหรือบ่าย (เช่น เข้า 13:00 เลิก 13:07)
       ห้ามดึงกลับ ไม่งั้นเวลาออกจะมาก่อนเวลาเข้า */
    return (inSnapped !== undefined && inSnapped >= 720) ? m : 720;
  }
  if (m <  1015) return m;                // 13:16–16:54 ใช้จริง
  if (m <= 1049) return 1020;             // 16:55–17:29 → 17:00
  return m;                               // ≥17:30 ใช้จริง
}

/* ------------------------------------------------------ ปฏิทินประเภทวัน */
/**
 *  ★ กุญแจวันที่ต้องปกติเป็นรูปแบบเดียว "d/m/พ.ศ." เสมอ
 *  เพราะข้อมูลในไฟล์ปนกัน 3 แบบ:
 *    - ชีต Job_Log  : Date object ที่ปีเป็น พ.ศ. อยู่แล้ว (เช่น Thu Jul 27 "2569")
 *    - ชีตปฏิทิน    : Date object ปี ค.ศ. ปกติ (2026)
 *    - บางเซลล์     : ข้อความ "27/7/2569"
 *  ถ้าไม่ปกติให้เหมือนกัน กุญแจจะไม่ตรง แล้ว "วันหยุด" จะถูกคิดเป็นวันทำงานปกติทั้งหมด
 */
function rcKey_(v) {
  if (v instanceof Date && !isNaN(v.getTime())) {
    var y = v.getFullYear();
    if (y < 2400) y += 543;                       /* ค.ศ. → พ.ศ. */
    return v.getDate() + '/' + (v.getMonth() + 1) + '/' + y;
  }
  var s = String(v || '').trim();
  var m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) {
    var yy = parseInt(m[3], 10);
    if (yy < 2400) yy += 543;
    return parseInt(m[1], 10) + '/' + parseInt(m[2], 10) + '/' + yy;
  }
  var d2 = new Date(s);
  if (!isNaN(d2.getTime())) {
    var y2 = d2.getFullYear();
    if (y2 < 2400) y2 += 543;
    return d2.getDate() + '/' + (d2.getMonth() + 1) + '/' + y2;
  }
  return s;
}
function rcLoadCal_() {
  var map = {};
  var sh = SpreadsheetApp.openById(RC.DB_ID).getSheetByName(RC.CAL_TAB);
  if (!sh) return map;
  var v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) {
    if (!v[i][0]) continue;
    map[rcKey_(v[i][0])] = String(v[i][2] || '').trim();
  }
  return map;
}
function rcKind_(s) {
  s = String(s || '');
  if (s.indexOf('นักขัตฤกษ์') >= 0) return 'นักขัตฤกษ์';
  if (s.indexOf('หยุด') >= 0)       return 'หยุด';
  return 'ปกติ';
}
/* บวกวันจากสตริง d/m/พ.ศ. */
function rcAddDay_(dateVal, n) {
  var p = rcKey_(dateVal).split('/');
  if (p.length < 3) return rcKey_(dateVal);
  var d = new Date(parseInt(p[2], 10) - 543, parseInt(p[1], 10) - 1, parseInt(p[0], 10));
  d.setDate(d.getDate() + n);
  return d.getDate() + '/' + (d.getMonth() + 1) + '/' + (d.getFullYear() + 543);
}

/* =========================================================== เครื่องคิดชั่วโมง v5
 *  คืนค่านาที แยกเป็น 5 ชั้นค่าแรง + นาทีพักเที่ยงที่ถูกตัด
 *    hNormal ชม.ทำงานปกติ            (วันทำงาน ในกรอบ 08–17)
 *    ot1     OT ×1  วันหยุด รายเดือน  (ในกรอบ 08–17)
 *    ot15    OT ×1.5 วันทำงาน         (ก่อน 08 · หลัง 17 · ผ่าเที่ยงที่อนุมัติ)
 *    ot2     OT ×2  วันหยุด รายวัน    (ในกรอบ 08–17)
 *    ot3     OT ×3  OT ในวันหยุด      (ก่อน 08 · หลัง 17)
 */
function rcCalc_(inRaw, outRaw, dateStr, isMonthly, calMap, lunchApproved, dayType0, chainIn, chainGap) {
  /* dayType0 = ค่าในคอลัมน์ T ของแถวนั้น — เชื่อถือได้กว่าไปหาในปฏิทิน ใช้เป็นตัวหลักของวันแรก */
  var rcDay = function (off, key) {
    if (off === 0 && dayType0 && String(dayType0).trim()) return rcKind_(dayType0);
    return rcKind_(calMap[key] || '');
  };
  var r = { hNormal:0, ot1:0, ot15:0, ot2:0, ot3:0, lunch:0, brk:0,
            /* แตกตามช่วงของวันด้วย — ไว้โชว์ให้ HR เห็นว่าชั่วโมงมาจากช่วงไหน */
            amOT:0, amWork:0, pmWork:0, pmOT:0, lunchOT:0,
            inUse:'', outUse:'', crossLunch:false, minApplied:false, err:'',
            /* เวลาต่อเนื่อง : inMin/outMin ไว้ให้ตัววางแผนเรียงลำดับจ๊อบ
               chained = จ๊อบนี้ถูกดึงเวลาเข้าให้เร็วขึ้น · gapAbs = นาทีที่กลืนเข้ามา */
            inMin:null, outMin:null, inRaw:null, outRaw:null,
            chained:false, gapAbs:0, inScan:'', lunchInGap:false, overlapPrev:false };

  var i0 = rcMin_(inRaw), o0 = rcMin_(outRaw);
  if (i0 < 0) { r.err = 'ไม่มีเวลาเข้า'; return r; }
  if (o0 < 0) { r.err = 'ไม่มีเวลาออก'; return r; }

  /* ★★ ออกก่อนเข้า — ห้ามเดาว่า "ข้ามเที่ยงคืน" มั่ว ๆ
     ของเดิมเจอ o0 < i0 ปุ๊บบวก 1440 ทันที เคสจริง 26/8/2569 :
       เข้า 12:45 ออก 12:00  →  กลายเป็น 23 ชม. ได้ OT ×1.5 ฟรี 15 ชม.
     (เวลาออก 12:00 มาจากกฎปัดของ JOBTRACK ที่ดึง 12:01–12:54 กลับไป 12:00)
     กะข้ามคืนของจริงต้องเข้างานตอนเย็นแล้วออกตอนเช้า ไม่ใช่เข้าเที่ยงออกเที่ยง
     นอกเงื่อนไขนั้นถือว่าข้อมูลผิด ขึ้นธงให้คนมาแก้ ห้ามคิดชั่วโมงให้ */
  var crossOK = (i0 >= RC.NIGHT_IN  && o0 <= RC.NIGHT_OUT) ||   /* กะกลางคืนของจริง */
                (i0 >= RC.OTN_IN    && o0 <= RC.OTN_OUT);       /* OT เย็นจบหลังเที่ยงคืน */
  if (o0 < i0 && !crossOK) {
    r.err = 'เวลาออก ' + rcHHMM_(o0) + ' อยู่ก่อนเวลาเข้า ' + rcHHMM_(i0) + ' — ดูรูปสแกนแล้วแก้ช่อง C หรือ D';
    return r;
  }
  /* ★ ยาวเกินจริง = ลืมสแกนออก ไม่ใช่ทำงานจริง ห้ามคิดชั่วโมงให้เงียบ ๆ */
  var durChk = (o0 < i0 ? o0 + 1440 : o0) - i0;
  if (durChk > RC.MAX_SHIFT * 60) {
    r.err = 'ยาว ' + (durChk / 60).toFixed(1) + ' ชม. — น่าจะลืมสแกนออก ให้แก้เวลาออกช่อง D';
    return r;
  }

  /* คร่อมเที่ยงจริงไหม — ดูจากเวลาดิบก่อนปัด */
  var o0abs0 = o0 < i0 ? o0 + 1440 : o0;
  if (i0 <= 720 && o0abs0 >= 780) r.crossLunch = true;   // ต้องอยู่คร่อมเที่ยงเต็มชั่วโมงจริง

  var iM = rcHalfIn_(rcSnapIn_(i0));
  var oM = rcHalfOut_(rcSnapOut_(o0, iM));
  r.inUse = rcHHMM_(iM); r.outUse = rcHHMM_(oM);
  /* ข้ามเที่ยงคืนจริงหรือไม่ ต้องดูจาก "เวลาดิบ" ไม่ใช่เวลาที่ปัดแล้ว
     ไม่งั้นเคสออก 12:01 กลับเข้า 12:15 (ปัดเป็น 12:00 กับ 13:00) จะถูกนับเป็น 23 ชม. */
  if (o0 < i0) oM += 1440;

  /* ★ งานสั้นกว่าครึ่งชั่วโมง ปัดแล้วจะเหลือศูนย์ — ต้องไม่ทิ้งไปเฉย ๆ
     สแกนห่างน้อยกว่า MIN_SCAN นาที = สแกนพลาด → ขึ้นธง
     นอกนั้นเป็นงานจริง → ให้ขั้นต่ำครึ่งชั่วโมง */
  var rawDur = (o0 < i0 ? o0 + 1440 : o0) - i0;
  if (oM <= iM) {
    if (rawDur < RC.MIN_SCAN) { r.err = 'สแกนเข้า-ออกห่างแค่ ' + rawDur + ' นาที'; return r; }
    oM = iM + RC.MIN_UNIT;
    r.outUse = rcHHMM_(oM);        /* โชว์เวลาออกที่ใช้จริงหลังให้ขั้นต่ำ */
    r.minApplied = true;
  }

  /* ★ ต่อเวลาจากจ๊อบก่อนหน้า — ดึง "เวลาเข้าที่ใช้คิด" ไปที่จุดที่จ๊อบก่อนจบ
     ช่อง C ของจริงไม่ถูกแตะเลย เวลาสแกนจริงยังอยู่ครบไว้เทียบรูป
     ที่ขยับคือคอลัมน์ Y (เวลาเข้า ปัดแล้ว) ซึ่งเป็นตัวที่เอาไปคิดเงิน

     ★ ตัวเลขที่เอาไปเตือน HR ต้องวัดจาก "เวลาสแกนจริง" ไม่ใช่เวลาที่ปัดแล้ว
       ออก 10:15 เข้า 10:40 = ห่างจริง 25 นาที
       แต่ปัดแล้วเป็น 10:00 กับ 11:00 = ดูเหมือนห่าง 60 นาที
     ถ้าเอาเลขที่ปัดไปเตือน ทุกแถวจะเด้ง Alert ทั้งที่ไม่มีอะไรผิด */
  r.inRaw = i0; r.outRaw = (o0 < i0 ? o0 + 1440 : o0);
  if (chainIn !== null && chainIn !== undefined && chainIn !== iM && chainIn < oM) {
    r.inScan  = rcHHMM_(i0);                  /* เวลาสแกนจริง ไว้อธิบายให้ HR */
    r.gapAbs  = Math.max(0, Math.round(chainGap || 0));   /* ตัววางแผนวัดมาจากเวลาสแกนจริงแล้ว */
    iM = chainIn;
    r.inUse   = rcHHMM_(iM);
    r.chained = true;
    if (oM - iM > RC.MIN_UNIT) r.minApplied = false;   /* ยาวพอแล้ว ไม่ใช่งานขั้นต่ำอีก */
    /* ต่อเวลาแล้วคร่อมเที่ยง = ตัดพักให้เหมือนเดิม แต่ห้ามชวนให้ติ๊ก AH
       เพราะเขาไม่ได้ทำงานผ่าเที่ยงจริง แค่ช่องว่างพาดผ่านเวลาพักเท่านั้น
       ถ้าไปติ๊กจะได้ OT ฟรี 1 ชม. ทั้งที่ไม่ได้ทำ */
    if (iM <= 720 && oM >= 780 && !r.crossLunch) r.lunchInGap = true;
  }
  r.inMin = iM; r.outMin = oM;

  var cursor = iM, guard = 0;
  while (cursor < oM && guard < 8) {
    var off  = Math.floor(cursor / 1440);
    var base = off * 1440;
    var segEnd = Math.min(oM, base + 1440);
    var dStr = off === 0 ? rcKey_(dateStr) : rcAddDay_(dateStr, off);
    var holiday = (rcDay(off, dStr) !== 'ปกติ');

    var lo = cursor - base, hi = segEnd - base;
    var bands = [
      { f:0,    t:480,  z:'OT'     },   // ก่อน 08:00
      { f:480,  t:720,  z:'NORMAL' },   // 08:00–12:00
      { f:720,  t:780,  z:'LUNCH'  },   // 12:00–13:00
      { f:780,  t:1020, z:'NORMAL' },   // 13:00–17:00
      { f:1020, t:RC.BRK_FROM, z:'OT' },   // 17:00–19:30  OT บล็อก 1
      { f:RC.BRK_FROM, t:RC.BRK_TO, z:'BREAK' }, // 19:30–20:00 พักเย็น ★ ไม่นับ
      { f:RC.BRK_TO,  t:1440, z:'OT'   }    // 20:00–24:00  OT บล็อก 2+3
    ];
    for (var b = 0; b < bands.length; b++) {
      var a = Math.max(lo, bands[b].f), z = Math.min(hi, bands[b].t);
      if (z <= a) continue;
      var mins = z - a;
      if (bands[b].z === 'LUNCH') { r.lunch += mins; continue; }   // ★ พักเที่ยงไม่นับ
      if (bands[b].z === 'BREAK') { r.brk   += mins; continue; }   // ★ พักเย็นไม่นับ
      if (bands[b].z === 'NORMAL') {
        if (bands[b].f < 720) r.amWork += mins; else r.pmWork += mins;
        if (!holiday)        r.hNormal += mins;
        else if (isMonthly)  r.ot1     += mins;
        else                 r.ot2     += mins;
      } else {
        if (bands[b].f < 720) r.amOT += mins; else r.pmOT += mins;
        if (!holiday) r.ot15 += mins; else r.ot3 += mins;
      }
    }
    cursor = segEnd; guard++;
  }

  /* OT ผ่าเที่ยง — ให้เต็ม 1.00 ชม. เมื่ออนุมัติ และต้องคร่อมเที่ยงจริง */
  if (lunchApproved && r.crossLunch) {
    r.lunchOT = 60;
    if (rcDay(0, rcKey_(dateStr)) === 'ปกติ') r.ot15 += 60; else r.ot3 += 60;
  }
  return r;
}

/* ================================================================== รันรายงาน */
function runRecheck() {
  var t0 = new Date().getTime();
  var sh = SpreadsheetApp.openById(RC.LOG_ID).getSheetByName(rcTab_());
  if (!sh) throw new Error('ไม่พบแท็บ ' + rcTab_() + ' — เช็กชื่อแท็บอีกที');
  var v = sh.getDataRange().getValues();
  var calMap = rcLoadCal_();
  var C = RC.C;

  var out = [[
    'แถว','วันที่','รหัส','ชื่อ','ประเภท','Job ID','Proc',
    'เข้า(สแกน)','ออก(สแกน)','เข้า(ใช้)','ออก(ใช้)',
    'เดิม ชม.ปกติ','เดิม ชม.OT','เดิม ชม.รวม',
    'ใหม่ ปกติ','ใหม่ OT×1','ใหม่ OT×1.5','ใหม่ OT×2','ใหม่ OT×3',
    'ใหม่ รวมปกติ','ใหม่ รวมOT','ใหม่ ชม.รวม',
    'ต่าง ชม.รวม','พักเที่ยงที่ตัด','คร่อมเที่ยง','สถานะ'
  ]];

  var S = { rows:0, done:0, changed:0, err:0, cross:0,
            oN:0, oO:0, oT:0, nN:0, nO:0, nT:0, lunchCut:0, crossHrs:0 };
  var byEmp = {};

  for (var i = 1; i < v.length; i++) {
    var row = v[i];
    if (!row[C.EMP] && !row[C.IN]) continue;
    S.rows++;
    if (String(row[C.STATUS]).trim() !== 'Check Out') continue;
    S.done++;

    var n = Number(row[C.PCOUNT]) || 1; if (n < 1) n = 1;
    var typeStr  = String(row[C.TYPE] || '');
    var isMonthly = typeStr.indexOf('รายเดือน') >= 0;
    var dateStr  = String(row[C.DATE] || '').trim();

    var r;
    try { r = rcCalc_(row[C.IN], row[C.OUT], dateStr, isMonthly, calMap, false); }
    catch (e) { r = { err:'คำนวณพลาด: ' + e.message, hNormal:0,ot1:0,ot15:0,ot2:0,ot3:0,lunch:0,crossLunch:false,inUse:'',outUse:'' }; }

    var oldN = Number(row[C.HNORM]) || 0, oldO = Number(row[C.HOT]) || 0;
    var oldT = oldN + oldO;

    var nN = rcDec_((r.hNormal + r.ot1 + r.ot2) / n);
    var nO = rcDec_((r.ot15 + r.ot3) / n);
    var nT = Math.round((nN + nO) * 100) / 100;
    var diff = Math.round((nT - oldT) * 100) / 100;

    if (r.err) S.err++;
    if (r.crossLunch) { S.cross++; S.crossHrs += 1 / n; }
    if (Math.abs(diff) >= 0.01) S.changed++;

    S.oN += oldN; S.oO += oldO; S.oT += oldT;
    S.nN += nN;   S.nO += nO;   S.nT += nT;
    S.lunchCut += r.lunch / 60 / n;

    var id = String(row[C.EMP]).trim();
    if (!byEmp[id]) byEmp[id] = { name:String(row[C.NAME]||''), type:typeStr, old:0, nw:0, rows:0, cross:0 };
    byEmp[id].old += oldT; byEmp[id].nw += nT; byEmp[id].rows++;
    if (r.crossLunch) byEmp[id].cross++;

    out.push([
      i + 1, dateStr, id, String(row[C.NAME]||''), isMonthly ? 'รายเดือน' : 'รายวัน',
      String(row[C.JOB]||''), n,
      String(row[C.IN]||''), String(row[C.OUT]||''), r.inUse, r.outUse,
      oldN, oldO, Math.round(oldT*100)/100,
      rcDec_(r.hNormal/n), rcDec_(r.ot1/n), rcDec_(r.ot15/n), rcDec_(r.ot2/n), rcDec_(r.ot3/n),
      nN, nO, nT,
      diff, rcDec_(r.lunch/n), r.crossLunch ? 'คร่อมเที่ยง' : '',
      r.err ? '⛔ ' + r.err : (Math.abs(diff) >= 0.01 ? 'เปลี่ยน' : 'เท่าเดิม')
    ]);
  }

  /* ---------- สร้างไฟล์รายงานใหม่ (ไม่แตะไฟล์เดิม) ---------- */
  var ss = SpreadsheetApp.create('รายงานทดลอง JOBTRACK v5 — งวด ' + rcTab_().replace('Job_Log_',''));
  var d1 = ss.getSheets()[0].setName('รายแถว');
  d1.getRange(1, 1, out.length, out[0].length).setValues(out);
  d1.setFrozenRows(1); d1.getRange(1, 1, 1, out[0].length).setFontWeight('bold');
  d1.getRange(2, 23, out.length - 1, 1).setNumberFormat('0.00;[RED]-0.00');

  var emps = [];
  for (var k in byEmp) {
    var e = byEmp[k];
    emps.push([k, e.name, e.type, e.rows, e.cross,
               Math.round(e.old*100)/100, Math.round(e.nw*100)/100,
               Math.round((e.nw - e.old)*100)/100]);
  }
  emps.sort(function (a, b) { return a[7] - b[7]; });
  var d2 = ss.insertSheet('รายคน');
  d2.getRange(1, 1, 1, 8).setValues([['รหัส','ชื่อ','ประเภท','จำนวนแถว','แถวคร่อมเที่ยง','เดิม ชม.รวม','ใหม่ ชม.รวม','ต่าง']]).setFontWeight('bold');
  if (emps.length) d2.getRange(2, 1, emps.length, 8).setValues(emps);
  d2.setFrozenRows(1);

  var sum = [
    ['รายงานทดลอง — กฎคิดชั่วโมง v5', ''],
    ['แท็บต้นทาง', rcTab_()],
    ['สร้างเมื่อ', new Date()],
    ['', ''],
    ['แถวทั้งหมด', S.rows],
    ['แถว Check Out', S.done],
    ['แถวที่ตัวเลขเปลี่ยน', S.changed],
    ['แถวที่มีปัญหา (⛔)', S.err],
    ['แถวคร่อมเที่ยง (รออนุมัติ)', S.cross],
    ['', ''],
    ['เดิม · ชม.ปกติ', Math.round(S.oN*100)/100],
    ['เดิม · ชม.OT', Math.round(S.oO*100)/100],
    ['เดิม · ชม.รวม', Math.round(S.oT*100)/100],
    ['', ''],
    ['ใหม่ · ชม.ปกติ', Math.round(S.nN*100)/100],
    ['ใหม่ · ชม.OT', Math.round(S.nO*100)/100],
    ['ใหม่ · ชม.รวม', Math.round(S.nT*100)/100],
    ['', ''],
    ['ต่าง · ชม.รวม', Math.round((S.nT-S.oT)*100)/100],
    ['ต่าง · ชม.OT', Math.round((S.nO-S.oO)*100)/100],
    ['พักเที่ยงที่ถูกตัดออกรวม (ชม.)', Math.round(S.lunchCut*100)/100],
    ['ถ้าอนุมัติ OT ผ่าเที่ยงทุกแถว จะเพิ่มอีก (ชม.)', Math.round(S.crossHrs*100)/100],
    ['', ''],
    ['หมายเหตุ', 'รายงานนี้สมมติว่ายังไม่อนุมัติ OT ผ่าเที่ยงเลยสักแถว'],
    ['', 'ไม่มีการแก้ไขไฟล์ต้นทางใด ๆ ทั้งสิ้น']
  ];
  var d3 = ss.insertSheet('สรุป', 0);
  d3.getRange(1, 1, sum.length, 2).setValues(sum);
  d3.getRange(1, 1).setFontWeight('bold').setFontSize(13);
  d3.setColumnWidth(1, 300); d3.setColumnWidth(2, 220);

  var msg =
    '\n========== รายงานทดลอง กฎคิดชั่วโมง ' + RC.VER + ' ==========' +
    '\nแท็บต้นทาง       : ' + rcTab_() +
    '\nแถวทั้งหมด       : ' + S.rows + '   (Check Out ' + S.done + ')' +
    '\nแถวที่เปลี่ยน     : ' + S.changed +
    '\nแถวมีปัญหา ⛔    : ' + S.err +
    '\nแถวคร่อมเที่ยง    : ' + S.cross +
    '\n-------------------------------------------------' +
    '\nเดิม  ปกติ ' + Math.round(S.oN*100)/100 + '  OT ' + Math.round(S.oO*100)/100 + '  รวม ' + Math.round(S.oT*100)/100 +
    '\nใหม่  ปกติ ' + Math.round(S.nN*100)/100 + '  OT ' + Math.round(S.nO*100)/100 + '  รวม ' + Math.round(S.nT*100)/100 +
    '\nต่าง  รวม ' + Math.round((S.nT-S.oT)*100)/100 + '  ชม.  ·  OT ' + Math.round((S.nO-S.oO)*100)/100 + ' ชม.' +
    '\nพักเที่ยงที่ตัดออก : ' + Math.round(S.lunchCut*100)/100 + ' ชม.' +
    '\nถ้าอนุมัติผ่าเที่ยงหมด จะเพิ่ม : ' + Math.round(S.crossHrs*100)/100 + ' ชม.' +
    '\n-------------------------------------------------' +
    '\nไฟล์รายงาน : ' + ss.getUrl() +
    '\nใช้เวลา ' + Math.round((new Date().getTime()-t0)/1000) + ' วินาที' +
    '\n=================================================\n';
  Logger.log(msg);
  return msg;
}

/* ============================================================================
 *  ส่วนที่ 2 — ตรวจหาสาเหตุของส่วนต่าง (โหมดอ่านอย่างเดียวเหมือนเดิม)
 *
 *  ทำไมต้องมี : รายงานแรกบอกว่า "ต่าง −118.37 ชม." แต่บอกไม่ได้ว่ามาจากอะไร
 *  ตัวนี้แยกให้เป็น 3 สาเหตุ + ตรวจสอบตัวเองก่อนว่าเครื่องคิดตรงกับของเดิมจริงไหม
 * ============================================================================ */

/* ---- กฎปัดเวลา "ของเดิม" (คัดลอกจาก jobtrack_apps_script.gs v4.2 ตรง ๆ) ---- */
function rcOldSnapIn_(m) {
  if (m <= 420) return m;
  if (m <= 495) return 480;
  if (m <  715) return m;
  if (m <= 725) return 720;
  if (m <  770) return m;
  if (m <= 795) return 780;
  return m;
}
function rcOldSnapOut_(m) {
  if (m <= 720)  return m;
  if (m <= 774)  return 720;
  if (m <= 785)  return 780;
  if (m <  1015) return m;
  if (m <= 1049) return 1020;
  return m;
}

/* เครื่องคิดแบบยืดหยุ่น : เลือกได้ว่าใช้กฎปัดชุดไหน และนับพักเที่ยงเป็น OT หรือไม่นับ */
function rcCalcMode_(inRaw, outRaw, dateStr, isMonthly, calMap, snapMode, lunchAsOT) {
  var r = { n:0, o:0, lunch:0, err:'' };
  var i0 = rcMin_(inRaw), o0 = rcMin_(outRaw);
  if (i0 < 0) { r.err = 'ไม่มีเวลาเข้า'; return r; }
  if (o0 < 0) { r.err = 'ไม่มีเวลาออก'; return r; }

  /* snapMode : 'none' = ไม่ปัดเลย (แบบที่ระบบจริงทำ)  'old' = กฎเดิม  'new' = กฎ v5 */
  var iM, oM;
  if      (snapMode === 'none') { iM = i0;              oM = o0; }
  else if (snapMode === 'old')  { iM = rcOldSnapIn_(i0); oM = rcOldSnapOut_(o0); }
  else                          { iM = rcSnapIn_(i0);    oM = rcSnapOut_(o0, iM); }

  if (snapMode === 'new') { if (o0 < i0) oM += 1440; }   /* ของใหม่ดูจากเวลาดิบ */
  else                    { if (oM < iM) oM += 1440; }   /* ของเดิมดูจากเวลาที่เก็บในชีต */
  if (oM <= iM) { r.err = 'ปัดแล้วออกก่อนเข้า'; return r; }

  var cursor = iM, guard = 0;
  while (cursor < oM && guard < 8) {
    var off = Math.floor(cursor / 1440), base = off * 1440;
    var segEnd = Math.min(oM, base + 1440);
    var dStr = off === 0 ? rcKey_(dateStr) : rcAddDay_(dateStr, off);
    var holiday = rcKind_(calMap[dStr] || '') !== 'ปกติ';
    var lo = cursor - base, hi = segEnd - base;
    var bands = [[0,480,'OT'],[480,720,'N'],[720,780,'L'],[780,1020,'N'],[1020,1440,'OT']];
    for (var b = 0; b < bands.length; b++) {
      var a = Math.max(lo, bands[b][0]), z = Math.min(hi, bands[b][1]);
      if (z <= a) continue;
      var mins = z - a, zone = bands[b][2];
      if (zone === 'L') { r.lunch += mins; if (lunchAsOT) r.o += mins; continue; }
      if (zone === 'N') { if (holiday && !isMonthly) r.n += mins; else r.n += mins; }
      else r.o += mins;
    }
    cursor = segEnd; guard++;
  }
  return r;
}

function runRecheckDetail() {
  var sh = SpreadsheetApp.openById(RC.LOG_ID).getSheetByName(RC.TAB);
  var v = sh.getDataRange().getValues();
  var calMap = rcLoadCal_(), C = RC.C;

  var same = 0, diffPort = 0, portWorst = [];
  var hErr = 0, hLunch = 0, hSnap = 0, errRows = [], top = [];

  for (var i = 1; i < v.length; i++) {
    var row = v[i];
    if (String(row[C.STATUS]).trim() !== 'Check Out') continue;
    var n = Number(row[C.PCOUNT]) || 1; if (n < 1) n = 1;
    var isMonthly = String(row[C.TYPE] || '').indexOf('รายเดือน') >= 0;
    var dateStr = String(row[C.DATE] || '').trim();
    var IN = row[C.IN], OUT = row[C.OUT];

    var oldSheet = (Number(row[C.HNORM]) || 0) + (Number(row[C.HOT]) || 0);

    /* ★ ระบบจริงปัดเวลา "ตอนสแกน" แล้วเก็บเวลาที่ปัดแล้วลงชีต
          ตอนคำนวณชั่วโมงมันไม่ปัดซ้ำ → ด่าน 0 จึงต้องเทียบกับโหมด 'none' */
    var A = rcCalcMode_(IN, OUT, dateStr, isMonthly, calMap, 'none', true);   /* = ระบบจริง */
    var B = rcCalcMode_(IN, OUT, dateStr, isMonthly, calMap, 'none', false);  /* + ตัดพักเที่ยง */
    var D = rcCalcMode_(IN, OUT, dateStr, isMonthly, calMap, 'new',  false);  /* + กฎปัดใหม่ */

    var tA = rcDec_((A.n + A.o) / n), tB = rcDec_((B.n + B.o) / n), tD = rcDec_((D.n + D.o) / n);

    /* ด่าน 0 : เครื่องคิดของผม (กฎเดิม) ต้องตรงกับเลขที่อยู่ในชีตอยู่แล้ว */
    var gap = Math.round((tA - oldSheet) * 100) / 100;
    if (Math.abs(gap) <= 0.02) same++;
    else {
      diffPort++;
      if (portWorst.length < 10)
        portWorst.push('  แถว ' + (i+1) + ' ' + dateStr + ' ' + String(row[C.EMP]) +
                       ' ' + String(IN) + '-' + String(OUT) +
                       ' | ชีต ' + oldSheet + ' | ผมคิดได้ ' + tA + ' | ต่าง ' + gap);
    }

    if (D.err) {
      hErr += (0 - oldSheet);
      if (errRows.length < 25)
        errRows.push('  แถว ' + (i+1) + ' ' + dateStr + ' ' + String(row[C.EMP]) + ' ' +
                     String(row[C.NAME]||'').substring(0,18) +
                     ' | เข้า ' + (String(IN)||'ว่าง') + ' ออก ' + (String(OUT)||'ว่าง') +
                     ' | เดิมมี ' + oldSheet + ' ชม. | ' + D.err);
      continue;
    }
    hLunch += (tB - tA);
    hSnap  += (tD - tB);

    var dd = Math.round((tD - oldSheet) * 100) / 100;
    if (Math.abs(dd) >= 0.01)
      top.push({ s: '  แถว ' + (i+1) + ' ' + dateStr + ' ' + String(row[C.EMP]) +
                    ' ' + String(IN) + '-' + String(OUT) +
                    ' | เดิม ' + oldSheet + ' → ใหม่ ' + tD + ' | ' + dd, d: Math.abs(dd) });
  }

  top.sort(function (a, b) { return b.d - a.d; });
  var R = function (x) { return Math.round(x * 100) / 100; };

  var msg =
    '\n========== ตรวจสาเหตุส่วนต่าง ' + RC.VER + ' — งวด ' + rcTab_().replace('Job_Log_','') + ' ==========' +
    '\n(ถ้าไม่ขึ้น v5.2 แปลว่ายังรันโค้ดเก่า — clasp push ยังไม่ขึ้น)' +
    '\n\n[ ด่าน 0 ] เครื่องคิดของผมตรงกับระบบเดิมไหม (ฐานเทียบ = ไม่ปัดเวลา)' +
    '\n  ตรงเป๊ะ   : ' + same + ' แถว' +
    '\n  ไม่ตรง    : ' + diffPort + ' แถว' +
    (diffPort ? '\n  ⚠ ถ้าเลขนี้เยอะ แปลว่าผมอ่านกฎเดิมผิด อย่าเพิ่งเชื่อรายงาน\n' + portWorst.join('\n') : '  ✅') +
    '\n\n[ ส่วนต่างแยกตามสาเหตุ ] หน่วย: ชั่วโมง' +
    '\n  ① แถวที่คิดไม่ได้ (⛔)   : ' + R(hErr) +
    '\n  ② ตัดพักเที่ยงออก        : ' + R(hLunch) +
    '\n  ③ กฎปัดเวลาใหม่          : ' + R(hSnap) +
    '\n  ─────────────────────────────────' +
    '\n  รวม                      : ' + R(hErr + hLunch + hSnap) +
    '\n\n[ แถวที่คิดไม่ได้ ⛔ ] — ต้องแก้มือก่อน ไม่ใช่ของหาย' +
    '\n' + (errRows.join('\n') || '  ไม่มี') +
    '\n\n[ 15 แถวที่เปลี่ยนเยอะสุด ]' +
    '\n' + top.slice(0, 15).map(function (x) { return x.s; }).join('\n') +
    '\n=====================================================\n';
  Logger.log(msg);
  return msg;
}


/* ============================================================================
 *  ★★ ส่วนกลาง — ใช้ร่วมกันทั้ง JOBTRACK และ Hub
 *
 *  ไฟล์นี้ถูกส่งขึ้นทั้ง 2 โปรเจกต์ (ต้นฉบับมีไฟล์เดียว ก๊อปตอน deploy)
 *  เพื่อให้ "เครื่องคิดเลขมีเครื่องเดียว" ทั้งระบบ
 *  ห้ามก๊อปโค้ดส่วนนี้ไปวางที่อื่น ถ้าจะแก้กฎ ให้แก้ที่ไฟล์นี้ที่เดียว
 * ========================================================================== */

/* ตำแหน่งคอลัมน์ผลคำนวณ (1-based) */
var RC_AC = { IN:25, OUT:26, AM:27, PM:28, WORK:29,
              OT1:30, OT15:31, OT2:32, OT3:33, TICK:34, STAT:35, NOTE:36,
              HOURTYPE:21, E:5, V:22, W:23, X:24 };

var RC_HTYPE = {
  '1':  '1. ชั่วโมงวันทำงานปกติ',
  '3':  '3. ชั่วโมงทำงานโอทีวันทำงานปกติ',
  '2A': '2A. ชั่วโมงวันทำงานหยุด (วันหยุดทั่วไป)',
  '2B': '2B. ชั่วโมงวันทำงานหยุดนักขัตฤกษ์',
  '4':  '4. ชั่วโมงทำงานโอทีวันหยุด/วันหยุดนักขัตฤกษ์ *3'
};

/** ป้ายประเภทชั่วโมง คอลัมน์ U — ถ้อยคำชุดเดียวกับที่ JOBTRACK เคยใช้ */
function rcHourType_(r, dayTypeVal) {
  if (!r || r.err) return '-';
  var hol = (rcKind_(dayTypeVal) === 'นักขัตฤกษ์') ? '2B' : '2A';
  var got = {};
  if (r.hNormal > 0)          got['1'] = true;
  if (r.ot1 > 0 || r.ot2 > 0) got[hol] = true;
  if (r.ot15 > 0)             got['3'] = true;
  if (r.ot3 > 0)              got['4'] = true;
  var parts = [];
  ['1', '2A', '2B', '3', '4'].forEach(function (c) { if (got[c]) parts.push(RC_HTYPE[c]); });
  return parts.join(' + ') || '-';
}

/** ข้อความสถานะ คอลัมน์ AI — บอกทุกเรื่องของแถวนั้น ไม่ใช่เรื่องเดียวแล้วกลบที่เหลือ */
function rcStatus_(r, n, pCol, collide, tick) {
  var H = function (m) { return rcDec_(m / n); };
  var bad = [], info = [];
  if (r.err)   bad.push('⛔ ' + r.err);
  if (collide) bad.push('⛔ รหัสรอบงานชนกับพนักงานคนอื่น — เวลาเข้าอาจไม่ใช่ของคนนี้ ให้ตรวจจากรูปสแกน');
  if (pCol && n !== pCol) bad.push('⚠ แถวซ้ำ — รอบนี้มี ' + n + ' แถว แต่คอลัมน์ P บอก ' + pCol);
  /* ★ OT เลยกรอบเวลา OT มาตรฐาน
       กรอบของบริษัท : 17:00–19:30 (2.5) · พัก 19:30–20:00 · 20:00–00:00 (4.0) = 6.5 ชม.
       ทุกอย่างที่อยู่ในกรอบนี้ = ปกติ ห้ามขึ้นคำว่า "เกิน" ให้ HR สับสน
       ที่เรียกว่าเลยกรอบมีสองแบบ
         · r.amOT  = OT ก่อน 08:00 หรือหลังเที่ยงคืน — อยู่นอกกรอบทั้งก้อน
         · r.pmOT  ที่เกิน 6.5 ชม. = มี OT เย็นมากกว่าหนึ่งวันในแถวเดียว
       กะเช้า/กะกลางคืนยังไม่ได้ตั้งกฎ ตอนนี้จึงติดธงไว้ให้ HR ดูก่อน ไม่ตัดชั่วโมงทิ้ง */
  var otOut = r.amOT + Math.max(0, r.pmOT - RC.OT_MAX * 60);
  if (otOut > 0) {
    bad.push('⚠ OT เลยกรอบ ' + rcDec_(otOut / n) +
             ' ชม. — กรอบ OT คือ 17:00–19:30 กับ 20:00–00:00');
  }
  if (r.crossLunch) {
    info.push(tick ? '☑ อนุมัติ OT ผ่าเที่ยงแล้ว · บวกคืนให้ 1 ชม.'
                   : 'ตัดพักเที่ยงให้แล้ว 1 ชม. · ถ้าทำงานจริงให้ติ๊กช่อง AH');
  }
  if (r.brk) info.push('ตัดพักเย็น 19:30–20:00 ให้แล้ว ' + rcDec_(r.brk / n) + ' ชม.');
  if (r.lunchInGap) info.push('ช่องว่างคาบเวลาพักเที่ยง · หักพักให้แล้ว (ไม่ต้องติ๊ก AH)');
  if (r.minApplied) info.push('งานสั้น · คิดขั้นต่ำ 0.5 ชม.');

  /* ★ เวลาต่อเนื่อง — เป็น "Alert" ไม่ใช่ "ปัญหา"
     ชั่วโมงถูกรวมให้เรียบร้อยแล้ว ไม่ต้องรออนุมัติ ไม่ต้องมีใครมาแก้
     จึงใส่ไว้ฝั่ง info ไม่นับเป็นแถวติดธง (ไม่งั้นปิดงวดไม่ได้ทั้งที่ไม่มีอะไรผิด)
     แต่ติดเครื่องหมาย ⚠ ไว้ให้ HR กรองเจอ และนับยอดแยกให้ดูใน log */
  var gapAlert = false;
  if (r.chained) {
    if (r.gapAbs > RC.GAP_ALERT) {
      gapAlert = true;
      info.push('⚠ ห่างจากจ๊อบก่อนหน้า ' + r.gapAbs + ' นาที (สแกนเข้า ' + r.inScan +
                ' · นับให้ตั้งแต่ ' + r.inUse + ') — เวลาไม่หาย รวมเข้าจ๊อบนี้แล้ว');
    } else if (r.gapAbs > 0) {
      info.push('ต่อเวลาจากจ๊อบก่อนหน้า ' + r.gapAbs + ' นาที');
    } else {
      info.push('ต่อเวลาจากจ๊อบก่อนหน้า · เริ่มนับ ' + r.inUse);
    }
  }
  if (r.overlapPrev) bad.push('⛔ เวลาซ้อนกับจ๊อบก่อนหน้าทั้งช่วง — ดูรูปสแกนแล้วแก้ช่อง C หรือ D');

  return { bad: bad, info: info, flagged: bad.length > 0, gapAlert: gapAlert };
}

/**
 *  เขียนผลคำนวณลงแถวเดียว — ทางเดียวที่ระบบเขียนผลลัพธ์
 *  ทั้ง JOBTRACK (ตอนสแกนออก) และ Hub (ตอน HR แก้เวลา) เรียกตัวนี้เหมือนกัน
 *  ผลจึงออกมาเหมือนกันเป๊ะเสมอ ไม่มีทางเพี้ยนกันได้อีก
 */
function rcWriteRow_(sheet, row, r, n, dayTypeVal, statusText) {
  if (n < 1) n = 1;
  var H = function (m) { return rcDec_(m / n); };
  var amH = H(r.amOT + r.amWork);
  var pmH = H(r.pmWork + r.pmOT + r.lunchOT);

  sheet.getRange(row, RC_AC.IN, 1, 9).setValues([[
    r.err ? '' : r.inUse, r.err ? '' : r.outUse,
    amH, pmH, Math.round((amH + pmH) * 100) / 100,
    H(r.ot1), H(r.ot15), H(r.ot2), H(r.ot3)
  ]]);
  sheet.getRange(row, RC_AC.STAT).setValue(statusText);
  sheet.getRange(row, RC_AC.HOURTYPE).setValue(rcHourType_(r, dayTypeVal));

  /* E · V · W · X เป็นสูตรเสมอ ห้ามเป็นเลขตาย */
  sheet.getRange(row, RC_AC.E).setNumberFormat('0.00')
       .setFormula('=IF($Q' + row + '<>"Check Out","",AC' + row + ')');
  sheet.getRange(row, RC_AC.V).setNumberFormat('0.00')
       .setFormula('=IF($Q' + row + '<>"Check Out","",ROUND(AC' + row + '-W' + row + ',2))');
  sheet.getRange(row, RC_AC.W).setNumberFormat('0.00')
       .setFormula('=IF($Q' + row + '<>"Check Out","",AD' + row + '+AE' + row + '+AF' + row + '+AG' + row + ')');
  /* X = "ชม.คิดค่าแรง (เลิกใช้)" ซ่อนอยู่ ไม่มีใครอ่านแล้ว
     ให้สะท้อนค่าเดียวกับ E ไปเฉย ๆ — ห้ามใช้ AC+W เพราะ AC รวม OT อยู่แล้ว จะนับซ้ำ */
  sheet.getRange(row, RC_AC.X).setNumberFormat('0.00')
       .setFormula('=IF($Q' + row + '<>"Check Out","",AC' + row + ')');
}
