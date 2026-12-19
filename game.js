/* ============================================================
   game.js — تنس الطاولة 3D
   محرك العرض (Three.js) + فيزياء مبسطة + تحكم لمس/فأرة + ذكاء اصطناعي
   ============================================================ */
(function () {
  'use strict';

  var TT = window.TT || (window.TT = {});

  /* ============================================================
     1) الثوابت الفيزيائية والهندسية (وحدات حقيقية = متر)
     ============================================================ */
  var TABLE_LEN  = 2.74;                 // طول الطاولة
  var TABLE_WID  = 1.525;                // عرض الطاولة
  var TABLE_H    = 0.76;                 // ارتفاع سطح اللعب
  var TABLE_T    = 0.02;
  var HALF_L     = TABLE_LEN / 2;
  var HALF_W     = TABLE_WID / 2;

  var NET_H      = 0.1525;               // ارتفاع الشبكة
  var NET_OVER   = 0.1525;               // امتداد الشبكة خارج الطاولة
  var NET_HALF_W = HALF_W + NET_OVER;

  var BALL_R     = 0.02;                 // نصف قطر الكرة (40mm)
  var PADDLE_R   = 0.075;                // نصف قطر المضرب

  var GRAVITY    = 9.81;
  var DRAG       = 0.045;                // مقاومة الهواء
  var MAGNUS     = 0.00055;              // معامل تأثير ماغنوس (الدوران)
  var REST_TABLE = 0.86;                 // معامل الارتداد عن الطاولة
  var REST_NET   = 0.30;
  var MAX_SPEED  = 11.5;

  var PLAYER_Z   = 1.30;                 // مستوى ضرب اللاعب
  var AI_Z       = -1.30;                // مستوى ضرب الخصم
  var WINDOW_BACK = 0.26;                // نافذة الضرب للخلف
  var WINDOW_FWD  = 0.58;                // نافذة الضرب للأمام
  var REACH      = 0.30;                 // نصف قطر التصادم بين المضرب والكرة (متسامح لسهولة الرد)

  var OUT_Z      = 1.88;
  var OUT_X      = 1.50;

  var PADDLE_X_LIMIT = HALF_W + 0.16;
  var PADDLE_Y_MIN   = 0.82;
  var PADDLE_Y_MAX   = 1.78;
  var PADDLE_MAX_SPD = 6.5;
  var SERVE_Z        = 1.15;
  var SERVE_Y        = 1.00;

  var DIFF = {
    easy:   { label: 'سهل',   speed: 1.20, predErr: 0.45, aimErr: 0.42, react: 0.55, tMin: 0.70, tMax: 0.90 },
    medium: { label: 'متوسط', speed: 1.95, predErr: 0.20, aimErr: 0.30, react: 0.34, tMin: 0.80, tMax: 0.98 },
    hard:   { label: 'محترف', speed: 3.00, predErr: 0.09, aimErr: 0.13, react: 0.14, tMin: 0.62, tMax: 0.78 }
  };

  var MATCH_GAMES = 2;                   // الفوز بشوطين

  /* ============================================================
     2) أدوات مساعدة
     ============================================================ */
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function other(s) { return s === 'player' ? 'ai' : 'player'; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function sign(v) { return v < 0 ? -1 : 1; }

  /* ============================================================
     3) الحالة العامة
     ============================================================ */
  var state = {
    mode: 'menu',            // menu | play | pause | over
    difficulty: 'easy',
    score: { player: 0, ai: 0 },
    games: { player: 0, ai: 0 },
    server: 'player',
    serveCount: 0,
    roundActive: false,
    serveReady: false,
    elapsed: 0
  };

  var ball = {
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    spin: new THREE.Vector3(),
    inPlay: false,
    phase: 'serve',          // serve | rally
    hitter: 'player',
    pending: null,           // من يجب أن يضرب الآن
    bouncesOnReceiver: 0,
    serveOwnBounces: 0
  };

  var player = {
    x: 0, y: 1.10, tx: 0, ty: 1.10,
    vx: 0, vy: 0,
    vel: new THREE.Vector2(),
    velSmooth: new THREE.Vector2()
  };

  var ai = {
    x: 0, y: 1.10, tx: 0, ty: 1.10,
    vel: new THREE.Vector2(),
    aimX: 0,
    reactTimer: 0
  };

  /* ============================================================
     4) مشهد Three.js
     ============================================================ */
  var scene, camera, renderer, clock;
  var ballMesh, playerPaddle, aiPaddle, focusPlane;
  var figure = null;                     // المجسّم التوضيحي (نفس شخصية اللاعب الخضراء)
  var figTutOpp = null;                  // شخصية الخصم في الشرح (نفس شخصية اللعب) لبيان الوضعيات
  var figAI = null;                      // شخصية الخصم أثناء اللعب
  var figPlayer = null;                  // شخصية اللاعب الكاملة (خضراء) أثناء اللعب
  var playerArm = null, aiArm = null;    // ذراعا اللاعب والخصم (تمسكان المضرب)
  var _DOWN = new THREE.Vector3(0, -1, 0);
  var _armW = new THREE.Vector3(), _armE = new THREE.Vector3(), _armD = new THREE.Vector3();
  var ready = false;

  var _v1 = new THREE.Vector3();
  var _v2 = new THREE.Vector3();
  var _v3 = new THREE.Vector3();
  var _prev = new THREE.Vector3();
  var _pred = new THREE.Vector3();
  var _predV = new THREE.Vector3();

  function initThree() {
    var canvas = $('scene');

    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    } else if ('outputEncoding' in renderer && THREE.sRGBEncoding) {
      renderer.outputEncoding = THREE.sRGBEncoding;
    }
    if (THREE.ColorManagement) THREE.ColorManagement.enabled = true;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050a12);
    scene.fog = new THREE.Fog(0x050a12, 7, 22);

    camera = new THREE.PerspectiveCamera(50, 1, 0.05, 60);
    clock = new THREE.Clock();

    focusPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -PLAYER_Z);
    raycaster.ray = raycaster.ray || new THREE.Ray();
  }

  /* ---------- الإضاءة ---------- */
  function buildLights() {
    var ambient = new THREE.AmbientLight(0x93a9c4, 0.55);
    scene.add(ambient);

    var hemi = new THREE.HemisphereLight(0xd8ecff, 0x1a2534, 0.75);
    hemi.position.set(0, 6, 0);
    scene.add(hemi);

    var key = new THREE.DirectionalLight(0xffffff, 1.15);
    key.position.set(3.2, 6.4, 3.6);
    key.castShadow = true;
    key.shadow.mapSize.width = 2048;
    key.shadow.mapSize.height = 2048;
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 18;
    key.shadow.camera.left = -2.6;
    key.shadow.camera.right = 2.6;
    key.shadow.camera.top = 2.6;
    key.shadow.camera.bottom = -2.6;
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = 0.012;
    scene.add(key);
    scene.add(key.target);
    key.target.position.set(0, 0.7, 0);

    var fill = new THREE.DirectionalLight(0x9dc4ff, 0.38);
    fill.position.set(-4.0, 3.4, -3.0);
    scene.add(fill);

    // إضاءة صالة داخلية إضافية
    var warm = new THREE.PointLight(0xffd9a8, 0.65, 12, 2);
    warm.position.set(0, 3.4, 4.2);
    scene.add(warm);
  }

  /* ---------- الملعب والجدران ---------- */
  function buildRoom() {
    var floorMat = new THREE.MeshStandardMaterial({ color: 0x11202f, roughness: 0.92, metalness: 0.02 });
    var floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    scene.add(floor);

    // أرضية ملونة داكنة تحت الطاولة (لمسة صالة رياضية)
    var courtMat = new THREE.MeshStandardMaterial({ color: 0x16324a, roughness: 0.85 });
    var court = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 10.5), courtMat);
    court.rotation.x = -Math.PI / 2;
    court.position.set(0, 0.004, 0);
    court.receiveShadow = true;
    scene.add(court);

    var lineMat = new THREE.MeshBasicMaterial({ color: 0x2f6da3 });
    var l1 = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 0.05), lineMat);
    l1.rotation.x = -Math.PI / 2;
    l1.position.set(0, 0.006, HALF_L + 1.2);
    scene.add(l1);
    var l2 = l1.clone();
    l2.position.set(0, 0.006, -(HALF_L + 1.2));
    scene.add(l2);
  }

  /* ---------- الطاولة ---------- */
  function buildTable() {
    var topMat = new THREE.MeshStandardMaterial({ color: 0x14507d, roughness: 0.55, metalness: 0.06 });
    var top = new THREE.Mesh(new THREE.BoxGeometry(TABLE_WID, TABLE_T, TABLE_LEN), topMat);
    top.position.set(0, TABLE_H - TABLE_T / 2, 0);
    top.castShadow = true;
    top.receiveShadow = true;
    scene.add(top);

    // حرف الطاولة الجانبي
    var edgeMat = new THREE.MeshStandardMaterial({ color: 0x0b2f4d, roughness: 0.7 });
    var edge = new THREE.Mesh(new THREE.BoxGeometry(TABLE_WID + 0.04, 0.045, TABLE_LEN + 0.04), edgeMat);
    edge.position.set(0, TABLE_H - TABLE_T - 0.0225, 0);
    scene.add(edge);

    // الخطوط البيضاء
    var lineMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.5, emissive: 0xffffff, emissiveIntensity: 0.08
    });
    var lw = 0.02, lh = 0.0022, ly = TABLE_H + 0.0012;

    var mkLine = function (w, d, x, z) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, lh, d), lineMat);
      m.position.set(x, ly, z);
      scene.add(m);
    };
    mkLine(lw, TABLE_LEN, -HALF_W, 0);
    mkLine(lw, TABLE_LEN, HALF_W, 0);
    mkLine(TABLE_WID + lw, lw, 0, -HALF_L);
    mkLine(TABLE_WID + lw, lw, 0, HALF_L);
    mkLine(lw, TABLE_LEN, 0, 0);           // خط المنتصف

    // الأرجل
    var legMat = new THREE.MeshStandardMaterial({ color: 0x1d2b3a, roughness: 0.6, metalness: 0.35 });
    var legH = TABLE_H - TABLE_T - 0.045;
    var legGeo = new THREE.BoxGeometry(0.055, legH, 0.055);
    var lx = HALF_W - 0.16, lz = HALF_L - 0.24;
    [[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]].forEach(function (p) {
      var leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(p[0], legH / 2, p[1]);
      leg.castShadow = true;
      scene.add(leg);
    });
    var bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, HALF_L * 2 - 0.5), legMat);
    bar.position.set(-lx, legH * 0.42, 0);
    scene.add(bar);
    var bar2 = bar.clone();
    bar2.position.x = lx;
    scene.add(bar2);

    // الشبكة
    var netMat = new THREE.MeshStandardMaterial({
      color: 0x0e1822, roughness: 0.85, transparent: true, opacity: 0.72, side: THREE.DoubleSide
    });
    var net = new THREE.Mesh(new THREE.PlaneGeometry(NET_HALF_W * 2, NET_H), netMat);
    net.position.set(0, TABLE_H + NET_H / 2, 0);
    net.castShadow = true;
    scene.add(net);

    var bandMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, emissive: 0xffffff, emissiveIntensity: 0.12 });
    var band = new THREE.Mesh(new THREE.BoxGeometry(NET_HALF_W * 2, 0.016, 0.007), bandMat);
    band.position.set(0, TABLE_H + NET_H, 0);
    band.castShadow = true;
    scene.add(band);

    var postMat = new THREE.MeshStandardMaterial({ color: 0x24384c, roughness: 0.5, metalness: 0.5 });
    var postGeo = new THREE.CylinderGeometry(0.012, 0.014, NET_H, 14);
    [-1, 1].forEach(function (s) {
      var post = new THREE.Mesh(postGeo, postMat);
      post.position.set(s * NET_HALF_W, TABLE_H + NET_H / 2, 0);
      post.castShadow = true;
      scene.add(post);
    });
  }

  /* ---------- المضرب ---------- */
  function makePaddle() {
    var g = new THREE.Group();

    var woodMat  = new THREE.MeshStandardMaterial({ color: 0xc79a63, roughness: 0.7 });
    var redMat   = new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.62 });
    var blackMat = new THREE.MeshStandardMaterial({ color: 0x14181d, roughness: 0.62 });

    // الوجه المواجه للكرة (-z) أحمر، والخلف أسود
    var blade = new THREE.Mesh(
      new THREE.CylinderGeometry(PADDLE_R, PADDLE_R, 0.013, 40),
      [woodMat, blackMat, redMat]    // [الجانب، +z، -z]
    );
    blade.rotation.x = Math.PI / 2;
    blade.castShadow = true;
    g.add(blade);

    var handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.016), woodMat);
    handle.position.set(0, -PADDLE_R - 0.042, 0);
    handle.castShadow = true;
    g.add(handle);

    var collar = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.022, 0.018), blackMat);
    collar.position.set(0, -PADDLE_R - 0.004, 0);
    g.add(collar);

    return g;
  }

  /* ---------- الكرة ---------- */
  function buildBall() {
    var mat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.42, metalness: 0.0,
      emissive: 0xfff4d6, emissiveIntensity: 0.14
    });
    ballMesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 22, 16), mat);
    ballMesh.castShadow = true;
    scene.add(ballMesh);

    // مؤشر أرضي خفيف يساعد اللاعب على تقدير مكان سقوط الكرة
    var marker = new THREE.Mesh(
      new THREE.RingGeometry(BALL_R * 1.5, BALL_R * 2.4, 20),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    marker.rotation.x = -Math.PI / 2;
    marker.name = 'ball-marker';
    ballMesh.userData.marker = marker;
    scene.add(marker);
  }

  /* ---------- المجسّم التوضيحي (لاعب ثلاثي الأبعاد يمسك المضرب) ---------- */
  function buildFigure(withPaddle, shirtColor) {
    var g = new THREE.Group();

    var skin   = new THREE.MeshStandardMaterial({ color: 0xe3b08a, roughness: 0.72 });
    var shirt  = new THREE.MeshStandardMaterial({ color: (shirtColor || 0x2f6fd0), roughness: 0.78 });
    var shorts = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.82 });
    var shoe   = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });

    function cyl(rt, rb, h, mat, seg) {
      var m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 14), mat);
      m.castShadow = true;
      return m;
    }
    function ball(r, mat) {
      var m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat);
      m.castShadow = true;
      return m;
    }

    // الجزء العلوي (جذع + رأس + ذراعان) — يدور عند الحوض للميلان
    var upper = new THREE.Group();
    upper.position.set(0, 0.92, 0);
    g.add(upper);

    var torso = cyl(0.155, 0.14, 0.46, shirt, 16);
    torso.position.y = 0.23;
    upper.add(torso);

    var chest = ball(0.16, shirt);
    chest.scale.set(1, 0.72, 0.8);
    chest.position.y = 0.44;
    upper.add(chest);

    var neck = cyl(0.05, 0.05, 0.07, skin);
    neck.position.y = 0.55;
    upper.add(neck);

    var head = ball(0.115, skin);
    head.position.y = 0.66;
    upper.add(head);

    function makeArm(side) {
      var shoulder = new THREE.Group();
      shoulder.position.set(side * 0.20, 0.45, 0);
      upper.add(shoulder);

      var joint = ball(0.062, shirt);
      shoulder.add(joint);

      var upperArm = cyl(0.055, 0.05, 0.28, skin);
      upperArm.position.y = -0.14;
      shoulder.add(upperArm);

      var elbow = new THREE.Group();
      elbow.position.y = -0.28;
      shoulder.add(elbow);

      var foreArm = cyl(0.048, 0.042, 0.26, skin);
      foreArm.position.y = -0.13;
      elbow.add(foreArm);

      var hand = new THREE.Group();
      hand.position.y = -0.27;
      elbow.add(hand);
      hand.add(ball(0.05, skin));

      return { shoulder: shoulder, elbow: elbow, hand: hand };
    }
    var armR = makeArm(1);
    var armL = makeArm(-1);

    // المضرب في اليد اليمنى (مقبضه في الكف والوجه للأعلى)
    var paddle = null;
    if (withPaddle !== false) {
      paddle = makePaddle();
      paddle.scale.setScalar(0.92);
      paddle.position.set(0, 0.115, 0);
      armR.hand.add(paddle);
    }

    function makeLeg(side) {
      var hip = new THREE.Group();
      hip.position.set(side * 0.10, 0.92, 0);
      hip.rotation.z = side * 0.06;
      g.add(hip);

      var thigh = cyl(0.075, 0.065, 0.46, shorts);
      thigh.position.y = -0.23;
      hip.add(thigh);

      var knee = new THREE.Group();
      knee.position.y = -0.46;
      hip.add(knee);

      var shin = cyl(0.06, 0.05, 0.44, skin);
      shin.position.y = -0.22;
      knee.add(shin);

      var foot = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, 0.22), shoe);
      foot.position.set(0, -0.44, -0.05);
      foot.castShadow = true;
      knee.add(foot);

      return { hip: hip, knee: knee };
    }
    var legR = makeLeg(1);
    var legL = makeLeg(-1);

    g.traverse(function (o) { if (o.isMesh) o.castShadow = true; });

    return {
      group: g, upper: upper,
      shoulderR: armR.shoulder, elbowR: armR.elbow,
      shoulderL: armL.shoulder, elbowL: armL.elbow,
      hipR: legR.hip, kneeR: legR.knee,
      hipL: legL.hip, kneeL: legL.knee,
      paddle: paddle
    };
  }

  // الوضعيات (القيم بالراديان): upX يميل الجذع للأمام بالسالب، shR/shL زوايا الكتف [x,y,z]
  var FIG_POSES = {
    ready: {
      upX: -0.18, upY: 0,
      shR: [0.80, 0, 0.18], elR: 0.80,
      shL: [0.45, 0, -0.18], elL: 0.55,
      hipX: 0.12, kneeX: -0.42,
      padX: -0.25, padZ: 0.15
    },
    forehand: {
      upX: -0.10, upY: -0.50,
      shR: [1.05, -0.15, 0.26], elR: 0.55,
      shL: [0.40, 0, -0.20], elL: 0.60,
      hipX: 0.08, kneeX: -0.38,
      padX: -0.15, padZ: 0.40
    },
    backhand: {
      upX: -0.12, upY: 0.42,
      shR: [0.95, 0.24, -0.05], elR: 1.10,
      shL: [0.45, 0, -0.15], elL: 0.55,
      hipX: 0.10, kneeX: -0.40,
      padX: -0.45, padZ: -0.30
    },
    shakehand: {
      upX: -0.16, upY: 0,
      shR: [0.85, 0, 0.22], elR: 0.85,
      shL: [0.45, 0, -0.18], elL: 0.55,
      hipX: 0.12, kneeX: -0.42,
      padX: -0.28, padZ: 0.0
    },
    penhold: {
      upX: -0.16, upY: 0,
      shR: [0.75, 0.10, 0.30], elR: 1.05,
      shL: [0.45, 0, -0.18], elL: 0.55,
      hipX: 0.12, kneeX: -0.42,
      padX: 0.85, padZ: -1.05
    },
    // وضعية الإرسال الأمامي (Forehand Serve): الجسم مستدير، اليد اليسرى ترمي الكرة
    serveFore: {
      upX: -0.14, upY: -0.34,
      shR: [1.20, -0.10, 0.22], elR: 0.75,
      shL: [1.40, 0, -0.26], elL: 1.15,
      hipX: 0.10, kneeX: -0.40,
      padX: -0.60, padZ: 0.28
    },
    // وضعية الإرسال الخلفي (Backhand Serve): الجسم مواجه، المضرب أمام الصدر
    serveBack: {
      upX: -0.12, upY: 0.30,
      shR: [1.05, 0.34, -0.12], elR: 1.30,
      shL: [1.40, 0, -0.26], elL: 1.15,
      hipX: 0.10, kneeX: -0.40,
      padX: -0.75, padZ: -0.38
    }
  };

  function applyFigurePose(name, dt, fig) {
    var f = fig || figure;
    if (!f) return;
    var p = FIG_POSES[name] || FIG_POSES.ready;
    var t = Math.min(1, dt * 6);
    f.upper.rotation.x = lerp(f.upper.rotation.x, p.upX, t);
    f.upper.rotation.y = lerp(f.upper.rotation.y, p.upY, t);
    f.shoulderR.rotation.x = lerp(f.shoulderR.rotation.x, p.shR[0], t);
    f.shoulderR.rotation.y = lerp(f.shoulderR.rotation.y, p.shR[1], t);
    f.shoulderR.rotation.z = lerp(f.shoulderR.rotation.z, p.shR[2], t);
    f.elbowR.rotation.x = lerp(f.elbowR.rotation.x, p.elR, t);
    f.shoulderL.rotation.x = lerp(f.shoulderL.rotation.x, p.shL[0], t);
    f.shoulderL.rotation.y = lerp(f.shoulderL.rotation.y, p.shL[1], t);
    f.shoulderL.rotation.z = lerp(f.shoulderL.rotation.z, p.shL[2], t);
    f.elbowL.rotation.x = lerp(f.elbowL.rotation.x, p.elL, t);
    f.hipR.rotation.x = lerp(f.hipR.rotation.x, p.hipX, t);
    f.hipL.rotation.x = lerp(f.hipL.rotation.x, p.hipX, t);
    f.kneeR.rotation.x = lerp(f.kneeR.rotation.x, p.kneeX, t);
    f.kneeL.rotation.x = lerp(f.kneeL.rotation.x, p.kneeX, t);
    if (f.paddle) {
      f.paddle.rotation.x = lerp(f.paddle.rotation.x, p.padX, t);
      f.paddle.rotation.z = lerp(f.paddle.rotation.z, p.padZ, t);
    }
  }

  /* ---------- ذراع مستقيمة تمسك المضرب (تُوجَّه كل إطار) ---------- */
  function makeArmRig(sleeveColor) {
    var g = new THREE.Group();
    var skin   = new THREE.MeshStandardMaterial({ color: 0xe3b08a, roughness: 0.72 });
    var shirt  = new THREE.MeshStandardMaterial({ color: (sleeveColor || 0x2f6fd0), roughness: 0.78 });

    // الذراع قطعة واحدة مستقيمة: الكتف عند y=0 والرسغ عند y=-1
    var arm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 1, 14), skin);
    arm.geometry.translate(0, -0.5, 0);
    arm.castShadow = true;

    // كتف مستدير (كم القميص) عند نقطة الارتكاز
    var shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.066, 14, 10), shirt);
    shoulder.castShadow = true;

    var hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 10), skin);
    hand.castShadow = true;

    g.add(shoulder, arm, hand);
    g.visible = false;
    scene.add(g);
    return { group: g, arm: arm, shoulder: shoulder, hand: hand };
  }

  // توجيه الذراع: مرتكزة عند الكتف وتمتد مستقيمة حتى رسغ المضرب (بلا انحناء)
  function aimArm(rig, shoulderPt, wristPt) {
    rig.group.position.copy(shoulderPt);
    _armD.subVectors(wristPt, shoulderPt);
    var len = _armD.length() || 0.001;
    _armD.multiplyScalar(1 / len);
    rig.group.quaternion.setFromUnitVectors(_DOWN, _armD);
    rig.arm.scale.y = len;                 // طول الذراع = المسافة الحقيقية (مستقيمة)
    rig.hand.position.set(0, -len, 0);
  }

  // إظهار/إخفاء وتحديث مواضع الممثلين حسب حالة اللعبة
  function refreshActors() {
    var m = state.mode;
    var tut = (m === 'tutorial');
    var figStep = tut && (tutDemo.type === 'stance' || tutDemo.type === 'grip' || tutDemo.type === 'serveStance');
    var play = (m === 'play' || m === 'pause' || m === 'over') || (tut && !figStep);
    var demoDuo = figStep;   // نفس شخصيتي اللعب تظهران في كل خطوات الوضعيات (6 و7 و8)

    if (figure) figure.visible = figStep;
    if (figTutOpp) figTutOpp.group.visible = demoDuo;   // نفس شخصيات اللعب تظهر معاً في الشرح
    if (figPlayer) figPlayer.group.visible = play;   // شخصية اللاعب الكاملة (خضراء)
    if (figAI) figAI.group.visible = play;
    if (playerArm) playerArm.group.visible = play;
    if (aiArm) aiArm.group.visible = play;

    // المضارب تظهر مع الشخصيات (يد اللاعب/الخصم تمسك المقبض)،
    // وتُخفى فقط في خطوات الوضعيات حيث يعرض المجسّم مضربه الخاص.
    playerPaddle.visible = !figStep;
    aiPaddle.visible = !figStep;
    ballMesh.visible = !figStep;
    var mk = ballMesh.userData.marker;
    if (mk && figStep) mk.visible = false;

    if (!play || !figAI) return;

    // شخصية الخصم تقف خلف الطاولة وتتحرك مع مضربها
    var aiZ = AI_Z - 0.48;
    figAI.group.position.set(ai.x, 0, aiZ);

    // شخصية اللاعب الكاملة (خضراء) عند حافة الطاولة القريبة، تتبع يد اللاعب
    // حتى تبقى الذراع مستقيمة وطبيعية الطول مهما تحرّك المضرب.
    var figX = clamp(player.x, -0.90, 0.90);
    var figZ = 1.74;
    if (figPlayer) {
      figPlayer.group.position.set(figX, 0, figZ);
      figPlayer.group.rotation.y = clamp(player.velSmooth.x * 0.018, -0.22, 0.22);
      figPlayer.upper.rotation.x = -0.12 + clamp(player.velSmooth.y * 0.04, -0.18, 0.18);
    }

    // ذراع اللاعب: ذراع مستقيمة من كتف شخصيته إلى مقبض المضرب
    _armE.set(figX + 0.18, 1.34, figZ - 0.06);
    _armW.set(player.x, player.y - 0.04, PLAYER_Z);
    aimArm(playerArm, _armE, _armW);

    // ذراع الخصم: ذراع مستقيمة من كتفه إلى مقبض مضربه
    _armE.set(ai.x - 0.18, 1.36, aiZ + 0.04);
    _armW.set(ai.x, ai.y - 0.04, AI_Z);
    aimArm(aiArm, _armE, _armW);
  }

  /* ============================================================
     5) التحكم (لمس + فأرة)
     ============================================================ */
  var raycaster = new THREE.Raycaster();
  var pointer = new THREE.Vector2();
  var hitPoint = new THREE.Vector3();
  var activePointerId = null;

  function toWorld(clientX, clientY) {
    var rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.ray.intersectPlane(focusPlane, hitPoint)) {
      player.tx = clamp(hitPoint.x, -PADDLE_X_LIMIT, PADDLE_X_LIMIT);
      player.ty = clamp(hitPoint.y, PADDLE_Y_MIN, PADDLE_Y_MAX);
    }
  }

  function bindControls() {
    var canvas = renderer.domElement;

    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    canvas.addEventListener('pointerdown', function (e) {
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      activePointerId = e.pointerId;
      if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (err) {} }
      audio.init();
      audio.resume();
      if (state.mode === 'play') {
        toWorld(e.clientX, e.clientY);
        // لمس/الضغط على منطقة اللعب يرسل الكرة عند وجود الخدمة
        if (state.serveReady && !ball.inPlay) playerServe();
      }
      e.preventDefault();
    }, { passive: false });

    canvas.addEventListener('pointermove', function (e) {
      if (state.mode !== 'play') return;
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      toWorld(e.clientX, e.clientY);
      e.preventDefault();
    }, { passive: false });

    function release(e) {
      if (e.pointerId === activePointerId) activePointerId = null;
    }
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerleave', function (e) { release(e); });

    window.addEventListener('keydown', function (e) {
      if (e.code === 'Space') {
        e.preventDefault();
        playerServe();
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (state.mode === 'play') pauseGame();
        else if (state.mode === 'pause') resumeGame();
      }
    });

    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 220); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && state.mode === 'play') pauseGame();
    });
  }

  /* ============================================================
     6) الفيزياء
     ============================================================ */
  function stepBall(dt) {
    _prev.copy(ball.pos);

    var speed = ball.vel.length();

    // تأثير ماغنوس (الدوران)
    _v1.crossVectors(ball.spin, ball.vel).multiplyScalar(MAGNUS);

    ball.vel.y -= GRAVITY * dt;
    ball.vel.addScaledVector(_v1, dt);
    ball.vel.multiplyScalar(Math.max(0, 1 - DRAG * speed * dt));
    if (ball.vel.length() > MAX_SPEED) ball.vel.setLength(MAX_SPEED);

    ball.pos.addScaledVector(ball.vel, dt);
    ball.spin.multiplyScalar(Math.max(0, 1 - 0.7 * dt));

    checkNet(_prev);
    if (!ball.inPlay) return;
    checkTable();
    if (!ball.inPlay) return;
    checkPaddles();
    if (!ball.inPlay) return;
    checkBounds();
  }

  function checkTable() {
    if (ball.vel.y > 0) return;
    if (ball.pos.y > TABLE_H + BALL_R) return;
    if (Math.abs(ball.pos.x) > HALF_W + 0.006) return;
    if (Math.abs(ball.pos.z) > HALF_L + 0.006) return;

    ball.pos.y = TABLE_H + BALL_R;
    var impact = Math.abs(ball.vel.y);
    ball.vel.y = impact * REST_TABLE;
    ball.vel.x *= 0.985;
    ball.vel.z *= 0.985;
    ball.spin.multiplyScalar(0.8);

    audio.tableBounce(impact);
    registerBounce(ball.pos.z > 0 ? 'player' : 'ai');
  }

  function registerBounce(side) {
    if (!ball.inPlay) return;

    if (ball.phase === 'serve') {
      if (side === ball.hitter) {
        ball.serveOwnBounces++;
        if (ball.serveOwnBounces > 1) {
          awardPoint(other(ball.hitter), 'إرسال غير صحيح');
        }
      } else {
        if (ball.serveOwnBounces === 0) {
          awardPoint(other(ball.hitter), 'لم ترتد الكرة في ملعبك');
        } else {
          ball.phase = 'rally';
          ball.bouncesOnReceiver = 1;
        }
      }
      return;
    }

    var receiver = other(ball.hitter);
    if (side === receiver) {
      ball.bouncesOnReceiver++;
      if (ball.bouncesOnReceiver >= 2) {
        awardPoint(ball.hitter, 'ارتداد مزدوج');
      }
    } else {
      awardPoint(receiver, 'ارتدت الكرة في ملعبك');
    }
  }

  function checkNet(prev) {
    if (prev.z * ball.pos.z >= 0) return;
    var t = prev.z / (prev.z - ball.pos.z);
    var cy = prev.y + (ball.pos.y - prev.y) * t;
    var cx = prev.x + (ball.pos.x - prev.x) * t;
    if (Math.abs(cx) > NET_HALF_W) return;
    if (cy > TABLE_H + NET_H + BALL_R) return;
    if (cy < TABLE_H - 0.10) return;

    audio.netHit();

    // ارتداد مرئي للكرة عن الشبكة
    ball.pos.z = sign(prev.z) * 0.055;
    ball.vel.z *= -REST_NET;
    ball.vel.y *= 0.35;
    ball.vel.x *= 0.5;

    if (ball.phase === 'serve') {
      // لمس الشبكة أثناء الإرسال = إعادة النقطة (Let)
      ball.inPlay = false;
      state.roundActive = false;
      showBanner('إعادة الإرسال — لمس الشبكة (Let)', 'neutral');
      audio.let_();
      var again = state.server;
      setTimeout(function () {
        if (state.mode !== 'play') return;
        state.server = again;
        newServe();
      }, 1200);
      return;
    }
    awardPoint(other(ball.hitter), 'لمست الشبكة');
  }

  function checkPaddles() {
    if (ball.pending === 'player') {
      if (ball.pos.z > PLAYER_Z - WINDOW_BACK && ball.pos.z < PLAYER_Z + WINDOW_FWD) {
        var dx = ball.pos.x - player.x, dy = ball.pos.y - player.y;
        if (dx * dx + dy * dy < REACH * REACH) playerHit();
      }
    } else if (ball.pending === 'ai') {
      if (ball.pos.z < AI_Z + WINDOW_BACK && ball.pos.z > AI_Z - WINDOW_FWD) {
        var ax = ball.pos.x - ai.x, ay = ball.pos.y - ai.y;
        if (ax * ax + ay * ay < REACH * REACH) aiHit();
      }
    }
  }

  function checkBounds() {
    if (ball.pos.y > 0.05 && Math.abs(ball.pos.z) < OUT_Z && Math.abs(ball.pos.x) < OUT_X) return;

    ball.inPlay = false;
    state.roundActive = false;

    if (ball.phase === 'rally' && ball.bouncesOnReceiver >= 1) {
      awardPoint(ball.hitter, 'لم تُعَد الكرة');
    } else {
      awardPoint(other(ball.hitter), ball.phase === 'serve' ? 'إرسال خارج الطاولة' : 'خرجت الكرة');
    }
  }

  // حل السرعة اللازمة للوصول من نقطة إلى هدف بزمن معيّن (قذيفة بسيطة)
  function solveVelocity(from, to, t, out) {
    return out.set(
      (to.x - from.x) / t,
      (to.y - from.y) / t + 0.5 * GRAVITY * t,
      (to.z - from.z) / t
    );
  }

  /* ---------- ضربات ---------- */
  function playerHit() {
    if (!ball.inPlay) return;

    var spd = player.velSmooth.length();
    var power = clamp(0.30 + spd / 3.2, 0, 1);
    var t = lerp(0.80, 0.44, power);

    // الاتجاه: حرف المضرب الذي لمس الكرة يحدد الجهة
    var off = ball.pos.x - player.x;
    var aimX = clamp(ball.pos.x + off * 2.6, -(HALF_W - 0.18), HALF_W - 0.18);
    var aimZ = -(0.50 + Math.random() * 0.55);

    _v2.set(aimX, TABLE_H, aimZ);
    solveVelocity(ball.pos, _v2, t, _v3);
    ball.vel.copy(_v3);

    // الدوران حسب حركة المضرب
    ball.spin.set(-player.velSmooth.y * 24, -player.velSmooth.x * 24, 0);
    if (ball.spin.length() > 170) ball.spin.setLength(170);

    ball.hitter = 'player';
    ball.pending = 'ai';
    ball.phase = 'rally';
    ball.bouncesOnReceiver = 0;

    audio.paddleHit(power);
    flashPaddle(playerPaddle);
  }

  function aiHit() {
    if (!ball.inPlay) return;

    var d = DIFF[state.difficulty];
    var t = rand(d.tMin, d.tMax);

    // يختار الخصم زاوية جديدة كل ضربة (يمين/يسار حسب المستوى)
    ai.aimX = (Math.random() * 2 - 1) * (HALF_W - 0.30);
    var aimX = clamp(ai.aimX + rand(-1, 1) * d.aimErr, -(HALF_W - 0.15), HALF_W - 0.15);
    var aimZ = 0.42 + Math.random() * 0.46;

    _v2.set(aimX, TABLE_H, aimZ);
    solveVelocity(ball.pos, _v2, t, _v3);
    ball.vel.copy(_v3);
    ball.spin.set(0, 0, 0);

    ball.hitter = 'ai';
    ball.pending = 'player';
    ball.phase = 'rally';
    ball.bouncesOnReceiver = 0;

    audio.paddleHit(0.55);
    flashPaddle(aiPaddle);
  }

  /* ---------- تنبؤ مسار الكرة (للذكاء الاصطناعي) ---------- */
  function predictAtZ(zTarget) {
    _pred.copy(ball.pos);
    _predV.copy(ball.vel);
    var dt = 0.008;
    for (var i = 0; i < 260; i++) {
      _predV.y -= GRAVITY * dt;
      var s = _predV.length();
      _predV.multiplyScalar(Math.max(0, 1 - DRAG * s * dt));
      _pred.addScaledVector(_predV, dt);
      if (_predV.y < 0 && _pred.y <= TABLE_H + BALL_R &&
          Math.abs(_pred.x) < HALF_W && Math.abs(_pred.z) < HALF_L) {
        _pred.y = TABLE_H + BALL_R;
        _predV.y = -_predV.y * REST_TABLE;
      }
      if (_predV.z >= 0) break;          // لم تعد الكرة قادمة نحو الخصم
      if (_pred.z <= zTarget) break;
      if (Math.abs(_pred.x) > OUT_X || _pred.y < 0) break;
    }
    return _pred;
  }

  /* ============================================================
     7) تحديث المضارب
     ============================================================ */
  function updatePlayerPaddle(dt) {
    var ox = player.x, oy = player.y;
    var dx = player.tx - player.x, dy = player.ty - player.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var step = Math.min(dist, PADDLE_MAX_SPD * dt);
    if (dist > 1e-6) {
      player.x += dx / dist * step;
      player.y += dy / dist * step;
    }
    player.vel.set((player.x - ox) / dt, (player.y - oy) / dt);
    player.velSmooth.lerp(player.vel, Math.min(1, dt * 16));
  }

  function updateAIPaddle(dt) {
    var d = DIFF[state.difficulty];

    if (ball.pending === 'ai' && ball.inPlay && ball.vel.z < 0) {
      if (ai.reactTimer <= 0) {
        var p = predictAtZ(AI_Z - 0.05);
        ai.tx = clamp(p.x + rand(-1, 1) * d.predErr, -PADDLE_X_LIMIT, PADDLE_X_LIMIT);
        ai.ty = clamp(p.y + rand(-1, 1) * d.predErr * 0.6, PADDLE_Y_MIN, PADDLE_Y_MAX);
      } else {
        ai.reactTimer -= dt;
      }
    } else {
      // وضع الاستعداد: العودة نحو المنتصف
      ai.tx = lerp(ai.tx, 0, Math.min(1, dt * 1.6));
      ai.ty = lerp(ai.ty, 1.05, Math.min(1, dt * 1.6));
    }

    var dx = ai.tx - ai.x, dy = ai.ty - ai.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var step = Math.min(dist, d.speed * dt);
    if (dist > 1e-6) {
      ai.x += dx / dist * step;
      ai.y += dy / dist * step;
    }
    ai.vel.set((dx === 0 ? 0 : dx / dist * step) / dt, (dy === 0 ? 0 : dy / dist * step) / dt);
  }

  var flash = { player: 0, ai: 0 };
  function flashPaddle(group) {
    if (group === playerPaddle) flash.player = 1; else flash.ai = 1;
  }

  function updateVisuals(dt) {
    // المضارب
    playerPaddle.position.set(player.x, player.y, PLAYER_Z);
    playerPaddle.rotation.z = clamp(-player.velSmooth.x * 0.10, -0.5, 0.5);
    playerPaddle.rotation.x = clamp(player.velSmooth.y * 0.10, -0.5, 0.5);

    aiPaddle.position.set(ai.x, ai.y, AI_Z);
    aiPaddle.rotation.z = clamp(ai.vel.x * 0.08, -0.5, 0.5);

    var k = 1 - Math.max(0, flash.player) * 0.16;
    playerPaddle.scale.setScalar(k);
    var k2 = 1 - Math.max(0, flash.ai) * 0.16;
    aiPaddle.scale.setScalar(k2);
    flash.player = Math.max(0, flash.player - dt * 6);
    flash.ai = Math.max(0, flash.ai - dt * 6);

    // الكرة
    ballMesh.position.copy(ball.pos);

    // مؤشر السقوط
    var marker = ballMesh.userData.marker;
    if (marker) {
      var onTable = Math.abs(ball.pos.x) < HALF_W + 0.2 && Math.abs(ball.pos.z) < HALF_L + 0.2;
      marker.visible = onTable && ball.pos.y > TABLE_H;
      marker.position.set(ball.pos.x, TABLE_H + 0.003, ball.pos.z);
      var sc = clamp(1 + (ball.pos.y - TABLE_H) * 0.9, 1, 2.6);
      marker.scale.setScalar(sc);
      marker.material.opacity = clamp(0.42 - (ball.pos.y - TABLE_H) * 0.25, 0.06, 0.42);
    }
  }

  /* ============================================================
     8) منطق اللعبة والنقاط
     ============================================================ */
  function awardPoint(winner, reason) {
    if (state.mode !== 'play' || !state.roundActive) return;

    state.roundActive = false;
    ball.inPlay = false;
    state.score[winner]++;

    audio.point(winner === 'player');
    showBanner((winner === 'player' ? 'نقطة لك!' : 'نقطة للخصم') + (reason ? ' — ' + reason : ''),
               winner === 'player' ? 'good' : 'bad');
    updateHUD();

    var s = state.score;
    var gameWon = null;
    if (s.player >= 11 && s.player - s.ai >= 2) gameWon = 'player';
    else if (s.ai >= 11 && s.ai - s.player >= 2) gameWon = 'ai';

    if (gameWon) {
      setTimeout(function () { onGameWon(gameWon); }, 900);
      return;
    }

    // تبديل الإرسال كل نقطتين (وكل نقطة عند 10-10)
    state.serveCount++;
    var decider = (s.player >= 10 && s.ai >= 10);
    if (state.serveCount >= (decider ? 1 : 2)) {
      state.serveCount = 0;
      state.server = other(state.server);
    }

    setTimeout(function () {
      if (state.mode === 'play') newServe();
    }, 1250);
  }

  function onGameWon(winner) {
    state.games[winner]++;
    updateHUD();

    if (state.games[winner] >= MATCH_GAMES) {
      state.mode = 'over';
      ball.inPlay = false;
      if (winner === 'player') { audio.win(); } else { audio.lose(); }
      showGameOver(winner);
    } else {
      audio.point(winner === 'player');
      showBanner('انتهى الشوط لصالح ' + (winner === 'player' ? 'أنت' : 'الخصم'), winner === 'player' ? 'good' : 'bad');
      setTimeout(function () {
        if (state.mode === 'play') startGame(false);
      }, 1700);
    }
  }

  /* ---------- الإرسال ---------- */
  function newServe() {
    ball.pos.set(0, SERVE_Y + 0.04, SERVE_Z * (state.server === 'player' ? 1 : -1));
    ball.vel.set(0, 0, 0);
    ball.spin.set(0, 0, 0);
    ball.inPlay = false;
    ball.phase = 'serve';
    ball.hitter = state.server;
    ball.pending = null;
    ball.bouncesOnReceiver = 0;
    ball.serveOwnBounces = 0;
    state.roundActive = false;
    ai.reactTimer = DIFF[state.difficulty].react;
    updateVisuals(0.016);

    if (state.server === 'player') {
      state.serveReady = true;
      $('btn-serve').classList.remove('is-hidden');
      $('serve-hint').classList.remove('is-hidden');
    } else {
      state.serveReady = false;
      $('btn-serve').classList.add('is-hidden');
      $('serve-hint').classList.add('is-hidden');
      setTimeout(function () {
        if (state.mode === 'play' && !ball.inPlay) aiServe();
      }, 950);
    }
  }

  function doServe(server) {
    var s = server === 'player' ? 1 : -1;
    var dir = -s;                            // الاتجاه نحو ملعب الخصم
    ball.pos.set(s * SERVE_Z * 0.06, SERVE_Y, SERVE_Z * s);
    ball.vel.set(rand(-0.25, 0.25) - (server === 'player' ? player.x : 0) * 1.0, -1.30, 3.05 * dir);
    ball.spin.set(0, 0, 0);
    ball.inPlay = true;
    ball.phase = 'serve';
    ball.hitter = server;
    ball.pending = other(server);
    ball.bouncesOnReceiver = 0;
    ball.serveOwnBounces = 0;
    state.roundActive = true;
    state.serveReady = false;

    audio.paddleHit(0.5);
    $('btn-serve').classList.add('is-hidden');
    $('serve-hint').classList.add('is-hidden');
  }

  function playerServe() {
    if (state.serveReady && !ball.inPlay && state.mode === 'play') doServe('player');
  }
  function aiServe() { if (!ball.inPlay && state.mode === 'play') doServe('ai'); }

  /* ============================================================
     9) الحلقة الرئيسية
     ============================================================ */
  var lastTime = 0;
  var accum = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    if (!ready) return;

    var dt = (now - lastTime) / 1000;
    lastTime = now;
    if (!isFinite(dt) || dt <= 0) dt = 0.016;
    dt = Math.min(dt, 0.05);
    state.elapsed += dt;

    if (state.mode === 'play') {
      updatePlayerPaddle(dt);
      updateAIPaddle(dt);
      updateVisuals(dt);

      if (ball.inPlay) {
        var steps = Math.max(1, Math.ceil(dt / 0.0016));
        var sdt = dt / steps;
        for (var i = 0; i < steps && ball.inPlay; i++) stepBall(sdt);
      }
    } else if (state.mode === 'tutorial') {
      // عرض توضيحي ثلاثي الأبعاد مرتبط بخطوة الشرح الحالية
      updateTutorialScene(dt);
    } else {
      // كاميرا متحركة بهدوء في القوائم والنهاية
      if (state.mode === 'menu' || state.mode === 'over') {
        camera.position.x = Math.sin(state.elapsed * 0.22) * 0.55;
        camera.lookAt(0, 0.92, -0.45);
      }
      updateVisuals(dt);
    }

    refreshActors();
    renderer.render(scene, camera);
  }

  /* ============================================================
     10) واجهة المستخدم
     ============================================================ */
  var bannerTimer = null;

  function showBanner(text, kind) {
    var el = $('banner');
    $('banner-text').textContent = text;
    el.className = 'banner ' + (kind || 'neutral');
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { el.classList.add('is-hidden'); }, 1700);
  }

  function updateHUD() {
    $('score-player').textContent = state.score.player;
    $('score-ai').textContent = state.score.ai;
    $('games-line').textContent = 'الأشواط ' + state.games.player + ' - ' + state.games.ai;
    $('serve-line').textContent = 'الخدمة: ' + (state.server === 'player' ? 'أنت' : 'الخصم');
  }

  function setMode(mode) {
    state.mode = mode;
    var playing = mode === 'play';
    $('hud').classList.toggle('is-hidden', !playing && mode !== 'pause');
    renderer.domElement.style.cursor = (mode === 'menu') ? 'default' : 'none';
  }

  function showOverlay(id, show) {
    $(id).classList.toggle('is-hidden', !show);
  }

  function showGameOver(winner) {
    var t = $('go-title'), s = $('go-sub');
    if (winner === 'player') {
      t.textContent = 'فزت بالمباراة! 🏆';
      s.innerHTML = 'نتيجة الأشواط <span class="win">' + state.games.player + ' - ' + state.games.ai + '</span> — أحسنت اللعب!';
    } else {
      t.textContent = 'خسرت المباراة';
      s.innerHTML = 'نتيجة الأشواط <span class="lose">' + state.games.player + ' - ' + state.games.ai + '</span> — حاول مرة أخرى!';
    }
    showOverlay('gameover', true);
  }

  /* ---------- الشرح التعليمي قبل اللعب (مع العرض 3D) ---------- */
  var tutIndex = 0;
  var tutDone = null;

  function renderTut() {
    var steps = TT.TUTORIAL_STEPS || [];
    if (!steps.length) { finishTut(); return; }
    var st = steps[tutIndex] || {};
    $('tut-title').textContent = st.title || '';
    $('tut-caption').textContent = st.caption || '';
    $('tut-body').innerHTML = st.body || '';
    tutDemoInit(st.demo);

    $('tutorial').classList.toggle('is-figure',
      st.demo === 'stance' || st.demo === 'grip' ||
      st.demo === 'serveStance' || st.demo === 'serveLevels');

    var dots = $('tut-dots');
    dots.innerHTML = '';
    for (var i = 0; i < steps.length; i++) {
      var d = document.createElement('span');
      d.className = 'tut-dot' + (i === tutIndex ? ' is-on' : '');
      dots.appendChild(d);
    }
    $('tut-prev').classList.toggle('is-hidden', tutIndex === 0);
    $('tut-next').textContent = (tutIndex === steps.length - 1) ? 'ابدأ اللعب' : 'التالي';
  }

  function nextTut() {
    var steps = TT.TUTORIAL_STEPS || [];
    if (tutIndex >= steps.length - 1) { finishTut(); return; }
    tutIndex++;
    renderTut();
  }

  function prevTut() {
    if (tutIndex > 0) { tutIndex--; renderTut(); }
  }

  function finishTut() {
    showOverlay('tutorial', false);
    var cb = tutDone;
    tutDone = null;
    if (cb) cb();
  }

  function showTutorial(done) {
    tutIndex = 0;
    tutDone = done;
    state.mode = 'tutorial';
    showOverlay('menu', false);
    renderer.domElement.style.cursor = 'default';
    renderTut();
    showOverlay('tutorial', true);
  }

  /* ---------- العرض التوضيحي 3D لكل خطوة شرح ---------- */
  var tutDemo = {
    type: 'intro', t: 0, live: false,
    pos: new THREE.Vector3(), vel: new THREE.Vector3(), spin: new THREE.Vector3()
  };
  var _tutPrev = new THREE.Vector3();

  // إعدادات الإرسال لكل مستوى صعوبة: مسار الكرة (سرعة/دوران) + وصف مختصر
  var SERVE_LEVELS = [
    { label: 'سهل',   cap: 'إرسال عالٍ وبطيء يقوس فوق الشبكة.',        vx: 0.05, vy: 0.95,  vz: -2.25, spin: 15  },
    { label: 'متوسط', cap: 'إرسال متوسط السرعة مع دوران بسيط.',         vx: 0.12, vy: -0.70, vz: -3.10, spin: 70  },
    { label: 'محترف', cap: 'إرسال قصير وسريع ومنخفض ومتنوّع الاتجاه.',  vx: 0.32, vy: -1.55, vz: -4.10, spin: 130 }
  ];

  function tutDemoInit(type) {
    tutDemo.type = type || 'intro';
    tutDemo.t = 0;
    tutDemo.live = false;
    tutDemo.segT = 0;        // مؤقّت تبديل المستويات في عرض الإرسال
    tutDemo.cur = -1;        // المستوى الحالي المعروض
    tutDemo.spin.set(0, 0, 0);
    player.vel.set(0, 0);
    player.velSmooth.set(0, 0);
    ai.vel.set(0, 0);
  }

  function tutLaunch(x, y, z, vx, vy, vz, sx, sy, sz) {
    tutDemo.pos.set(x, y, z);
    tutDemo.vel.set(vx, vy, vz);
    tutDemo.spin.set(sx || 0, sy || 0, sz || 0);
    tutDemo.live = true;
    tutDemo.t = 0;
  }

  // محاكاة مبسطة للعرض: جاذبية + دوران + ارتداد عن الطاولة والشبكة (بلا نقاط أو صوت)
  function tutStep(dt) {
    if (!tutDemo.live) return;
    var p = tutDemo.pos, v = tutDemo.vel, sp = tutDemo.spin;
    _tutPrev.copy(p);

    _v1.crossVectors(sp, v).multiplyScalar(MAGNUS);
    v.y -= GRAVITY * dt;
    v.addScaledVector(_v1, dt);
    p.addScaledVector(v, dt);
    sp.multiplyScalar(Math.max(0, 1 - 0.7 * dt));

    // ارتداد عن سطح الطاولة
    if (v.y < 0 && p.y <= TABLE_H + BALL_R &&
        Math.abs(p.x) < HALF_W && Math.abs(p.z) < HALF_L) {
      p.y = TABLE_H + BALL_R;
      v.y = -v.y * REST_TABLE;
      v.x *= 0.99; v.z *= 0.99;
    }

    // اصطدام بالشبكة
    if (_tutPrev.z * p.z < 0) {
      var k = _tutPrev.z / (_tutPrev.z - p.z);
      var cy = _tutPrev.y + (p.y - _tutPrev.y) * k;
      if (Math.abs(_tutPrev.x + (p.x - _tutPrev.x) * k) < NET_HALF_W &&
          cy < TABLE_H + NET_H + BALL_R) {
        p.z = sign(_tutPrev.z) * 0.06;
        v.z *= -0.25; v.y *= 0.32; v.x *= 0.4;
        sp.multiplyScalar(0.3);
      }
    }
  }

  function updateTutorialScene(dt) {
    var d = tutDemo;
    d.t += dt;

    if (d.type === 'control') {
      camera.position.set(0.80, 1.95, 2.70);
      camera.lookAt(0, 0.30, 1.10);
      var swing = Math.sin(d.t * 1.6);
      player.x = swing * (HALF_W - 0.12);
      player.y = 1.10 + Math.max(0, swing) * 0.24;
      ai.x = 0; ai.y = 1.10;
      ball.pos.set(player.x, player.y + 0.15, PLAYER_Z - 0.05);
      ball.spin.set(0, -swing * 40, 0);
      d.live = false;

    } else if (d.type === 'serve') {
      camera.position.set(0.15, 2.10, 3.20);
      camera.lookAt(0, 0.15, -0.30);
      ai.x = 0; ai.y = 1.10;
      player.y = 1.06;
      if (!d.live) tutLaunch(0.10, 1.00, SERVE_Z * 0.62, 0.12, -1.5, -3.35, 0, 0, 0);
      tutStep(dt);
      player.x = lerp(player.x, 0.10, Math.min(1, dt * 5));
      if (d.t > 2.4 || Math.abs(d.pos.z) > OUT_Z + 0.2 || d.pos.y < 0.04) { d.live = false; d.t = 0; }
      ball.pos.copy(d.pos); ball.spin.copy(d.spin);

    } else if (d.type === 'rally') {
      camera.position.set(0, 2.40, 3.30);
      camera.lookAt(0, 0.02, 0);
      if (!d.live) tutLaunch(0.15, 1.06, 1.15, -0.25, -1.4, -3.5, 0, 0, 0);
      tutStep(dt);
      var pz = d.pos.z;
      player.x = clamp(lerp(player.x, pz > 0 ? pz * 0.45 : 0, Math.min(1, dt * 3)), -PADDLE_X_LIMIT, PADDLE_X_LIMIT);
      ai.x = clamp(lerp(ai.x, pz < 0 ? pz * 0.45 : 0, Math.min(1, dt * 3)), -PADDLE_X_LIMIT, PADDLE_X_LIMIT);
      player.y = 1.10; ai.y = 1.10;
      if (d.t > 3.0 || Math.abs(d.pos.z) > OUT_Z + 0.2 || d.pos.y < 0.04) { d.live = false; d.t = 0; }
      ball.pos.copy(d.pos); ball.spin.copy(d.spin);

    } else if (d.type === 'fault') {
      camera.position.set(1.00, 1.75, 2.00);
      camera.lookAt(0, 0.35, 0.35);
      player.x = lerp(player.x, 0.05, Math.min(1, dt * 5)); player.y = 1.10;
      ai.x = 0; ai.y = 1.10;
      if (!d.live) tutLaunch(0.05, 0.85, 0.25, 0, -0.2, -1.6, 0, 0, 0);
      tutStep(dt);
      if (d.t > 2.8) { d.live = false; d.t = 0; }
      ball.pos.copy(d.pos); ball.spin.copy(d.spin);

    } else if (d.type === 'spin') {
      camera.position.set(0.30, 2.60, 3.00);
      camera.lookAt(0, 0.15, 0);
      player.x = 0; player.y = 1.10; ai.x = 0; ai.y = 1.10;
      if (!d.live) tutLaunch(0.40, 1.15, 1.00, -1.1, 0.4, -2.4, 0, -500, 0);
      tutStep(dt);
      if (d.t > 3.0) { d.live = false; d.t = 0; }
      ball.pos.copy(d.pos); ball.spin.copy(d.spin);

    } else if (d.type === 'stance') {
      // عرض الوضعيات على نفس شخصيتي اللعب (اللاعب الأخضر + الخصم الأزرق): أساسية ← أمامية ← خلفية
      camera.position.set(1.80, 1.70, 1.95);
      camera.lookAt(0.62, -0.02, -1.55);
      var bob = Math.sin(d.t * 2.2) * 0.012;
      figure.group.position.y = bob;
      if (figTutOpp) figTutOpp.group.position.y = bob;
      var stances = ['ready', 'forehand', 'backhand'];
      var stPose = stances[Math.floor(d.t / 2.6) % 3];
      applyFigurePose(stPose, dt);
      applyFigurePose(stPose, dt, figTutOpp);
      d.live = false;

    } else if (d.type === 'grip') {
      // عرض طريقة المسك على نفس شخصيتي اللعب: مصافحة ← قلم
      camera.position.set(1.95, 1.64, 1.58);
      camera.lookAt(0.62, 0.44, -1.55);
      var bobG = Math.sin(d.t * 2.2) * 0.012;
      figure.group.position.y = bobG;
      if (figTutOpp) figTutOpp.group.position.y = bobG;
      var grips = ['shakehand', 'penhold'];
      var grPose = grips[Math.floor(d.t / 3.0) % 2];
      applyFigurePose(grPose, dt);
      applyFigurePose(grPose, dt, figTutOpp);
      d.live = false;

    } else if (d.type === 'serveStance') {
      // عرض وضعيات الإرسال على نفس شخصيتي اللعب: أمامي ← خلفي
      camera.position.set(1.95, 1.66, 1.70);
      camera.lookAt(0.62, 0.30, -1.55);
      var bob2 = Math.sin(d.t * 2.2) * 0.012;
      figure.group.position.y = bob2;
      if (figTutOpp) figTutOpp.group.position.y = bob2;
      var srvs = ['serveFore', 'serveBack'];
      var svPose = srvs[Math.floor(d.t / 3.0) % 2];
      applyFigurePose(svPose, dt);
      applyFigurePose(svPose, dt, figTutOpp);
      d.live = false;

    } else if (d.type === 'serveLevels') {
      // طرق الإرسال حسب مستوى الصعوبة: سهل ← متوسط ← محترف
      d.segT += dt;
      var segLen = 3.6;
      var lvIdx = Math.floor(d.segT / segLen) % SERVE_LEVELS.length;
      if (d.cur !== lvIdx) {
        d.cur = lvIdx;
        d.live = false;
        var Lcap = SERVE_LEVELS[lvIdx];
        $('tut-caption').textContent = 'مستوى «' + Lcap.label + '»: ' + Lcap.cap;
      }
      var L = SERVE_LEVELS[lvIdx];
      camera.position.set(0.30, 2.20, 3.15);
      camera.lookAt(0.05, 0.20, -0.45);
      ai.x = 0; ai.y = 1.10;
      player.x = lerp(player.x, 0.12, Math.min(1, dt * 5));
      player.y = 1.06;
      if (!d.live) tutLaunch(0.13, 1.05, SERVE_Z * 0.62, L.vx, L.vy, L.vz, 0, L.spin, 0);
      tutStep(dt);
      if (Math.abs(d.pos.z) > OUT_Z + 0.3 || d.pos.y < 0.045) { d.live = false; }
      ball.pos.copy(d.pos); ball.spin.copy(d.spin);

    } else {
      // intro: كاميرا تدور بهدوء حول الطاولة
      camera.position.set(Math.sin(d.t * 0.32) * 2.05, 2.25, 3.05);
      camera.lookAt(0, 0.10, -0.10);
      player.x = lerp(player.x, 0, Math.min(1, dt * 4));
      player.y = lerp(player.y, 1.10, Math.min(1, dt * 4));
      ai.x = lerp(ai.x, 0, Math.min(1, dt * 4));
      ai.y = lerp(ai.y, 1.10, Math.min(1, dt * 4));
      ball.pos.set(0, TABLE_H + BALL_R + 0.05, 0.42 + Math.sin(d.t * 1.1) * 0.06);
      ball.spin.set(0, 0, 0);
      d.live = false;
    }

    updateVisuals(dt);
  }

  /* ============================================================
     11) التحكم في الدورة
     ============================================================ */
  function startMatch() {
    state.games.player = 0;
    state.games.ai = 0;
    state.server = 'player';
    updateHUD();
    showOverlay('menu', false);
    showOverlay('gameover', false);
    showOverlay('pause', false);
    setMode('play');
    startGame(true);
  }

  function restartMatch() {
    ball.inPlay = false;
    state.roundActive = false;
    state.serveReady = false;
    showOverlay('pause', false);
    showOverlay('gameover', false);
    startMatch();
  }

  function startGame(isFirst) {
    state.score.player = 0;
    state.score.ai = 0;
    state.serveCount = 0;
    state.server = ((state.games.player + state.games.ai) % 2 === 0) ? 'player' : 'ai';
    state.roundActive = false;
    ball.inPlay = false;
    $('banner').classList.add('is-hidden');
    updateHUD();
    setMode('play');
    showOverlay('gameover', false);
    camera.position.x = 0;
    fitCamera();
    newServe();
    if (!isFirst) showBanner('بداية الشوط الجديد', 'neutral');
  }

  function pauseGame() {
    if (state.mode !== 'play') return;
    state.mode = 'pause';
    $('pause-sub').textContent = 'النتيجة ' + state.score.player + ' - ' + state.score.ai +
      ' • الأشواط ' + state.games.player + ' - ' + state.games.ai;
    showOverlay('pause', true);
  }

  function resumeGame() {
    if (state.mode !== 'pause') return;
    showOverlay('pause', false);
    if (!$('rules').classList.contains('is-hidden')) showOverlay('rules', false);
    setMode('play');
  }

  function quitToMenu() {
    state.mode = 'menu';
    ball.inPlay = false;
    state.roundActive = false;
    state.serveReady = false;
    showOverlay('pause', false);
    showOverlay('gameover', false);
    showOverlay('rules', false);
    showOverlay('tutorial', false);
    showOverlay('menu', true);
    $('hud').classList.add('is-hidden');
    renderer.domElement.style.cursor = 'default';
    fitCamera();
  }

  function openRules() {
    showOverlay('rules', true);
  }
  function closeRules() {
    showOverlay('rules', false);
  }

  /* ============================================================
     12) ملاءمة الكاميرا للشاشة
     ============================================================ */
  function fitCamera() {
    if (!camera) return;
    var w = window.innerWidth, h = window.innerHeight;
    var aspect = w / h;
    camera.aspect = aspect;

    var dist = 4.00, height = 1.98;
    if (aspect < 1) {
      var k = 1 / aspect;                       // الوضع الطولي
      dist *= (0.60 + 0.55 * k);
      height += 0.45 * (k - 1);
    } else {
      dist *= (1 - Math.min(0.16, (aspect - 1) * 0.06));
      height -= Math.min(0.12, (aspect - 1) * 0.05);
    }

    camera.position.set(camera.position.x || 0, height, dist);
    camera.lookAt(0, 0.90, -0.35);
    camera.updateProjectionMatrix();
  }

  function resize() {
    if (!renderer) return;
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    fitCamera();
  }

  /* ============================================================
     13) التهيئة
     ============================================================ */
  var audio;

  function init() {
    if (!window.THREE) {
      var b = $('banner-text');
      if (b) b.textContent = 'تعذّر تحميل مكتبة Three.js — تأكد من الاتصال بالإنترنت ثم أعد تحميل الصفحة.';
      showOverlay('menu', false);
      showBanner('تعذّر تحميل مكتبة Three.js', 'bad');
      return;
    }

    audio = new TT.AudioManager();
    TT.audio = audio;

    initThree();
    buildLights();
    buildRoom();
    buildTable();

    playerPaddle = makePaddle();
    playerPaddle.position.set(0, 1.10, PLAYER_Z);
    scene.add(playerPaddle);

    aiPaddle = makePaddle();
    aiPaddle.position.set(0, 1.10, AI_Z);
    aiPaddle.rotation.y = Math.PI;
    scene.add(aiPaddle);

    buildBall();

    // المجسّم التوضيحي في الشرح — نفس شخصية اللاعب (خضراء) وبنفس المضرب
    figure = buildFigure(true, 0x22c55e);
    figure.group.position.set(0.95, 0, -1.55);
    figure.group.rotation.y = Math.PI;      // يواجه الكاميرا (عبر الطاولة)
    figure.group.visible = false;
    scene.add(figure.group);

    // شخصية الخصم في الشرح — نفس شخصية اللعب (بنفس اللون الأزرق) لبيان الوضعيات على الشخصيتين
    figTutOpp = buildFigure(true);
    figTutOpp.group.position.set(0.28, 0, -1.55);
    figTutOpp.group.rotation.y = Math.PI;    // تواجه الكاميرا بجانب شخصية اللاعب
    figTutOpp.group.visible = false;
    scene.add(figTutOpp.group);

    // شخصية الخصم أثناء اللعب + ذراعا اللاعب والخصم
    figAI = buildFigure(false);
    figAI.group.rotation.y = Math.PI;       // يواجه اللاعب
    figAI.shoulderR.visible = false;        // الذراع اليمنى يرسمها rig (تمسك المضرب)
    figAI.hipR.rotation.x = 0.06; figAI.hipL.rotation.x = 0.06;
    figAI.kneeR.rotation.x = -0.16; figAI.kneeL.rotation.x = -0.16;
    figAI.upper.rotation.x = -0.10;
    figAI.group.visible = false;
    scene.add(figAI.group);

    // شخصية اللاعب الكاملة (خضراء مطابقة للخصم) — ظهرها للكاميرا ووجهها للطاولة
    figPlayer = buildFigure(false, 0x22c55e);
    figPlayer.group.rotation.y = 0;
    figPlayer.shoulderR.visible = false;    // الذراع اليمنى يرسمها rig (تمسك المضرب)
    figPlayer.hipR.rotation.x = 0.06; figPlayer.hipL.rotation.x = 0.06;
    figPlayer.kneeR.rotation.x = -0.16; figPlayer.kneeL.rotation.x = -0.16;
    figPlayer.upper.rotation.x = -0.12;
    figPlayer.shoulderL.rotation.set(0.50, 0, -0.25);
    figPlayer.elbowL.rotation.x = 0.60;
    figPlayer.group.visible = false;
    scene.add(figPlayer.group);

    playerArm = makeArmRig(0x22c55e);
    aiArm = makeArmRig();

    bindControls();

    // محتوى القوانين
    $('rules-body').innerHTML = TT.RULES_CONTENT || '';

    // الأحداث
    $('btn-start').addEventListener('click', function () { audio.init(); audio.resume(); audio.click(); showTutorial(startMatch); });
    $('btn-rules').addEventListener('click', function () { audio.init(); audio.resume(); audio.click(); openRules(); });
    $('tut-next').addEventListener('click', function () { audio.click(); nextTut(); });
    $('tut-prev').addEventListener('click', function () { audio.click(); prevTut(); });
    $('tut-skip').addEventListener('click', function () { audio.click(); finishTut(); });
    $('btn-rules-top').addEventListener('click', function () { audio.click(); openRules(); });
    $('btn-rules-close').addEventListener('click', function () { audio.click(); closeRules(); });
    $('btn-rules-ok').addEventListener('click', function () { audio.click(); closeRules(); });
    $('btn-pause-rules').addEventListener('click', function () { audio.click(); openRules(); });
    $('btn-pause').addEventListener('click', function () { audio.click(); pauseGame(); });
    $('btn-resume').addEventListener('click', function () { audio.click(); resumeGame(); });
    $('btn-restart').addEventListener('click', function () { audio.init(); audio.resume(); audio.click(); restartMatch(); });
    $('btn-quit').addEventListener('click', function () { audio.click(); quitToMenu(); });
    $('btn-serve').addEventListener('click', function () { playerServe(); });
    $('btn-again').addEventListener('click', function () { audio.init(); audio.resume(); audio.click(); startMatch(); });
    $('btn-menu').addEventListener('click', function () { audio.click(); quitToMenu(); });

    var seg = $('difficulty');
    seg.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-level]');
      if (!btn) return;
      var lvl = btn.getAttribute('data-level');
      if (!DIFF[lvl]) return;
      state.difficulty = lvl;
      Array.prototype.forEach.call(seg.querySelectorAll('button'), function (b) {
        b.classList.toggle('is-active', b === btn);
      });
      audio.init(); audio.resume(); audio.click();
    });

    resize();
    ready = true;
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
