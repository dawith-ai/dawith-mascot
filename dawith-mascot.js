/*!
 * DaWith Mascot — interactive SVG mascot + <dawith-mascot> web component
 * Vanilla JS, zero dependencies, no build step needed.
 *
 * Motion model adapted from two MIT projects the brief points at:
 *   - victoriawu-77/blob-atelier  (spring squash, pseudo-3D gaze on a face sphere,
 *     blink scheduling, per-state behaviour, SVG/PNG export helpers)
 *   - 0oooh/open-mascot-studio    (expression cross-fade, micro-saccades, pose springs)
 * Character, art and theme system are original DaWith work (flower CI: apricot · sky ·
 * leaf · lilac petals, white Dw mark, cupped hands).
 *
 * MIT License.
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.customElements || customElements.get('dawith-mascot')) return;

  var TAU = Math.PI * 2;
  var STATES = ['idle', 'happy', 'thinking', 'working', 'celebrate', 'sleep'];
  var STATE_LABEL = {
    idle: '기본', happy: '반가움', thinking: '생각 중',
    working: '자동화 중', celebrate: '달성', sleep: '휴식'
  };

  /* ---------------------------------------------------------------- colour */
  function hx(c) {
    c = String(c).replace('#', '');
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    var n = parseInt(c, 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function h2(a) {
    return '#' + a.map(function (v) {
      v = Math.max(0, Math.min(255, Math.round(v)));
      return v.toString(16).padStart(2, '0');
    }).join('');
  }
  function mix(a, b, t) {
    var A = hx(a), B = hx(b);
    return h2([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
  }
  function tint(c, t) { return mix(c, '#ffffff', t); }
  function shade(c, t) { return mix(c, '#2c2233', t); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ---------------------------------------------------------------- themes */
  var THEMES = {
    pastel: {
      name: '파스텔',
      bg: ['#FBEBDF', '#F7E3D2', '#D9E7F6'],
      body: ['#FFFFFF', '#FFFAF4', '#F8E8D9'],
      petals: ['#F7C9A6', '#AECDEB', '#C6B9E9', '#BDE1C0'],
      ink: '#4B3F4F', soft: '#7A6A7B',
      blush: '#F5A39C', mouth: '#6A4453', tongue: '#FF9E9E',
      badge: '#FFFDFA', badgeInk: '#AC7358',
      shadow: '#8E6F86', spark: '#FFC65C', check: '#45BF8B',
      zzz: '#8FA5C8', ring: '#8FA5C8', bokeh: '#FFFFFF'
    },
    dark: {
      name: '다크 테크',
      bg: ['#0B0F1C', '#121a2c', '#1b2745'],
      body: ['#61729F', '#4B5880', '#303B5D'],
      petals: ['#FFB07A', '#6FD0FF', '#A78BFF', '#69E6AE'],
      ink: '#141A2C', soft: '#A9BAD6',
      blush: '#FF8FA8', mouth: '#FF9FB6', tongue: '#FF7E9E',
      badge: '#101828', badgeInk: '#D6EBFF',
      shadow: '#05070E', spark: '#FFE27A', check: '#54E6A4',
      zzz: '#7FC8FF', ring: '#5FC8FF', bokeh: '#7FB8FF'
    },
    paper: {
      name: '웜 페이퍼',
      bg: ['#F8F0E0', '#F1E4CE', '#E7D8BE'],
      body: ['#FFFEFA', '#FFF9ED', '#F2E4CE'],
      petals: ['#E7C096', '#B2C5D6', '#C3B3D4', '#B8CFA9'],
      ink: '#4A4038', soft: '#77685A',
      blush: '#DFA089', mouth: '#7A4B3D', tongue: '#E8A08F',
      badge: '#FFFCF4', badgeInk: '#8A6A4E',
      shadow: '#A08A6E', spark: '#D7A24C', check: '#7CA36B',
      zzz: '#A69884', ring: '#A69884', bokeh: '#FFFFFF'
    }
  };

  var BODY_D =
    'M0,-66C32,-66 59,-52 67,-23C76,8 64,45 39,60C25,68 12,70 0,70C-12,70 -25,68 -39,60' +
    'C-64,45 -76,8 -67,-23C-59,-52 -32,-66 0,-66Z';

  // SVG rotate() turns the upward petal clockwise: -45 = upper-left, 45 = upper-right,
  // 135 = lower-right, -135 = lower-left (matches the CI: apricot TL, sky TR, lilac BR, leaf BL)
  var PETAL_ANGLE = [-45, 45, 135, -135];
  var PETAL_COLOR = [0, 1, 2, 3]; // tl apricot, tr sky, br lilac, bl leaf

  var STAR = 'M0,-1C0.14,-0.14 0.14,-0.14 1,0C0.14,0.14 0.14,0.14 0,1C-0.14,0.14 -0.14,0.14 -1,0C-0.14,-0.14 -0.14,-0.14 0,-1Z';

  /* ---------------------------------------------------------------- markup */
  function markup(u) {
    var petal = '';
    for (var i = 0; i < 4; i++) {
      petal +=
        '<g class="petal" data-i="' + i + '">' +
        '<ellipse class="petalBody" cx="0" cy="-92" rx="34" ry="60"/>' +
        '<ellipse class="petalGloss" cx="-8" cy="-104" rx="13" ry="23"/>' +
        '</g>';
    }
    var conf = '';
    for (var c = 0; c < 12; c++) conf += '<rect class="conf" data-i="' + c + '" width="7" height="11" rx="2"/>';
    var spark = '';
    for (var s = 0; s < 8; s++) spark += '<path class="spark" data-i="' + s + '" d="' + STAR + '"/>';
    var zz = '';
    for (var z = 0; z < 3; z++) zz += '<path class="zz" data-i="' + z + '" d="M0,0 L11,0 L0,11 L11,11"/>';

    return '' +
      '<svg class="art" viewBox="-200 -200 400 400" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<defs>' +
      '<linearGradient id="' + u + '-bg" x1="0" y1="0" x2="1" y2="1">' +
      '<stop class="st-bg0" offset="0"/><stop class="st-bg1" offset=".55"/><stop class="st-bg2" offset="1"/>' +
      '</linearGradient>' +
      '<radialGradient id="' + u + '-body" cx=".34" cy=".22" r=".95">' +
      '<stop class="st-bd0" offset="0"/><stop class="st-bd1" offset=".58"/><stop class="st-bd2" offset="1"/>' +
      '</radialGradient>' +
      '<radialGradient id="' + u + '-petal" cx=".34" cy=".26" r=".9">' +
      '<stop class="st-pt0" offset="0"/><stop class="st-pt1" offset=".62"/><stop class="st-pt2" offset="1"/>' +
      '</radialGradient>' +
      '<linearGradient id="' + u + '-badge" x1="0" y1="0" x2="0" y2="1">' +
      '<stop class="st-bg-badge0" offset="0"/><stop class="st-bg-badge1" offset="1"/>' +
      '</linearGradient>' +
      '<radialGradient id="' + u + '-light" cx=".5" cy=".5" r=".5">' +
      '<stop class="st-lt0" offset="0"/><stop class="st-lt1" offset="1"/></radialGradient>' +
      '<radialGradient id="' + u + '-shade" cx=".5" cy=".5" r=".5">' +
      '<stop class="st-sh0" offset="0"/><stop class="st-sh1" offset="1"/></radialGradient>' +
      '<radialGradient id="' + u + '-ground" cx=".5" cy=".5" r=".5">' +
      '<stop class="st-gr0" offset="0"/><stop class="st-gr1" offset="1"/></radialGradient>' +
      '<clipPath id="' + u + '-clip"><path d="' + BODY_D + '"/></clipPath>' +
      '</defs>' +
      '<rect class="bg" x="-200" y="-200" width="400" height="400" fill="url(#' + u + '-bg)"/>' +
      '<g class="petals">' + petal + '</g>' +
      '<ellipse class="ground" cx="0" cy="88" rx="62" ry="12" fill="url(#' + u + '-ground)"/>' +
      '<g class="bodyWrap">' +
      '<path class="body" d="' + BODY_D + '" fill="url(#' + u + '-body)"/>' +
      '<g clip-path="url(#' + u + '-clip)">' +
      '<ellipse class="bodyLight" cx="-28" cy="-30" rx="54" ry="46" fill="url(#' + u + '-light)"/>' +
      '<ellipse class="bodyShade" cx="16" cy="58" rx="70" ry="46" fill="url(#' + u + '-shade)"/>' +
      '<ellipse class="bodyRim" cx="0" cy="2" rx="64" ry="66" fill="none" stroke-width="7"/>' +
      '</g>' +
      '<g class="face">' +
      '<g class="eye" data-i="0"><ellipse class="eyeShape"/><circle class="eyeGlint" r="4.4"/><circle class="eyeGlint2" r="2"/></g>' +
      '<g class="eye" data-i="1"><ellipse class="eyeShape"/><circle class="eyeGlint" r="4.4"/><circle class="eyeGlint2" r="2"/></g>' +
      '<path class="happyEye" data-i="0"/><path class="happyEye" data-i="1"/>' +
      '<path class="sleepEye" data-i="0"/><path class="sleepEye" data-i="1"/>' +
      '<path class="brow" data-i="0"/><path class="brow" data-i="1"/>' +
      '<ellipse class="cheek" data-i="0"/><ellipse class="cheek" data-i="1"/>' +
      '<path class="mouth"/>' +
      '<g class="openMouth"><ellipse class="mouthHole"/><ellipse class="tongue"/></g>' +
      '</g>' +
      '<g class="badge">' +
      '<g class="dw" transform="translate(-0.9 0)">' +
      '<path class="dwD" d="M-16.2,-11.9 L-16.2,13.6 M-16.2,-11.9 C-4.2,-11.9 0.9,-5.1 0.9,0.9 C0.9,7.6 -4.2,13.6 -16.2,13.6"/>' +
      '<path class="dwW" d="M4.3,0 L7.7,13.6 L11,3.4 L14.4,13.6 L17.9,0"/>' +
      '</g>' +
      '</g>' +
      '<g class="hand" data-i="0">' +
      '<ellipse class="palm" rx="15" ry="18"/><circle class="thumb" cx="13" cy="-4" r="6.5"/>' +
      '<path class="crease" d="M-6,2C-1,5 3,5 8,2"/>' +
      '</g>' +
      '<g class="hand" data-i="1">' +
      '<ellipse class="palm" rx="15" ry="18"/><circle class="thumb" cx="-13" cy="-4" r="6.5"/>' +
      '<path class="crease" d="M-8,2C-3,5 1,5 6,2"/>' +
      '</g>' +
      '</g>' +
      '<g class="fx">' +
      '<g class="ring"><circle class="ringPath" cx="0" cy="0" r="132"/><circle class="ringDot" r="5"/></g>' +
      '<g class="dots"><circle class="dot" data-i="0" r="5.5"/><circle class="dot" data-i="1" r="7.5"/><circle class="dot" data-i="2" r="9.5"/></g>' +
      '<g class="zzz">' + zz + '</g>' +
      '<g class="confetti">' + conf + '</g>' +
      '<g class="sparkles">' + spark + '</g>' +
      '<g class="check"><circle class="checkBg" r="18"/><path class="checkTick" d="M-8,0.5L-2.6,6L8,-5.4"/></g>' +
      '</g>' +
      '</svg>';
  }

  /* ---------------------------------------------------------------- clock */
  var live = new Set();
  var prevT = 0;
  var ptr = { x: 0, y: 0, t: -1e9 };
  function now() { return performance.now() / 1000; }
  if (typeof window !== 'undefined') {
    window.addEventListener('pointermove', function (e) {
      ptr.x = e.clientX; ptr.y = e.clientY; ptr.t = now();
    }, { passive: true });
    (function loop(ts) {
      requestAnimationFrame(loop);
      var t = ts / 1000, dt = prevT ? Math.min(0.05, t - prevT) : 0;
      prevT = t;
      live.forEach(function (m) { m.step(dt); });
    })(0);
  }

  /* ---------------------------------------------------------------- class */
  class DaWithMascot extends HTMLElement {
    static get observedAttributes() { return ['state', 'theme', 'size', 'bg', 'still', 'label']; }

    constructor() {
      super();
      this.uid = 'dw' + Math.random().toString(36).slice(2, 7);
      this.root = this.attachShadow({ mode: 'open' });
      this.root.innerHTML =
        '<style>' +
        ':host{display:inline-block;width:280px;height:280px;line-height:0;' +
        '-webkit-tap-highlight-color:transparent;user-select:none}' +
        'svg{width:100%;height:100%;display:block;overflow:visible;touch-action:none}' +
        'svg:active{cursor:grabbing}' +
        '</style>' + markup(this.uid);

      this.$ = function (sel) { return this.root.querySelector(sel); };
      this.$$ = function (sel) { return Array.prototype.slice.call(this.root.querySelectorAll(sel)); };

      this.svg = this.$('svg');
      this.cfg = { state: 'idle', theme: 'pastel', size: 280, bg: true };
      this.t = 0;
      this.rand = Math.random;
      this.k = {
        sq: 0, sqV: 0, tilt: 0, tiltV: 0, gx: 0, gxV: 0, gy: 0, gyV: 0,
        ox: 0, oxV: 0, oy: 0, oyV: 0, lid: 1, lidV: 0, happy: 0, happyV: 0,
        sleepy: 0, sleepyV: 0, open: 0, openV: 0, lift: 0, liftV: 0,
        handL: 0, handLV: 0, handR: 0, handRV: 0, rock: 0, rockV: 0,
        badge: 0, badgeV: 0, dots: 0, dotsV: 0, ring: 0, ringV: 0, zzz: 0, zzzV: 0,
        brow: 0, browV: 0, gazeY: 0, gazeYV: 0
      };
      this.blink = { next: 1.2, t: -1 };
      this.drift = { next: 0.5, x: 0, y: 0 };
      this.state = { t: 0, prev: 'idle', landed: true, hopT: 0 };
      this.sparks = [];
      this.confetti = [];
      this.lookLock = null;
      this.drag = null;
      this._reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches
        && !this.hasAttribute('motion'));
      this.petals = this.$$('.petal');
      this.petalPhase = [0.0, 1.7, 3.1, 4.6];

      this._applyTheme('pastel');
      this._buildFx();
      this._bind();
    }

    connectedCallback() {
      this._readAttrs();
      if (!this.hasAttribute('still')) live.add(this);
      this.step(0);
    }
    disconnectedCallback() { live.delete(this); }

    attributeChangedCallback(n, o, v) {
      if (o === v) return;
      if (n === 'still') {
        if (v !== null) live.delete(this); else if (this.isConnected) live.add(this);
        return;
      }
      if (this._applying) return;
      this._readAttrs();
      this.step(0);
    }

    _readAttrs() {
      var C = this.cfg;
      var s = (this.getAttribute('state') || 'idle').toLowerCase();
      if (STATES.indexOf(s) < 0) s = 'idle';
      if (s !== C.state) { this.state.prev = C.state; C.state = s; this._enter(s); }
      var th = (this.getAttribute('theme') || 'pastel').toLowerCase();
      if (!THEMES[th]) th = 'pastel';
      if (th !== C.theme) { C.theme = th; this._applyTheme(th); }
      if (this.hasAttribute('size')) {
        var sz = parseInt(this.getAttribute('size'), 10);
        if (sz > 40 && sz < 2000) { C.size = sz; this.style.width = sz + 'px'; this.style.height = sz + 'px'; }
      }
      C.bg = this.getAttribute('bg') !== 'off';
      this._bg((this.getAttribute('bg') || 'on') !== 'off');
      this.setAttribute('role', 'img');
      this.setAttribute('aria-label', this.getAttribute('label') || ('DaWith 마스코트 · ' + (STATE_LABEL[C.state] || C.state)));
    }

    _bg(on) { this.$('.bg').style.display = on ? '' : 'none'; }

    /* ------------------------------------------------------------ colours */
    _applyTheme(name) {
      var T = THEMES[name] || THEMES.pastel, C = this.cfg, q = this.$.bind(this);
      C.theme = name;
      this.T = T;
      var st = function (sel, color, extra) {
        var el = q(sel); if (!el) return;
        el.setAttribute('stop-color', color);
        if (extra) for (var k in extra) el.setAttribute(k, extra[k]);
      };
      st('.st-bg0', T.bg[0]); st('.st-bg1', T.bg[1]); st('.st-bg2', T.bg[2]);
      st('.st-bd0', T.body[0]); st('.st-bd1', T.body[1]); st('.st-bd2', T.body[2]);
      st('.st-pt0', tint(T.petals[0], 0.34)); st('.st-pt1', tint(T.petals[0], 0.06)); st('.st-pt2', shade(T.petals[0], 0.14));
      st('.st-bg-badge0', tint(T.badge, 0.2)); st('.st-bg-badge1', shade(T.badge, 0.12));

      // petals keep one gradient but each petal overrides its own fill stops via inline radial? simpler: solid + gloss
      this.petals.forEach(function (g, i) {
        var col = T.petals[PETAL_COLOR[i]];
        g.setAttribute('transform', 'rotate(' + PETAL_ANGLE[i] + ')');
        g.querySelector('.petalBody').setAttribute('fill', col);
        g.querySelector('.petalBody').setAttribute('opacity', '1');
        g.querySelector('.petalGloss').setAttribute('fill', tint(col, 0.55));
      });
      st('.st-lt0', tint(T.body[0], 0.95), { 'stop-opacity': name === 'dark' ? '.28' : '.75' });
      st('.st-lt1', tint(T.body[0], 0.95), { 'stop-opacity': '0' });
      var shadeCol = name === 'dark' ? shade(T.body[2], 0.3) : shade(mix(T.body[2], T.petals[0], 0.35), 0.12);
      st('.st-sh0', shadeCol, { 'stop-opacity': name === 'dark' ? '.6' : '.5' });
      st('.st-sh1', shadeCol, { 'stop-opacity': '0' });
      st('.st-gr0', T.shadow, { 'stop-opacity': '.5' });
      st('.st-gr1', T.shadow, { 'stop-opacity': '0' });
      this.$$('.bodyRim').forEach(function (e) {
        e.setAttribute('stroke', name === 'dark' ? tint(T.petals[1], 0.35) : tint(T.body[0], 0.75));
        e.setAttribute('opacity', name === 'dark' ? '.30' : '.35');
      });
      this.$('.ground').setAttribute('opacity', '1');
      var bodyEl = this.$('.body');
      if (bodyEl) {
        bodyEl.setAttribute('stroke', name === 'dark' ? 'rgba(150,200,255,.30)' : shade(T.body[2], 0.16));
        bodyEl.setAttribute('stroke-width', '1.4');
        bodyEl.setAttribute('stroke-opacity', name === 'dark' ? '.5' : '.55');
      }
      this.$$('.eyeShape').forEach(function (e) { e.setAttribute('fill', T.ink); });
      this.$$('.eyeGlint').forEach(function (e) { e.setAttribute('fill', T.body[0]); });
      this.$$('.eyeGlint2').forEach(function (e) { e.setAttribute('fill', T.body[0]); e.setAttribute('opacity', '.7'); });
      this.$$('.happyEye').forEach(function (e) { e.setAttribute('stroke', T.ink); });
      this.$$('.sleepEye').forEach(function (e) { e.setAttribute('stroke', T.ink); });
      this.$$('.brow').forEach(function (e) { e.setAttribute('stroke', T.ink); });
      this.$$('.mouth').forEach(function (e) { e.setAttribute('stroke', T.mouth); });
      this.$$('.cheek').forEach(function (e) { e.setAttribute('fill', T.blush); });
      this.$('.mouthHole').setAttribute('fill', T.mouth);
      this.$('.tongue').setAttribute('fill', T.tongue);
      this.$('.badgePins')?.setAttribute('fill', T.badge);
      this.$$('.dw path').forEach(function (e) {
        e.setAttribute('stroke', T.badgeInk);
        e.setAttribute('opacity', '.9');
      });
      this.$$('.palm').forEach(function (e) { e.setAttribute('fill', T.body[0]); });
      this.$$('.thumb').forEach(function (e) { e.setAttribute('fill', T.body[0]); });
      this.$$('.crease').forEach(function (e) { e.setAttribute('stroke', shade(T.body[2], 0.12)); });
      this.$('.ringPath').setAttribute('stroke', T.ring);
      this.$('.ringDot').setAttribute('fill', T.ink);
      this.$('.ringDot').setAttribute('opacity', '.55');
      this.$$('.dot').forEach(function (e) { e.setAttribute('fill', T.soft); });
      this.$$('.zz').forEach(function (e) { e.setAttribute('stroke', T.zzz); });
      this.$$('.spark').forEach(function (e) { e.setAttribute('fill', T.spark); });
      this.$('.checkBg').setAttribute('fill', T.check);
      this.$('.checkTick').setAttribute('stroke', '#ffffff');
      this.$$('.conf').forEach(function (e, i) {
        e.setAttribute('fill', T.petals[i % 4]);
      });
      this._paintHands();
    }

    _buildFx() {
      var self = this;
      this.confettiEls = this.$$('.conf');
      this.sparkEls = this.$$('.spark');
      this.confettiEls.forEach(function (e) { e.setAttribute('opacity', '0'); });
      this.sparkEls.forEach(function (e) { e.setAttribute('opacity', '0'); });
    }

    _paintHands() {
      var T = this.T;
      this.$$('.hand').forEach(function (g) {
        g.querySelectorAll('.palm, .thumb').forEach(function (e) {
          e.setAttribute('fill', mix(T.body[0], T.body[2], 0.45));
          e.setAttribute('stroke', shade(T.body[2], 0.05));
          e.setAttribute('stroke-width', '1.1');
        });
        g.querySelectorAll('.crease').forEach(function (e) {
          e.setAttribute('fill', 'none');
          e.setAttribute('stroke', shade(T.body[2], 0.14));
          e.setAttribute('stroke-width', '1.6');
          e.setAttribute('stroke-linecap', 'round');
          e.setAttribute('opacity', '.8');
        });
      });
    }

    /* ------------------------------------------------------------ state fx */
    _enter(s) {
      var st = this.state;
      st.t = 0;
      if (s === 'happy') { st.hopT = 0; this.k.sqV -= 1.6; }
      if (s === 'celebrate') { this._burst(7); this.k.sqV -= 2.4; this._throwConfetti(); this.celebrationNext = 2.4; }
      if (s === 'thinking') { this.k.browV += 2.2; }
      if (s === 'sleep') { this.k.lidV += 0; }
    }

    _burst(n) {
      for (var i = 0; i < n; i++) {
        this.sparks.push({
          a: -Math.PI / 2 + (i / Math.max(1, n - 1) - 0.5) * 2.6 + (this.rand() - 0.5) * 0.3,
          d: 96 + this.rand() * 14, t: 0, s: 6 + this.rand() * 6, r: this.rand() * 90
        });
      }
      if (this.sparks.length > 12) this.sparks = this.sparks.slice(-12);
    }

    _throwConfetti() {
      var list = [];
      for (var i = 0; i < 12; i++) {
        list.push({
          x: (this.rand() - 0.5) * 230, y: -170 - this.rand() * 70,
          vy: 66 + this.rand() * 54, vx: (this.rand() - 0.5) * 34,
          rot: this.rand() * 360, vr: (this.rand() - 0.5) * 320, life: 0,
          delay: this.rand() * 0.45
        });
      }
      this.confetti = list;
    }

    poke() {
      this.k.sqV -= 2.6;
      this.k.rockV += (this.rand() - 0.5) * 90;
      this.dispatchEvent(new CustomEvent('poke'));
      return this;
    }
    lookAt(x, y) { this.lookLock = x == null ? null : [x, y]; return this; }
    setState(s) { this.setAttribute('state', s); return this; }
    setTheme(t) { this.setAttribute('theme', t); return this; }
    get stateName() { return this.cfg.state; }

    _bind() {
      var self = this;
      var svg = this.svg;
      svg.addEventListener('pointerdown', function (e) {
        if (self.hasAttribute('still')) return;
        try { svg.setPointerCapture(e.pointerId); } catch (err) { }
        self.drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false };
      });
      svg.addEventListener('pointermove', function (e) {
        var d = self.drag; if (!d) return;
        var r = svg.getBoundingClientRect(), sc = 400 / Math.max(1, r.width);
        d.dx = (e.clientX - d.x) * sc; d.dy = (e.clientY - d.y) * sc;
        if (Math.hypot(d.dx, d.dy) > 7) d.moved = true;
      });
      var up = function () {
        var d = self.drag; if (!d) return;
        self.drag = null;
        if (!d.moved) self.poke();
        self.dispatchEvent(new CustomEvent('change', { detail: { state: self.cfg.state, theme: self.cfg.theme } }));
      };
      svg.addEventListener('pointerup', up);
      svg.addEventListener('pointercancel', up);
      svg.addEventListener('pointerleave', up);
    }

    /* ------------------------------------------------------------ simulation */
    step(dt) {
      if (this.hasAttribute('still') || this._reduce) dt = 0;
      var k = this.k, C = this.cfg, st = this.state, s = C.state, t = (this.t += dt);
      st.t += dt;

      var still = this.hasAttribute('still');
      var T = this.T;

      /* gaze target */
      var gx = 0, gy = 0, fromPointer = false;
      if (this.lookLock) { gx = this.lookLock[0]; gy = this.lookLock[1]; fromPointer = true; }
      else if (!still && now() - ptr.t < 2.6) {
        var r = this.getBoundingClientRect();
        if (r.width) {
          gx = Math.tanh((ptr.x - (r.left + r.width / 2)) / (r.width * 0.5));
          gy = Math.tanh((ptr.y - (r.top + r.height * 0.5)) / (r.height * 0.5));
          fromPointer = true;
        }
      }
      if (!fromPointer) {
        if (t > this.drift.next) {
          var rr = this.rand();
          this.drift.x = rr < 0.32 ? 0 : (this.rand() - 0.5) * 1.1;
          this.drift.y = rr < 0.32 ? 0 : (this.rand() - 0.5) * 0.6;
          this.drift.next = t + 1.2 + this.rand() * 2.6;
        }
        gx = this.drift.x; gy = this.drift.y;
      }

      /* per-state targets */
      var sqT = 0, tiltT = 0, lidT = 1, happyT = 0, sleepyT = 0, openT = 0, liftT = 0;
      var handLT = 0.18, handRT = 0.18, badgeT = 0, dotsT = 0, ringT = 0, zzzT = 0, browT = 0;
      var blinkRate = 1, breathe = 3.6;

      if (s === 'happy') {
        var per = 0.95, air = 0.46;
        st.hopT += dt;
        var hp = st.hopT % per;
        if (hp < air) {
          var u = hp / air;
          liftT = 30 * 4 * u * (1 - u);
          sqT = 0.05;
          if (st.landed) { st.landed = false; k.sqV += 2.0; }
        } else {
          if (!st.landed) { st.landed = true; k.sqV -= 3.0; if (this.rand() < 0.7) this._burst(2); }
          liftT = 0; sqT = -0.02;
        }
        happyT = 1; openT = 0.55; handLT = 1; handRT = 1; tiltT = Math.sin(t * 4) * 3;
        breathe = 2.6;
      } else if (s === 'thinking') {
        gx = 0.62 + 0.1 * Math.cos(t * 1.4); gy = -0.7 + 0.08 * Math.sin(t * 1.2);
        lidT = 0.86; tiltT = -5 + 2 * Math.sin(t * 1.1);
        dotsT = 1; browT = 1; handRT = 0.85; handLT = 0.1; breathe = 3.2; blinkRate = 0.55;
      } else if (s === 'working') {
        var scan = (t * 0.72) % 1;
        gx = -0.7 + scan * 1.4; gy = 0.3;
        lidT = 0.9; ringT = 1; handLT = 0.75; handRT = 0.75;
        tiltT = Math.sin(t * 3.2) * 1.6; sqT = 0.012 * Math.sin(t * TAU * 2.0);
        breathe = 2.4; blinkRate = 0.5;
      } else if (s === 'celebrate') {
        if (st.t > (this.celebrationNext || 0)) { this._throwConfetti(); this.celebrationNext = st.t + 2.6; }
        happyT = 1; openT = 1; badgeT = 1; gy = -0.15;
        liftT = 6 + 4 * Math.sin(t * 6);
        tiltT = Math.sin(t * 5) * 4; handLT = 1.25; handRT = 1.25;
        breathe = 2.2; sqT = 0.02 * Math.sin(t * 6);
      } else if (s === 'sleep') {
        sleepyT = 1; lidT = 0.05; zzzT = 1; gy = 0.25; gx *= 0.2;
        tiltT = 6; handLT = -0.35; handRT = -0.35; sqT = -0.015;
        breathe = 5.2; blinkRate = 0;
      } else {
        /* idle */
        handLT = 0.18 + Math.sin(t * 1.05) * 0.06;
        handRT = 0.18 + Math.sin(t * 1.05 + 0.6) * 0.06;
      }

      /* blink */
      var lidB = 1;
      if (!still && s !== 'sleep' && blinkRate > 0) {
        var B = this.blink;
        if (B.t < 0 && t > B.next) {
          B.t = 0;
          var dbl = this.rand() < 0.15;
          B.next = t + (dbl ? 0.34 : (2.2 + this.rand() * 3.4) / blinkRate);
        }
        if (B.t >= 0) {
          B.t += dt;
          var bt = B.t;
          lidB = bt < 0.07 ? 1 - (bt / 0.07) * 0.95 : bt < 0.1 ? 0.05 : bt < 0.24 ? 0.05 + 0.95 * (1 - Math.pow(1 - (bt - 0.1) / 0.14, 3)) : 1;
          if (bt > 0.24) B.t = -1;
        }
      }
      var lidTarget = s === 'sleep' ? 0.04 : lidT * lidB;

      /* drag */
      var dragTX = 0, dragTY = 0, dk = 170, dd = 7;
      if (this.drag) {
        var dl = Math.hypot(this.drag.dx, this.drag.dy), lim = 36;
        var f = dl > 0 ? lim * Math.tanh(dl * 0.5 / lim) / dl : 0;
        dragTX = this.drag.dx * f; dragTY = this.drag.dy * f; dk = 480; dd = 30;
      }

      /* integrate (substeps keep the springs stable at any frame rate) */
      var n = Math.max(1, Math.ceil(dt / (1 / 240))), h = dt / n;
      for (var i = 0; i < n; i++) {
        k.sqV += (240 * (sqT - k.sq) - 13 * k.sqV) * h; k.sq += k.sqV * h;
        k.tiltV += (150 * (tiltT - k.tilt) - 13 * k.tiltV) * h; k.tilt += k.tiltV * h;
        k.gxV += (260 * (gx - k.gx) - 28 * k.gxV) * h; k.gx += k.gxV * h;
        k.gyV += (240 * (gy - k.gy) - 28 * k.gyV) * h; k.gy += k.gyV * h;
        k.oxV += (dk * (dragTX - k.ox) - dd * k.oxV) * h; k.ox += k.oxV * h;
        k.oyV += (dk * (dragTY - k.oy) - dd * k.oyV) * h; k.oy += k.oyV * h;
        k.lidV += (420 * (lidTarget - k.lid) - 26 * k.lidV) * h; k.lid += k.lidV * h;
        k.happyV += (330 * (happyT - k.happy) - 30 * k.happyV) * h; k.happy += k.happyV * h;
        k.sleepyV += (280 * (sleepyT - k.sleepy) - 28 * k.sleepyV) * h; k.sleepy += k.sleepyV * h;
        k.openV += (330 * (openT - k.open) - 26 * k.openV) * h; k.open += k.openV * h;
        k.liftV += (300 * (liftT - k.lift) - 19 * k.liftV) * h; k.lift += k.liftV * h;
        k.handLV += (240 * (handLT - k.handL) - 20 * k.handLV) * h; k.handL += k.handLV * h;
        k.handRV += (240 * (handRT - k.handR) - 20 * k.handRV) * h; k.handR += k.handRV * h;
        k.rockV += (60 * (0 - k.rock) - 9 * k.rockV) * h; k.rock += k.rockV * h;
        k.badgeV += (320 * (badgeT - k.badge) - 18 * k.badgeV) * h; k.badge += k.badgeV * h;
        k.dotsV += (260 * (dotsT - k.dots) - 20 * k.dotsV) * h; k.dots += k.dotsV * h;
        k.ringV += (240 * (ringT - k.ring) - 20 * k.ringV) * h; k.ring += k.ringV * h;
        k.zzzV += (220 * (zzzT - k.zzz) - 18 * k.zzzV) * h; k.zzz += k.zzzV * h;
        k.browV += (200 * (browT - k.brow) - 16 * k.browV) * h; k.brow += k.browV * h;
      }
      if (still) {
        ['sq', 'tilt', 'gx', 'gy', 'ox', 'oy', 'lid', 'happy', 'sleepy', 'open', 'lift', 'handL', 'handR', 'rock', 'badge', 'dots', 'ring', 'zzz', 'brow']
          .forEach(function (key, idx) {
            var target = [sqT, tiltT, gx, gy, 0, 0, lidTarget, happyT, sleepyT, openT, liftT, handLT, handRT, 0, badgeT, dotsT, ringT, zzzT, browT][idx];
            k[key] = target;
          });
        k.lid = lidTarget;
      }

      this._render(dt, t, { breathe: Math.sin(t * TAU / breathe) * 0.014, still: still });
    }

    /* ------------------------------------------------------------ render */
    _render(dt, t, o) {
      var k = this.k, T = this.T, C = this.cfg, s = C.state, i;
      var sq = k.sq + (o.still ? 0 : o.breathe);
      var sy = 1 + sq, sx = 1 - sq * 0.62;
      var bx = k.ox * 0.5, by = k.oy * 0.5 - k.lift;
      var tilt = k.tilt + k.rock * 0.1;

      this.$('.bodyWrap').setAttribute('transform',
        'translate(' + bx.toFixed(2) + ' ' + by.toFixed(2) + ') ' +
        'translate(0 84) rotate(' + tilt.toFixed(2) + ') scale(' + sx.toFixed(4) + ' ' + sy.toFixed(4) + ') translate(0 -84)');

      /* petals follow the body loosely */
      var pSq = sq * 0.55;
      this.$('.petals').setAttribute('transform',
        'translate(' + (bx * 0.6).toFixed(2) + ' ' + (by * 0.5).toFixed(2) + ') ' +
        'translate(0 84) rotate(' + (tilt * 0.5).toFixed(2) + ') scale(' + (1 - pSq * 0.6).toFixed(4) + ' ' + (1 + pSq).toFixed(4) + ') translate(0 -84)');

      for (i = 0; i < this.petals.length; i++) {
        var sway = Math.sin(t * 1.15 + this.petalPhase[i]) * 2.2 + Math.sin(t * 0.57 + this.petalPhase[i] * 2) * 1.2;
        if (s === 'sleep') sway *= 0.35;
        if (s === 'celebrate') sway += Math.sin(t * 9 + i) * 3;
        var extra = 0;
        if (s === 'working') extra = Math.sin(t * 6 + i * 1.6) * 1.6;
        this.petals[i].setAttribute('transform',
          'rotate(' + (PETAL_ANGLE[i] + sway + extra + k.rock * 0.3).toFixed(2) + ') scale(' + (1 + (s === 'happy' ? 0.03 * Math.sin(t * 6 + i) : 0)).toFixed(3) + ')');
      }

      /* ground shadow */      var lift = Math.max(0, k.lift);
      var gr = this.$('.ground');
      gr.setAttribute('rx', (56 * (1 - lift / 160)).toFixed(1));
      gr.setAttribute('ry', (10 * (1 - lift / 200)).toFixed(2));
      gr.setAttribute('opacity', (0.22 * (1 - lift / 120)).toFixed(3));
      gr.setAttribute('cx', (bx * 0.7).toFixed(1));

      /* face */
      var eyeBase = -24, eyeGap = 32, erx = 15.5, ery = 17.5;
      var Rs = 66, yaw = k.gx * 0.5, pit = k.gy * 0.4;
      var faces = [];
      for (i = 0; i < 2; i++) {
        var side = i === 0 ? -1 : 1;
        var ax = side * eyeGap, ay = eyeBase;
        var z0 = Math.sqrt(Math.max(0, Rs * Rs - ax * ax - ay * ay));
        var x1 = ax * Math.cos(yaw) + z0 * Math.sin(yaw);
        var z1 = -ax * Math.sin(yaw) + z0 * Math.cos(yaw);
        var y2 = ay * Math.cos(pit) + z1 * Math.sin(pit);
        var z2 = -ay * Math.sin(pit) + z1 * Math.cos(pit);
        var fs = 0.66 + 0.34 * (z2 / Rs);
        faces.push({ x: x1, y: y2, fs: fs });
      }
      var lidS = clamp(k.lid, 0.04, 1.25);
      var happyA = clamp(k.happy, 0, 1), sleepyA = clamp(k.sleepy, 0, 1);
      var eyeA = clamp(1 - happyA - sleepyA, 0, 1);

      var eyes = this.$$('.eye'), happies = this.$$('.happyEye'), sleepies = this.$$('.sleepEye'), cheeks = this.$$('.cheek');
      for (i = 0; i < 2; i++) {
        var f = faces[i], E = eyes[i];
        var w = erx * 2 * f.fs, hh = ery * 2 * f.fs * lidS;
        E.setAttribute('transform', 'translate(' + f.x.toFixed(2) + ' ' + f.y.toFixed(2) + ')');
        var sh = E.querySelector('.eyeShape');
        sh.setAttribute('rx', (w / 2).toFixed(2));
        sh.setAttribute('ry', (hh / 2).toFixed(2));
        E.setAttribute('opacity', eyeA.toFixed(3));
        var gl = E.querySelector('.eyeGlint'), gl2 = E.querySelector('.eyeGlint2');
        gl.setAttribute('cx', (-w * 0.16).toFixed(2)); gl.setAttribute('cy', (-hh * 0.2).toFixed(2));
        gl.setAttribute('r', (Math.min(w, hh) * 0.17).toFixed(2));
        gl.setAttribute('opacity', (lidS < 0.5 ? 0 : 0.95 * eyeA).toFixed(2));
        gl2.setAttribute('cx', (w * 0.16).toFixed(2)); gl2.setAttribute('cy', (hh * 0.22).toFixed(2));
        gl2.setAttribute('r', (Math.min(w, hh) * 0.08).toFixed(2));
        gl2.setAttribute('opacity', (lidS < 0.5 ? 0 : 0.7 * eyeA).toFixed(2));

        /* happy ^ ^ */
        var hw = 15 * f.fs, hy = f.y - 2;
        happies[i].setAttribute('d', 'M' + (f.x - hw).toFixed(2) + ',' + (hy + 7).toFixed(2) +
          'Q' + f.x.toFixed(2) + ',' + (hy - 9).toFixed(2) + ' ' + (f.x + hw).toFixed(2) + ',' + (hy + 7).toFixed(2));
        happies[i].setAttribute('stroke-width', (5.6 * f.fs).toFixed(2));
        happies[i].setAttribute('stroke-linecap', 'round');
        happies[i].setAttribute('fill', 'none');
        happies[i].setAttribute('opacity', happyA.toFixed(3));

        /* sleep ‿ ‿ */
        var sw = 14 * f.fs;
        sleepies[i].setAttribute('d', 'M' + (f.x - sw).toFixed(2) + ',' + (f.y - 1).toFixed(2) +
          'Q' + f.x.toFixed(2) + ',' + (f.y + 9).toFixed(2) + ' ' + (f.x + sw).toFixed(2) + ',' + (f.y - 1).toFixed(2));
        sleepies[i].setAttribute('stroke-width', (5.2 * f.fs).toFixed(2));
        sleepies[i].setAttribute('stroke-linecap', 'round');
        sleepies[i].setAttribute('fill', 'none');
        sleepies[i].setAttribute('opacity', sleepyA.toFixed(3));

        /* cheeks */
        var ch = cheeks[i];
        ch.setAttribute('cx', (f.x + (i === 0 ? -20 : 20) * f.fs).toFixed(2));
        ch.setAttribute('cy', (f.y + 25).toFixed(2));
        ch.setAttribute('rx', (13 * f.fs).toFixed(2));
        ch.setAttribute('ry', (7.5 * f.fs).toFixed(2));
        ch.setAttribute('opacity', (0.42 + 0.3 * happyA).toFixed(3));

        /* brows */
        var bw = 12 * f.fs, byy = f.y - 31 - k.brow * 3 - (i === 1 ? k.brow * 2 : 0);
        var brow = this.$$('.brow')[i];
        brow.setAttribute('d', 'M' + (f.x - bw).toFixed(2) + ',' + (byy + (i === 1 ? -2 : 2) * k.brow).toFixed(2) +
          'Q' + f.x.toFixed(2) + ',' + (byy - 5).toFixed(2) + ' ' + (f.x + bw).toFixed(2) + ',' + (byy + (i === 1 ? -2 : 2) * k.brow).toFixed(2));
        brow.setAttribute('stroke-width', '3.2');
        brow.setAttribute('stroke-linecap', 'round');
        brow.setAttribute('fill', 'none');
        brow.setAttribute('opacity', clamp(k.brow, 0, 1).toFixed(3));
      }

      /* mouth */
      var my = 8 + Math.sin(t * 1.6) * 1.1;
      var mouth = this.$('.mouth');
      var md;
      if (s === 'thinking') md = 'M-9,' + my + ' q4.5,-5 9,0 q4.5,5 9,0';
      else if (s === 'sleep') md = 'M-6,' + (my + 2) + ' q6,4 12,0';
      else if (s === 'celebrate' || s === 'happy') md = 'M-11,' + (my - 1) + ' q11,11 22,0';
      else md = 'M-12,' + (my - 2) + ' q12,12 24,0';
      mouth.setAttribute('d', md);
      mouth.setAttribute('stroke-width', '3.6');
      mouth.setAttribute('stroke-linecap', 'round');
      mouth.setAttribute('opacity', clamp(1 - k.open * 0.9, 0, 1).toFixed(3));
      mouth.setAttribute('fill', 'none');

      var openG = this.$('.openMouth');
      var oa = clamp(k.open, 0, 1);
      openG.setAttribute('opacity', oa.toFixed(3));
      var hole = this.$('.mouthHole'), tongue = this.$('.tongue');
      hole.setAttribute('cx', 0); hole.setAttribute('cy', (my + 2).toFixed(1));
      hole.setAttribute('rx', (12 * (0.62 + 0.38 * oa)).toFixed(2));
      hole.setAttribute('ry', (11.5 * oa).toFixed(2));
      tongue.setAttribute('cx', 0); tongue.setAttribute('cy', (my + 6 + oa * 2).toFixed(2));
      tongue.setAttribute('rx', (7 * oa).toFixed(2)); tongue.setAttribute('ry', (4.4 * oa).toFixed(2));

      /* badge (Dw mark) */
      var badge = this.$('.badge');
      badge.setAttribute('transform', 'translate(' + (bx * 0.2).toFixed(2) + ' ' + (by * 0.2 + 50 + Math.sin(t * 1.2) * 0.5).toFixed(2) + ')');
      this.$$('.dw path').forEach(function (p) {
        p.setAttribute('fill', 'none');
        p.setAttribute('stroke-width', '3.6');
        p.setAttribute('stroke-linecap', 'round');
        p.setAttribute('stroke-linejoin', 'round');
      });
      /* hands */
      var hands = this.$$('.hand');
      var hL = k.handL, hR = k.handR;
      var hdata = [
        { x: -70, y: 42, r: -20 + hL * 26, dx: -3 - hL * 5, dy: -hL * 26 },
        { x: 70, y: 42, r: 20 - hR * 26, dx: 3 + hR * 5, dy: -hR * 26 }
      ];
      for (i = 0; i < 2; i++) {
        var H = hands[i], hd = hdata[i];
        var hx2 = hd.x + hd.dx + Math.sin(t * 2.1 + i * 1.4) * (1 + Math.abs(hL) * 3);
        var hy2 = hd.y + hd.dy + Math.cos(t * 2.4 + i) * (0.8 + Math.abs(hL) * 2);
        H.setAttribute('transform', 'translate(' + hx2.toFixed(2) + ' ' + hy2.toFixed(2) + ') rotate(' + hd.r.toFixed(2) + ')');
      }

      /* thinking dots */
      var dotsA = clamp(k.dots, 0, 1);
      this.$$('.dot').forEach(function (d, idx) {
        var i2 = idx;
        var dx = 22 + i2 * 19 + Math.sin(t * 1.5 + i2) * 3;
        var dy = -118 - i2 * 20 - (Math.sin(t * 1.8 - i2 * 0.7) + 1) * 4;
        var r = 4.6 + i2 * 2.2;
        d.setAttribute('cx', dx.toFixed(1)); d.setAttribute('cy', dy.toFixed(1));
        d.setAttribute('r', r.toFixed(1));
        d.setAttribute('opacity', (dotsA * (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 2.6 - i2 * 0.9)))).toFixed(3));
      });

      /* working ring */
      var ringA = clamp(k.ring, 0, 1);
      var ring = this.$('.ring');
      ring.setAttribute('opacity', ringA.toFixed(3));
      ring.setAttribute('transform', 'rotate(' + (-t * 46).toFixed(2) + ' 0 0)');
      var ringPath = this.$('.ringPath');
      ringPath.setAttribute('fill', 'none');
      ringPath.setAttribute('stroke-width', '3.2');
      ringPath.setAttribute('stroke-dasharray', '9 21');
      ringPath.setAttribute('stroke-linecap', 'round');
      ringPath.setAttribute('opacity', (0.5 * ringA).toFixed(2));
      var ang = t * 2.2;
      this.$('.ringDot').setAttribute('cx', (Math.cos(ang) * 132).toFixed(1));
      this.$('.ringDot').setAttribute('cy', (Math.sin(ang) * 132).toFixed(1));
      this.$('.ringDot').setAttribute('opacity', ringA.toFixed(2));

      /* zzz */
      var zA = clamp(k.zzz, 0, 1);
      this.$$('.zz').forEach(function (z, idx) {
        var u = ((t * 0.45 + idx * 0.34) % 1);
        var op = Math.sin(Math.PI * u) * 0.85 * zA;
        var sc = (0.62 + u * 0.62) * (idx === 0 ? 0.9 : 1.08);
        z.setAttribute('transform',
          'translate(' + (36 + u * 30).toFixed(1) + ' ' + (-124 - u * 52).toFixed(1) + ') scale(' + sc.toFixed(2) + ') rotate(' + (-12 + idx * 6) + ')');
        z.setAttribute('opacity', op.toFixed(3));
        z.setAttribute('fill', 'none');
        z.setAttribute('stroke-width', '4');
        z.setAttribute('stroke-linecap', 'round');
        z.setAttribute('stroke-linejoin', 'round');
      });

      /* check badge */
      var bA = clamp(k.badge, 0, 1);
      var check = this.$('.check');
      check.setAttribute('opacity', clamp(bA * 1.3, 0, 1).toFixed(3));
      check.setAttribute('transform',
        'translate(' + (98 + bx * 0.4).toFixed(1) + ' ' + (-84 + by * 0.5).toFixed(1) + ') scale(' + bA.toFixed(3) + ') rotate(' + ((1 - bA) * -40).toFixed(1) + ')');
      this.$('.checkTick').setAttribute('fill', 'none');
      this.$('.checkTick').setAttribute('stroke-width', '4.6');
      this.$('.checkTick').setAttribute('stroke-linecap', 'round');
      this.$('.checkTick').setAttribute('stroke-linejoin', 'round');

      /* sparkles */
      for (i = 0; i < this.sparkEls.length; i++) {
        var sp = this.sparkEls[i], q = this.sparks[i];
        if (!q) { sp.setAttribute('opacity', '0'); continue; }
        var life = clamp(q.t / 0.85, 0, 1);
        var sc2 = Math.sin(Math.PI * life) * q.s;
        var rad = q.d + life * 16;
        sp.setAttribute('transform', 'translate(' + (Math.cos(q.a) * rad + bx).toFixed(1) + ' ' +
          (Math.sin(q.a) * rad * 0.95 + by).toFixed(1) + ') rotate(' + (q.r + life * 110).toFixed(1) + ') scale(' + Math.max(0.01, sc2).toFixed(2) + ')');
        sp.setAttribute('opacity', q.t < 0 ? '0' : (1 - life * 0.4).toFixed(2));
      }

      /* confetti */
      if (!o.still) {
        for (i = 0; i < this.confetti.length; i++) {
          var c = this.confetti[i];
          c.life += dt;
          c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
        }
      }
      this.confettiEls.forEach(function (el, idx) {
        var c = this.confetti[idx];
        if (!c || c.y > 240 || c.life < c.delay) { el.setAttribute('opacity', '0'); return; }
        el.setAttribute('x', c.x.toFixed(1));
        el.setAttribute('y', c.y.toFixed(1));
        el.setAttribute('transform', 'rotate(' + c.rot.toFixed(1) + ' ' + (c.x + 3.5).toFixed(1) + ' ' + (c.y + 5.5).toFixed(1) + ')');
        el.setAttribute('opacity', '0.95');
      }, this);

      /* particles clock */
      if (!o.still) {
        this.sparks.forEach(function (p) { p.t += dt; });
        this.sparks = this.sparks.filter(function (p) { return p.t < 0.85; });
      }
    }

    /* ------------------------------------------------------------ exports */
    _settlePose() {
      // a blink or a squash caught mid-flight would look broken in a still export
      this.blink.t = -1;
      this.k.lid = this.cfg.state === 'sleep' ? 0.04 : 1;
      this.k.sq = 0; this.k.rock = 0; this.k.ox = 0; this.k.oy = 0; this.k.lift = 0;
      this._render(0, this.t, { breathe: 0, still: true });
    }

    toSVG(size, withBg) {
      this._settlePose();
      var clone = this.svg.cloneNode(true);
      clone.setAttribute('width', size || 512);
      clone.setAttribute('height', size || 512);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('viewBox', '-200 -200 400 400');
      if (!withBg) {
        var bg = clone.querySelector('.bg');
        if (bg) bg.parentNode.removeChild(bg);
      }
      var style = clone.querySelector('style');
      if (style) style.parentNode.removeChild(style);
      return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(clone);
    }

    toPNG(size, withBg) {
      var self = this, px = size || 1024;
      var str = this.toSVG(px, withBg);
      return new Promise(function (res, rej) {
        var img = new Image();
        img.onload = function () {
          var cv = document.createElement('canvas');
          cv.width = px; cv.height = px;
          var ctx = cv.getContext('2d');
          if (withBg) {
            var T = self.T;
            var g = ctx.createLinearGradient(0, 0, px, px);
            g.addColorStop(0, T.bg[0]); g.addColorStop(0.55, T.bg[1]); g.addColorStop(1, T.bg[2]);
            ctx.fillStyle = g; ctx.fillRect(0, 0, px, px);
          }
          ctx.drawImage(img, 0, 0, px, px);
          res(cv);
        };
        img.onerror = rej;
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(str);
      });
    }
  }

  DaWithMascot.STATES = STATES;
  DaWithMascot.STATE_LABEL = STATE_LABEL;
  DaWithMascot.THEMES = THEMES;
  window.DaWithMascot = DaWithMascot;
  window.DaWith = window.DaWith || {};
  window.DaWith.Mascot = DaWithMascot;
  customElements.define('dawith-mascot', DaWithMascot);
})();
