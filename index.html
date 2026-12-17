<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="theme-color" content="#04080f">
<title>تنس الطاولة 3D</title>
<link rel="stylesheet" href="style.css">
</head>
<body>

<!-- شاشة اللعبة ثلاثية الأبعاد -->
<canvas id="scene"></canvas>

<!-- ==================== الواجهة أثناء اللعب ==================== -->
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
    <div id="serve-hint" class="serve-hint is-hidden">المس منطقة اللعب أو اضغط «أرسل الكرة»</div>
    <button id="btn-serve" class="btn btn-serve is-hidden" type="button">أرسل الكرة</button>
  </div>

  <div id="banner" class="banner is-hidden"><span id="banner-text"></span></div>
</div>

<!-- ==================== القائمة الرئيسية ==================== -->
<div id="menu" class="overlay">
  <div class="panel panel-menu">
    <h1 class="logo">تنس الطاولة <em>3D</em></h1>
    <p class="tagline">كرة الطاولة ثلاثية الأبعاد — تحكم باللمس أو الفأرة</p>
    <p class="credits">عمل طالبات ريناد العمودي-مشاعل المهري-اسيل محمد-ليتان فرحان-عيون ماجد-ايلاف</p>

    <div class="field">
      <span class="field-label">مستوى صعوبة الخصم</span>
      <div class="segmented" id="difficulty">
        <button type="button" data-level="easy" class="is-active">سهل</button>
        <button type="button" data-level="medium">متوسط</button>
        <button type="button" data-level="hard">محترف</button>
      </div>
    </div>

    <div class="actions">
      <button id="btn-start" class="btn btn-primary" type="button">ابدأ اللعب</button>
      <button id="btn-rules" class="btn btn-ghost" type="button">قوانين وطريقة اللعب</button>
    </div>

    <p class="foot-hint">للحصول على أفضل تجربة على الهاتف والآيباد، استخدم الوضع الأفقي (Landscape).</p>
  </div>
</div>

<!-- ==================== نافذة القوانين ==================== -->
<div id="rules" class="overlay is-hidden">
  <div class="panel panel-rules">
    <div class="panel-head">
      <h2>قوانين وطريقة اللعب</h2>
      <button id="btn-rules-close" class="icon-x" type="button" aria-label="إغلاق">✕</button>
    </div>
    <div id="rules-body" class="rules-body"></div>
    <div class="panel-foot">
      <button id="btn-rules-ok" class="btn btn-primary" type="button">فهمت، لنبدأ</button>
    </div>
  </div>
</div>

<!-- ==================== الإيقاف المؤقت ==================== -->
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

<!-- ==================== نهاية المباراة ==================== -->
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

<!-- ==================== الشرح التعليمي قبل اللعب (مع العرض 3D) ==================== -->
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
    <button id="tut-skip" class="tut-skip" type="button">تخطّي الشرح والبدء مباشرة</button>
  </div>
</div>

<!-- ==================== السكربتات ==================== -->
<script src="https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js"></script>
<script>
  // احتياطي في حال تعذّر تحميل الـ CDN الأول
  if (!window.THREE) {
    document.write('<script src="https://unpkg.com/three@0.149.0/build/three.min.js"><\/script>');
  }
</script>
<script src="audio.js"></script>
<script src="rules.js"></script>
<script src="game.js"></script>
</body>
</html>
