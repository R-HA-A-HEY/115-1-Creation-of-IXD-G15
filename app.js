'use strict';

import { saveScore, loadLeaderboard } from './db.js?v=20261122a';

// ==========================================
// 1. 全域狀態與基礎工具
// ==========================================
const $ = id => document.getElementById(id);

let nickname = '不要醬紙';
let replyCount = 0;
let selectedSticker = null;
let liked = false;
let surveyDone = false; // 是否已填過問卷（改用記憶體變數，可重複填寫）
let tissuePileTransitioning = false;
let rainTransitioning = false;
let cachedQrPayload = '';
let cachedQrSrc = '';

const RANDOM_NAMES = ['不要醬紙', '巾天好冷', '笑到擦眼淚', '冷到結冰', '濕在太好笑'];

function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(window._toast);
  window._toast = setTimeout(() => el.classList.remove('show'), 2100);
}

// ==========================================
// 2. 頁面切換與選單控制
// ==========================================
async function page(id) {
  if (id === 'discount' && !surveyDone) id = 'survey';

  document.querySelector('.site').classList.remove('game-page-settled');
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === id));
  closeMenu();
  window.scrollTo({ top: 0, behavior: 'instant' });

  if (id === 'ranking') await renderRanking();
  if (id === 'exchange') renderExchangeRecord();
  if (id === 'result') {
    renderExchangeRecord();
    renderResultQr();
  }
}

function closeMenu() {
  $('menu').classList.remove('open');
  $('menuShade').classList.remove('open');
}

document.querySelectorAll('[data-page]').forEach(btn => {
  btn.addEventListener('click', () => page(btn.dataset.page));
});

$('menuBtn').onclick = () => {
  $('menu').classList.add('open');
  $('menuShade').classList.add('open');
};
$('closeMenu').onclick = closeMenu;
$('menuShade').onclick = closeMenu;

$('faqBtn').onclick = () => {
  document.querySelectorAll('#faq details').forEach(d => { d.open = false; });
  page('faq');
};

document.querySelectorAll('.home-footer [data-footer]').forEach(btn => {
  btn.addEventListener('click', () => toast(btn.dataset.footer + '：頁面尚未提供'));
});

// ==========================================
// 3. 暱稱設定與 Unity 遊戲連動
// ==========================================
$('randomName').onclick = () => {
  $('nicknameInput').value = RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)];
};

$('startBtn').onclick = () => {
  nickname = $('nicknameInput').value.trim();
  if (!nickname) {
    toast('請先輸入暱稱');
    return;
  }

  replyCount = 0;
  selectedSticker = null;
  liked = false;

  $('comments').innerHTML = `
    <div class="reply">
      <span class="avatar small"></span>
      <div>
        <b>aaa_yoon</b> <small>3秒前</small>
        <p>笑死 看起來有夠難用</p>
        <span>♡ 1234 ▢ 1234</span>
        <div class="reply nested">
          <span class="avatar small"></span>
          <div>
            <b>aaa_yoon</b> <small>3秒前</small>
            <p>笑死 看起來有夠難用</p>
            <span>♡ 1234 ▢ 1234</span>
          </div>
        </div>
      </div>
    </div>
  `;
  $('replyProgress').textContent = '完成 0 / 3 次回覆';
  $('finishBtn').disabled = true;
  document.querySelectorAll('.stickers button').forEach(b => b.classList.remove('selected'));

  runTissuePileTransition($('startBtn'));
};

// Unity WebGL 呼叫的結束回呼
window.onUnityGameEnd = function (score) {
  completeGame(score);
};

function completeGame(score = 0) {
  const finalScore = Math.floor(score);
  $('score').textContent = `${finalScore}分`;

  try {
    localStorage.setItem('sujieCompletedChallenge', JSON.stringify({
      name: nickname,
      score: finalScore,
      completedAt: new Date().toISOString(),
      code: 'SJ-' + Date.now().toString(36).toUpperCase()
    }));
  } catch (e) {
    console.warn('遊玩紀錄無法儲存', e);
  }

  saveScore(nickname, finalScore);

  $('resultComments').replaceChildren();
  document.querySelectorAll('#comments > .reply').forEach(x => {
    $('resultComments').append(x.cloneNode(true));
  });

  page('result');
}

// ==========================================
// 4. 舊版留言互動（隱藏備用）
// ==========================================
$('postLike').onclick = () => {
  liked = !liked;
  $('postLike').innerHTML = (liked ? '♥' : '♡') + ` <span id="likeCount">${liked ? 1235 : 1234}</span>`;
};

document.querySelectorAll('[data-sticker]').forEach(btn => {
  btn.onclick = () => {
    selectedSticker = btn.dataset.sticker;
    document.querySelectorAll('[data-sticker]').forEach(x => x.classList.toggle('selected', x === btn));
    toast(`已選擇貼圖 ${selectedSticker}，可以送出回覆`);
  };
});

function sendReply() {
  const value = $('replyText').value.trim();
  if (!value && !selectedSticker) {
    toast('請輸入回覆或選擇貼圖');
    return;
  }

  const el = document.createElement('div');
  el.className = 'reply';

  const avatar = document.createElement('span');
  avatar.className = 'avatar small';

  const content = document.createElement('div');
  const title = document.createElement('b');
  title.textContent = nickname;

  const stamp = document.createElement('small');
  stamp.textContent = ' 剛剛';

  const p = document.createElement('p');
  p.textContent = value || `貼圖 ${selectedSticker}`;

  const meta = document.createElement('span');
  meta.textContent = '♡ 0 ▢ 0';

  content.append(title, stamp, p, meta);
  el.append(avatar, content);
  $('comments').append(el);

  $('replyText').value = '';
  selectedSticker = null;
  document.querySelectorAll('.stickers button').forEach(b => b.classList.remove('selected'));

  replyCount++;
  $('replyProgress').textContent = `完成 ${Math.min(replyCount, 3)} / 3 次回覆`;
  $('finishBtn').disabled = replyCount < 3;
  toast(replyCount >= 3 ? '已達成挑戰，可以完成！' : '回覆成功！');
}

$('sendReply').onclick = sendReply;
$('replyText').addEventListener('keydown', e => {
  if (e.key === 'Enter') sendReply();
});
$('finishBtn').onclick = () => {
  if (replyCount >= 3) completeGame();
};

// ==========================================
// 5. 排行榜與結果頁按鈕
// ==========================================
async function renderRanking() {
  const box = $('rankBox');
  box.replaceChildren();

  const data = await loadLeaderboard(5);
  if (!data || !data.length) {
    const p = document.createElement('p');
    p.className = 'empty-rank';
    p.innerHTML = '目前尚無挑戰紀錄<br>完成挑戰後會顯示在這裡';
    box.append(p);
    return;
  }

  data.forEach((entry, index) => {
    const row = document.createElement('div');
    row.className = 'rank-item';

    const name = document.createElement('span');
    name.textContent = `${index + 1}. ${entry.player_name}`;

    const scoreEl = document.createElement('b');
    scoreEl.textContent = `${Math.floor(entry.score)}分`;

    row.append(name, scoreEl);
    box.append(row);
  });
}

$('replay').onclick = () => page('nickname');
$('saveResult').onclick = () => toast('可使用手機截圖儲存此畫面');
$('shareResult').onclick = () => {
  const message = `我在舒潔水啦挑戰拿到 ${$('score').textContent}！`;
  const url = 'https://www.threads.net/intent/post?text=' + encodeURIComponent(message);
  window.open(url, '_blank', 'noopener,noreferrer');
};

// ==========================================
// 6. 轉場動畫：紙球堆積（暱稱 → 遊戲）
// ==========================================
function runTissuePileTransition(button) {
  if (tissuePileTransitioning) return;
  tissuePileTransitioning = true;
  button.classList.add('is-pressed');

  const site = document.querySelector('.site');
  const rect = site.getBoundingClientRect();
  const width = site.clientWidth;
  const height = window.innerHeight;

  const layer = document.createElement('div');
  layer.className = 'tissue-fall-overlay';
  layer.setAttribute('aria-hidden', 'true');
  Object.assign(layer.style, {
    position: 'fixed',
    inset: 'auto',
    top: '0px',
    left: `${rect.left}px`,
    width: `${width}px`,
    height: `${height}px`,
    zIndex: '1000',
    overflow: 'hidden',
    pointerEvents: 'none'
  });
  document.body.appendChild(layer);

  const cell = 104;
  const stepX = cell * 0.67;
  const stepY = cell * 0.60;
  const cols = Math.ceil(width / stepX) + 2;
  const rows = Math.ceil(height / stepY) + 2;
  const fallMs = 3900;
  const animations = [];
  const particles = [];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const img = document.createElement('img');
      img.className = 'falling-tissue';
      img.src = 'sujie/紙球_轉場.webp';
      img.alt = '';

      const size = 88 + Math.random() * 88;
      const x = (col - 1) * stepX + (row % 2) * stepX * 0.48 + (Math.random() - 0.5) * 20;
      const endY = height - size * 0.76 - row * stepY + (Math.random() - 0.5) * 17;
      const startY = -size - 25 - Math.random() * height * 0.45;
      const angle = (Math.random() - 0.5) * 105;

      Object.assign(img.style, {
        width: `${size}px`,
        height: `${size}px`,
        left: `${x}px`,
        top: `${startY}px`
      });
      layer.appendChild(img);

      const delay = Math.min(2850, row * 240 + Math.random() * 210);
      const duration = 700 + Math.random() * 350;
      const anim = img.animate([
        { transform: `translate3d(0,0,0) rotate(${angle - 95}deg)` },
        { transform: `translate3d(${(Math.random() - 0.5) * 12}px,${endY - startY}px,0) rotate(${angle}deg)` }
      ], { duration, delay, easing: 'cubic-bezier(.25,.6,.45,1)', fill: 'forwards' });

      animations.push(anim);
      particles.push(img);
    }
  }

  for (let i = 0; i < Math.ceil(cols * rows * 0.5); i++) {
    const img = document.createElement('img');
    img.className = 'falling-tissue';
    img.src = 'sujie/紙球_轉場.webp';
    img.alt = '';

    const size = 88 + Math.random() * 88;
    const x = Math.random() * (width + size) - size * 0.5;
    const endY = Math.random() * height - size * 0.35;
    const startY = -size - 30 - Math.random() * height * 0.5;

    Object.assign(img.style, {
      width: `${size}px`,
      height: `${size}px`,
      left: `${x}px`,
      top: `${startY}px`
    });
    layer.appendChild(img);

    animations.push(img.animate([
      { transform: 'translate3d(0,0,0) rotate(-65deg)' },
      { transform: `translate3d(0,${endY - startY}px,0) rotate(${(Math.random() - 0.5) * 110}deg)` }
    ], {
      duration: 750 + Math.random() * 350,
      delay: 1700 + Math.random() * 1550,
      easing: 'ease-in',
      fill: 'forwards'
    }));
  }

  setTimeout(() => {
    const exitDuration = 950;
    const allPieces = particles.concat(
      Array.from(layer.querySelectorAll('.falling-tissue')).slice(particles.length)
    );

    const exits = allPieces.map(img => {
      const current = getComputedStyle(img).transform;
      const matrix = new DOMMatrixReadOnly(current === 'none' ? 'matrix(1,0,0,1,0,0)' : current);
      const drop = height + parseFloat(img.style.height) + 120;
      const end = `matrix(${matrix.a}, ${matrix.b}, ${matrix.c}, ${matrix.d}, ${matrix.e}, ${matrix.f + drop})`;
      return img.animate([{ transform: current }, { transform: end }], {
        duration: exitDuration,
        easing: 'cubic-bezier(.45,0,.9,.65)',
        fill: 'forwards'
      });
    });

    site.classList.add('game-page-settled');
    document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === 'thread'));
    closeMenu();

    Promise.all(exits.map(a => a.finished.catch(() => {}))).then(() => {
      [...animations, ...exits].forEach(a => a.cancel());
      layer.remove();
      button.classList.remove('is-pressed');
      tissuePileTransitioning = false;
    });
  }, fallMs);
}

// ==========================================
// 7. 轉場動畫：下雨滑動（首頁 → 暱稱）
// ==========================================
function runPageRainSlide(sourceId, targetId, button) {
  if (rainTransitioning) return;
  rainTransitioning = true;
  button.classList.add('is-pressed');

  const site = document.querySelector('.site');
  const home = $(sourceId);
  const next = $(targetId);
  const homeRect = home.getBoundingClientRect();
  const visibleHeight = Math.max(1, window.innerHeight - homeRect.top);

  site.classList.add('join-page-sliding');
  if (sourceId === 'nickname') site.classList.add('game-page-sliding');
  next.classList.add('active');

  const travelHeight = sourceId === 'nickname'
    ? site.querySelector('main').getBoundingClientRect().height
    : visibleHeight;

  const slideMs = 2150;
  const slideOptions = { duration: slideMs, easing: 'cubic-bezier(.55,0,.22,1)', fill: 'forwards' };

  const homeSlide = home.animate([
    { transform: 'translate3d(0,0,0)' },
    { transform: `translate3d(0,-${travelHeight}px,0)` }
  ], slideOptions);

  const homeFade = sourceId === 'home' ? home.animate([
    { opacity: 1, offset: 0 },
    { opacity: 1, offset: 0.18 },
    { opacity: 0, offset: 1 }
  ], { duration: slideMs, easing: 'linear', fill: 'forwards' }) : null;

  const nextSlide = next.animate([
    { transform: `translate3d(0,${travelHeight}px,0)` },
    { transform: 'translate3d(0,0,0)' }
  ], slideOptions);

  const layer = document.createElement('div');
  layer.id = 'join-rain-overlay';
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);

  const drops = ['雨滴1.png', '雨滴2.png', '雨滴3.png', '雨滴4.png'];
  const screenH = Math.max(window.innerHeight, 400);
  const animations = [];

  for (let i = 0; i < 39; i++) {
    const img = document.createElement('img');
    img.className = 'join-rain-particle';
    img.alt = '';
    img.src = 'sujie/' + drops[Math.floor(Math.random() * drops.length)];
    img.style.width = `${13 + Math.random() * 23.4}px`;
    img.style.left = `${-2 + Math.random() * 102}%`;
    img.style.top = `${-90 - Math.random() * 100}px`;
    layer.appendChild(img);

    const speed = i % 3;
    const duration = [450 + Math.random() * 250, 800 + Math.random() * 350, 1350 + Math.random() * 400][speed];
    const delay = Math.random() * 260;
    const drift = (Math.random() - 0.5) * 25;

    animations.push(img.animate([
      { transform: 'translate3d(0,0,0)', opacity: 0, offset: 0 },
      { transform: 'translate3d(0,18px,0)', opacity: 1, offset: 0.06 },
      { transform: `translate3d(${drift}px,${screenH + 230}px,0)`, opacity: 1, offset: 0.94 },
      { transform: `translate3d(${drift}px,${screenH + 270}px,0)`, opacity: 0, offset: 1 }
    ], { duration, delay, easing: 'linear', fill: 'both' }));
  }

  let completed = false;
  const finishRain = () => {
    if (completed) return;
    completed = true;

    Promise.allSettled([homeSlide.finished, nextSlide.finished]).then(() => {
      if (sourceId === 'nickname' && targetId === 'thread') {
        site.classList.add('game-page-settled');
        document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === 'thread'));
        closeMenu();
      } else {
        page(targetId);
      }

      site.classList.remove('join-page-sliding', 'game-page-sliding');
      homeSlide.cancel();
      nextSlide.cancel();
      if (homeFade) homeFade.cancel();
      animations.forEach(a => a.cancel());
      layer.remove();
      button.classList.remove('is-pressed');
      rainTransitioning = false;
    });
  };

  Promise.all(animations.map(a => a.finished)).then(finishRain).catch(finishRain);
}

const joinButton = document.querySelector('.home .join');
if (joinButton) {
  joinButton.addEventListener('click', event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    runPageRainSlide('home', 'nickname', joinButton);
  }, true);
}

// ==========================================
// 8. 兌換紀錄與 QR Code 產生
// ==========================================
function renderExchangeRecord() {
  const row = $('exchangeProductRow');
  const box = $('exchangeQrBox');
  const target = $('exchangeQrImage');
  const empty = $('exchangeNotPlayed');
  if (!row || !box || !target || !empty) return;

  let record = null;
  try {
    const saved = localStorage.getItem('sujieCompletedChallenge');
    if (saved) record = JSON.parse(saved);
  } catch (e) {
    console.warn('讀取遊玩紀錄失敗', e);
  }

  const previewUnplayed = new URLSearchParams(window.location.search).get('previewExchange') === 'unplayed';
  const valid = !previewUnplayed && !!(
    record &&
    typeof record === 'object' &&
    Number.isFinite(record.score) &&
    typeof record.completedAt === 'string' &&
    !Number.isNaN(Date.parse(record.completedAt)) &&
    typeof record.code === 'string' &&
    record.code.startsWith('SJ-')
  );

  const challengeButton = document.querySelector('#exchange .exchange-card button[data-page="nickname"]');
  const showUnplayed = () => {
    row.classList.remove('has-record');
    box.hidden = true;
    empty.hidden = false;
    target.replaceChildren();
    if (challengeButton) challengeButton.textContent = '前往挑戰';
  };

  if (!valid) {
    showUnplayed();
    return;
  }

  try {
    const img = makeChallengeQrImage(record);
    target.replaceChildren(img);
    const resultTarget = document.querySelector('#result .result-copy .qr');
    if (resultTarget) setResultQrSource(img.src);
    row.classList.add('has-record');
    box.hidden = false;
    empty.hidden = true;
    if (challengeButton) challengeButton.textContent = '再次挑戰';
  } catch (e) {
    console.error('QR 產生失敗', e);
    showUnplayed();
  }
}

function makeChallengeQr(record) {
  const payload = JSON.stringify({
    type: 'sujie-challenge',
    code: record.code,
    name: record.name,
    score: record.score,
    completedAt: record.completedAt
  });

  const qr = new window.SujieQRCode(-1, 0);
  qr.addData(payload);
  qr.make();

  const n = qr.getModuleCount();
  const quiet = 4;
  const svgNS = 'http://www.w3.org/2000/svg';

  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${n + quiet * 2} ${n + quiet * 2}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', '挑戰完成紀錄 QR Code');

  const bg = document.createElementNS(svgNS, 'rect');
  bg.setAttribute('width', '100%');
  bg.setAttribute('height', '100%');
  bg.setAttribute('fill', '#fff');
  svg.append(bg);

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!qr.isDark(y, x)) continue;
      const r = document.createElementNS(svgNS, 'rect');
      r.setAttribute('x', x + quiet);
      r.setAttribute('y', y + quiet);
      r.setAttribute('width', 1);
      r.setAttribute('height', 1);
      r.setAttribute('fill', '#000');
      svg.append(r);
    }
  }

  return svg;
}

function makeChallengeQrImage(record) {
  const key = JSON.stringify(record);
  if (key !== cachedQrPayload || !cachedQrSrc) {
    const svg = makeChallengeQr(record);
    const size = Number(svg.getAttribute('viewBox').split(' ')[2]);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size * 8;

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000';
    svg.querySelectorAll('rect[fill="#000"]').forEach(r => {
      ctx.fillRect(Number(r.getAttribute('x')) * 8, Number(r.getAttribute('y')) * 8, 8, 8);
    });

    cachedQrSrc = canvas.toDataURL('image/png');
    cachedQrPayload = key;
  }

  const img = document.createElement('img');
  img.alt = '挑戰完成紀錄 QR Code';
  img.src = cachedQrSrc;
  return img;
}

function setResultQrSource(src) {
  const target = $('qr');
  if (!target) return;

  let img = $('resultQrImage');
  if (!img) {
    img = document.createElement('img');
    img.id = 'resultQrImage';
    img.alt = '兌換 QR Code';
  }
  target.replaceChildren(img);
  img.src = src;
  img.hidden = false;
}

function renderResultQr() {
  const target = $('qr');
  if (!target) return;

  try {
    const record = JSON.parse(localStorage.getItem('sujieCompletedChallenge'));
    if (record && Number.isFinite(record.score) && typeof record.code === 'string' && record.code.startsWith('SJ-')) {
      setResultQrSource(makeChallengeQrImage(record).src);
    } else {
      setResultQrSource('sujie/result-qr.webp');
    }
  } catch (e) {
    setResultQrSource('sujie/result-qr.webp');
    console.warn('QR 產生失敗', e);
  }
}

// ==========================================
// 9. 問卷表單與 GTM/GA 追蹤
// ==========================================
const surveyForm = $('surveyForm');

function syncOther() {
  ['surveyJob', 'surveyPurpose'].forEach(name => {
    surveyForm.elements[name + 'Other'].required = surveyForm.elements[name].value === 'other';
  });
}

surveyForm.addEventListener('change', syncOther);
surveyForm.addEventListener('focusin', e => {
  if (e.target.type !== 'text') return;
  e.target.parentElement.querySelector('input[type="radio"]').checked = true;
  syncOther();
});

surveyForm.addEventListener('submit', e => {
  e.preventDefault();
  const data = new FormData(surveyForm);
  const otherText = name => (data.get(name) === 'other' ? data.get(name + 'Other').trim() : '');

  if (['surveyJob', 'surveyPurpose'].some(n => data.get(n) === 'other' && !otherText(n))) {
    toast('請填寫「其他」的內容');
    return;
  }

  window.dataLayer = window.dataLayer || [];
  const payload = {
    event: 'survey_submit',
    survey_age: data.get('surveyAge'),
    survey_job: data.get('surveyJob'),
    survey_job_other: otherText('surveyJob'),
    survey_purpose: data.get('surveyPurpose'),
    survey_purpose_other: otherText('surveyPurpose')
  };
  window.dataLayer.push(payload);

  console.log('[GA追蹤] 問卷送出內容');
  console.table(payload);

  surveyDone = true;
  page('discount');
});