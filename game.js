<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="theme-color" content="#04080f">
<title>تنس الطاولة 3D</title>
<style>
* { box-sizing: border-box; margin: 0; padding: 0; }

html, body {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #04080f;
  color: #f8fafc;
  font-family: system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif;
  user-select: none;
  -webkit-user-select: none;
}

#scene {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
}

.is-hidden { display: none !important; }

.hud {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 10;
}

.hud-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 14px;
  flex-wrap: wrap;
}

.scoreboard {
  display: flex;
  align-items: center;
  gap: 12px;
  background: rgba(9,17,32,.82);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255,255,255,.14);
  border-radius: 16px;
  padding: 8px 16px;
}

.team {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 700;
}

.team-score {
  font-size: 1.25rem;
  color: #38bdf8;
  min-width: 18px;
  text-align: center;
}

.colon { opacity: .7; font-weight: 700; }

.meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: .8rem;
  color: #cbd5e1;
}

.dot { opacity: .6; }

.hud-bottom {
  position: fixed;
  bottom: 20px;
  left: 12px;
  right: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.serve-hint {
  background: rgba(9,17,32,.85);
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 999px;
  padding: 7px 14px;
  font-size: .85rem;
}

.banner {
  position: fixed;
  top: 22%;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(15,23,42,.92);
  border: 1px solid rgba(56,189,248,.35);
  border-radius: 14px;
  padding: 10px 22px;
  font-size: 1.05rem;
  font-weight: 700;
  z-index: 15;
}

.overlay {
  position: fixed;
  inset: 0;
  background: rgba(4,8,15,.72);
  backdrop-filter: blur(4px);
  display: grid;
  place-items: center;
  padding: 16px;
  z-index: 20;
  overflow-y: auto;
}

.panel {
  width: 100%;
  max-width: 480px;
  background: rgba(13,22,39,.95);
  border: 1px solid rgba(255,255,255,.14);
  border-radius: 22px;
  padding: 22px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: 0 20px 50px rgba(0,0,0,.5);
}

.panel-small { max-width: 400px; }
.panel-rules { max-width: 540px; max-height: 85vh; }

.logo {
  text-align: center;
  font-size: 2rem;
  font-weight: 800;
}

.logo em {
  font-style: normal;
  color: #38bdf8;
}

.tagline, .foot-hint {
  text-align: center;
  font-size: .86rem;
  color: #cbd5e1;
  line-height: 1.6;
}

.credits {
  text-align: center;
  font-size: .8rem;
  line-height: 1.7;
  color: #e2e8f0;
  background: rgba(255,255,255,.05);
  border-radius: 12px;
  padding: 10px 12px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.field-label {
  font-size: .86rem;
  color: #cbd5e1;
}

.segmented {
  display: grid;
  grid-template-columns: repeat(3,1fr);
  gap: 8px;
}

.segmented button, .chip, .btn, .icon-x, .tut-skip {
  pointer-events: auto;
  cursor: pointer;
  font-family: inherit;
  border: none;
  transition: .15s ease;
}

.segmented button {
  padding: 10px;
  border-radius: 12px;
  background: rgba(255,255,255,.08);
  color: #f8fafc;
  font-weight: 700;
}

.segmented button.is-active {
  background: #0284c7;
  color: white;
}

.actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.btn {
  padding: 12px 16px;
  border-radius: 14px;
  font-size: .95rem;
  font-weight: 700;
}

.btn-primary {
  background: #0284c7;
  color: white;
}

.btn-primary:hover { background: #0369a1; }

.btn-ghost {
  background: rgba(255,255,255,.08);
  color: #f8fafc;
}

.btn-ghost:hover { background: rgba(255,255,255,.14); }

.btn-serve {
  background: #16a34a;
  color: white;
  padding: 10px 22px;
}

.chip {
  padding: 8px 14px;
  border-radius: 12px;
  background: rgba(9,17,32,.85);
  color: #f8fafc;
  border: 1px solid rgba(255,255,255,.14);
  font-size: .82rem;
  font-weight: 700;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.icon-x {
  background: rgba(255,255,255,.08);
  color: #f8fafc;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  font-size: 1rem;
}

.rules-body, .go-sub {
  font-size: .92rem;
  line-height: 1.75;
  color: #e2e8f0;
  overflow-y: auto;
}

.panel-foot {
  display: flex;
  justify-content: flex-end;
}

.tut-card {
  width: 100%;
  max-width: 480px;
  background: rgba(13,22,39,.96);
  border: 1px solid rgba(255,255,255,.14);
  border-radius: 22px;
  padding: 22px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tut-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.tut-badge {
  background: rgba(56,189,248,.16);
  color: #38bdf8;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: .8rem;
  font-weight: 700;
}

.tut-dots {
  display: flex;
  gap: 6px;
}

.tut-title { font-size: 1.25rem; }

.tut-caption, .tut-body {
  font-size: .9rem;
  line-height: 1.7;
  color: #cbd5e1;
}

.tut-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 4px;
}

.tut-skip {
  background: transparent;
  color: #94a3b8;
  font-size: .84rem;
  text-decoration: underline;
  padding-top: 4px;
}

.banner.good { border-color: rgba(34,197,94,.55); }
.banner.bad { border-color: rgba(248,113,113,.55); }

.tut-dots .tut-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #475569;
}

.tut-dots .tut-dot.is-on {
  background: #38bdf8;
  transform: scale(1.25);
}

.win { color: #4ade80; font-weight: 800; }
.lose { color: #f87171; font-weight: 800; }

#startup-error {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 24px;
  background: #04080f;
  color: #f8fafc;
  text-align: center;
}

#startup-error.is-hidden { display: none !important; }

@media (max-width: 600px) {
  .hud-bar {
    padding: 8px;
    gap: 6px;
    justify-content: center;
  }

  .scoreboard {
    order: 3;
    width: 100%;
    justify-content: center;
    gap: 8px;
    padding: 7px 9px;
  }

  .chip { padding: 7px 10px; }
  .panel, .tut-card { padding: 18px; }
  .logo { font-size: 1.7rem; }
}
</style>
</head>

<body>

<canvas id="scene"></canvas>

<div id="startup-error" class="is-hidden">
  تعذّر تحميل مكتبة العرض ثلاثي الأبعاد. تأكدي من الاتصال بالإنترنت ثم أعيدي تحميل الصفحة.
</div>

<div id="hud" class="hud is-hidden">
  <div class="hud-bar">
    <button id="btn-rules-top" class="chip" type="button">قوانين وطريقة اللعب</button>

    <div class="scoreboard">
      <div class="team">
        <span class="team-name">أنت</span>
        <span class="team-score" id="score-player">0</span>
      </div>

      <div class="colon">:</div>

      <div class="team">
        <span class="team-score" id="score-ai">0</span>
        <span class="team-name">الخصم</span>
      </div>

      <div class="meta">
        <span id="games-line">الأشواط 0 - 0</span>
        <span class="dot">•</span>
        <span id="serve-line">الخدمة: أنت</span>
      </div>
    </div>

    <button id="btn-pause" class="chip" type="button">إيقاف مؤقت</button>
  </div>

  <div class="hud-bottom">
    <div id="serve-hint" class="serve-hint is-hidden">
      المس منطقة اللعب أو اضغط «أرسل الكرة»
    </div>

    <button id="btn-serve" class="btn btn-serve is-hidden" type="button">
      أرسل الكرة
    </button>
  </div>

  <div id="banner" class="banner is-hidden">
    <span id="banner-text"></span>
  </div>
</div>

<div id="menu" class="overlay">
  <div class="panel panel-menu">
    <h1 class="logo">تنس الطاولة <em>3D</em></h1>

    <p class="tagline">
      كرة الطاولة ثلاثية الأبعاد — تحكم باللمس أو الفأرة
    </p>

    <p class="credits">
      عمل طالبات ريناد العمودي-مشاعل المهري-اسيل محمد-ليتان فرحان-عيون ماجد-ايلاف
    </p>

    <div class="field">
      <span class="field-label">مستوى صعوبة الخصم</span>

      <div class="segmented" id="difficulty">
        <button type="button" data-level="easy" class="is-active">سهل</button>
        <button type="button" data-level="medium">متوسط</button>
        <button type="button" data-level="hard">محترف</button>
      </div>
    </div>

    <div class="actions">
      <button id="btn-start" class="btn btn-primary" type="button">
        ابدأ اللعب
      </button>

      <button id="btn-rules" class="btn btn-ghost" type="button">
        قوانين وطريقة اللعب
      </button>
    </div>

    <p class="foot-hint">
      للحصول على أفضل تجربة على الهاتف والآيباد، استخدم الوضع الأفقي (Landscape).
    </p>
  </div>
</div>

<div id="rules" class="overlay is-hidden">
  <div class="panel panel-rules">
    <div class="panel-head">
      <h2>قوانين وطريقة اللعب</h2>
      <button id="btn-rules-close" class="icon-x" type="button" aria-label="إغلاق">✕</button>
    </div>

    <div id="rules-body" class="rules-body">
      <p>• حرّك المضرب باللمس أو الفأرة لرد الكرة فوق الشبكة إلى ملعب الخصم.</p>
      <p>• عند دورك في الإرسال، المس منطقة اللعب أو اضغط «أرسل الكرة».</p>
      <p>• يفوز اللاعب بالنقطة إذا لمس الخصم الكرة خطأً أو خرجت الكرة من ملعبه أو لم تتجاوز الشبكة.</p>
      <p>• يُحسم الشوط عند الوصول إلى 11 نقطة بفارق نقطتين، والفوز بالمباراة يكون بحسم شوطين.</p>
    </div>

    <div class="panel-foot">
      <button id="btn-rules-ok" class="btn btn-primary" type="button">
        فهمت، لنبدأ
      </button>
    </div>
  </div>
</div>

<div id="pause" class="overlay is-hidden">
  <div class="panel panel-small">
    <h2>إيقاف مؤقت</h2>
    <p class="go-sub" id="pause-sub"></p>

    <div class="actions">
      <button id="btn-resume" class="btn btn-primary" type="button">متابعة اللعب</button>
      <button id="btn-restart" class="btn btn-ghost" type="button">إعادة المباراة</button>
      <button id="btn-pause-rules" class="btn btn-ghost" type="button">قوانين وطريقة اللعب</button>
      <button id="btn-quit" class="btn btn-ghost" type="button">الخروج للقائمة</button>
    </div>
  </div>
</div>

<div id="gameover" class="overlay is-hidden">
  <div class="panel panel-small">
    <h2 id="go-title">انتهت المباراة</h2>
    <p id="go-sub" class="go-sub"></p>

    <div class="actions">
      <button id="btn-again" class="btn btn-primary" type="button">إعادة اللعب</button>
      <button id="btn-menu" class="btn btn-ghost" type="button">القائمة الرئيسية</button>
    </div>
  </div>
</div>

<div id="tutorial" class="overlay is-hidden">
  <div class="tut-card">
    <div class="tut-top">
      <span class="tut-badge">شرح اللعبة</span>
      <span id="tut-dots" class="tut-dots"></span>
    </div>

    <h2 id="tut-title" class="tut-title"></h2>
    <p id="tut-caption" class="tut-caption"></p>
    <div id="tut-body" class="tut-body"></div>

    <div class="tut-actions">
      <button id="tut-prev" class="btn btn-ghost" type="button">السابق</button>
      <button id="tut-next" class="btn btn-primary" type="button">التالي</button>
    </div>

    <button id="tut-skip" class="tut-skip" type="button">
      تخطّي الشرح والبدء مباشرة
    </button>
  </div>
</div>

<script src="https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js"></script>

<script>
if (!window.THREE) {
  document.write(
    '<script src="https://unpkg.com/three@0.149.0/build/three.min.js"><\/script>'
  );
}
</script>

<script>
window.TT = window.TT || {};

if (!window.TT.AudioManager) {
  window.TT.AudioManager = function () {
    return {
      init: function () {},
      resume: function () {},
      click: function () {},
      hit: function () {},
      bounce: function () {},
      score: function () {},
      win: function () {},
      lose: function () {},
      tableBounce: function () {},
      netHit: function () {},
      let_: function () {},
      paddleHit: function () {},
      point: function () {}
    };
  };
}

if (!window.TT.Rules) {
  window.TT.Rules = {};
}

if (!window.TT.Tutorial) {
  window.TT.Tutorial = {
    steps: [],
    init: function () {}
  };
}
</script>

<script src="game.js"></script>
</body>
</html>
