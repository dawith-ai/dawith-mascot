/* DaWith Mascot Studio — UI wiring */
(function () {
  'use strict';

  var mascot = document.getElementById('mascot');
  var LABEL = { idle: '기본', happy: '반가움', thinking: '생각 중', working: '자동화 중', celebrate: '달성', sleep: '휴식' };
  var ORDER = ['idle', 'happy', 'thinking', 'working', 'celebrate', 'sleep'];
  var state = 'idle', theme = 'pastel', size = 520, bg = true;

  var $ = function (id) { return document.getElementById(id); };
  var stateBtns = Array.prototype.slice.call(document.querySelectorAll('.stateBtn'));
  var themeBtns = Array.prototype.slice.call(document.querySelectorAll('.themeBtn'));

  function scriptBase() {
    var tag = document.querySelector('script[src$="dawith-mascot.js"]');
    if (!tag) return 'https://dawith-mascot.pages.dev';
    try {
      var u = new URL(tag.src, location.href);
      if (u.protocol === 'file:') return 'https://dawith-mascot.pages.dev';
      return u.href.replace(/\/dawith-mascot\.js.*$/, '');
    } catch (e) { return 'https://dawith-mascot.pages.dev'; }
  }
  var BASE = scriptBase();

  function snippet() {
    var bgAttr = bg ? ' bg="on"' : ' bg="off"';
    return '<script src="' + BASE + '/dawith-mascot.js"><\/script>\n' +
      '<dawith-mascot state="' + state + '" theme="' + theme + '" size="260"' + bgAttr + '></dawith-mascot>';
  }

  function renderSnippet() {
    var code = snippet();
    $('snippet').textContent = code;
  }

  function syncUI() {
    stateBtns.forEach(function (b) { b.classList.toggle('on', b.dataset.state === state); });
    themeBtns.forEach(function (b) { b.classList.toggle('on', b.dataset.theme === theme); });
    $('statePill').textContent = state + ' · ' + LABEL[state];
    $('specState').textContent = state;
    $('specTheme').textContent = theme;
    $('specSize').textContent = size + ' px';
    $('sizeVal').textContent = size + ' px';
    renderSnippet();
  }

  function setState(s, silent) {
    if (ORDER.indexOf(s) < 0) return;
    state = s;
    mascot.setAttribute('state', s);
    if (s === 'celebrate' || s === 'happy') {
      // a friendly little burst when a person asks for it
      if (!silent && mascot.poke) mascot.poke();
    }
    $('stageHint').textContent = HINT[s] || HINT.idle;
    syncUI();
  }

  function setTheme(t) {
    if (!t) return;
    theme = t;
    mascot.setAttribute('theme', t);
    syncUI();
  }

  stateBtns.forEach(function (b) {
    b.addEventListener('click', function () { setState(b.dataset.state); });
  });
  themeBtns.forEach(function (b) {
    b.addEventListener('click', function () { setTheme(b.dataset.theme); });
  });

  $('sizeRange').addEventListener('input', function (e) {
    size = parseInt(e.target.value, 10);
    mascot.setAttribute('size', String(size));
    syncUI();
  });

  $('bgToggle').addEventListener('change', function (e) {
    bg = e.target.checked;
    renderSnippet();
  });

  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var idx = parseInt(e.key, 10);
    if (idx >= 1 && idx <= 6) { setState(ORDER[idx - 1]); return; }
    if (e.key === 't' || e.key === 'T') {
      var i = ['pastel', 'dark', 'paper'].indexOf(theme);
      setTheme(['pastel', 'dark', 'paper'][(i + 1) % 3]);
    }
  });

  /* ------------------------------------------------ auto cycle */
  var cycleTimer = null, cycleBtn = $('cycleBtn');
  cycleBtn.addEventListener('click', function () {
    var on = cycleTimer !== null;
    if (on) {
      clearInterval(cycleTimer); cycleTimer = null;
      cycleBtn.setAttribute('aria-pressed', 'false');
    } else {
      cycleBtn.setAttribute('aria-pressed', 'true');
      var i = ORDER.indexOf(state);
      cycleTimer = setInterval(function () {
        i = (i + 1) % ORDER.length;
        setState(ORDER[i], true);
      }, 2000);
      setState(ORDER[(ORDER.indexOf(state) + 1) % ORDER.length], true);
    }
  });

  /* ------------------------------------------------ toast */
  var toastEl = $('toast'), toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  /* ------------------------------------------------ downloads */
  function saveBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  $('dlSvg').addEventListener('click', function () {
    var svg = mascot.toSVG(1024, bg);
    saveBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
      'dawith-mascot-' + theme + '-' + state + '.svg');
    toast('SVG 내려받았어요 · 1024px 벡터');
  });

  $('dlPng').addEventListener('click', function () {
    mascot.toPNG(1024, false).then(function (canvas) {
      canvas.toBlob(function (blob) {
        saveBlob(blob, 'dawith-mascot-' + theme + '-' + state + '-transparent.png');
        toast('투명 PNG 내려받았어요 · 1024px');
      }, 'image/png');
    }).catch(function () { toast('PNG 생성에 실패했어요'); });
  });

  $('copyEmbed').addEventListener('click', function () {
    var code = snippet();
    var done = function () { toast('임베드 코드를 복사했어요'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(done, fallback);
    } else fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = code;
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('복사가 막혀 있어요'); }
      ta.remove();
    }
  });

  /* hint text per state */
  var HINT = {
    idle: '마우스를 움직이면 눈이 따라와요 · 클릭하면 말랑하게 반응해요',
    happy: '누가 왔을 때 · 살짝 뛰고 꽃잎이 같이 들썩여요',
    thinking: '답을 고를 때 · 손을 턱에 대고 생각 풍선이 떠올라요',
    working: '자동화가 도는 중 · 궤도 링이 돌고 손이 바빠요',
    celebrate: '목표 달성 · 색종이가 터지고 체크 배지가 붙어요',
    sleep: '잠깐 쉬는 중 · 눈을 감고 Zzz 가 천천히 올라가요'
  };
  mascot.addEventListener('change', function () {
    $('stageHint').textContent = HINT[state] || HINT.idle;
  });

  syncUI();
})();
