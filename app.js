
// Main app.js for Raksha Bandhan site - handles UI and game logic
(() => {
  // DOM references
  const landing = document.getElementById('landing');
  const trSec = document.getElementById('taprace');
  const memSec = document.getElementById('memory');
  const gameBtns = document.querySelectorAll('.game-btn');
  const musicToggle = document.getElementById('musicToggle');
  const shareBtn = document.getElementById('shareBtn');
  const nameBrother = document.getElementById('nameBrother');
  const nameSister = document.getElementById('nameSister');

  // Winner modal
  const winnerModal = document.getElementById('winnerModal');
  const winnerText = document.getElementById('winnerText');
  const closeWinner = document.getElementById('closeWinner');

  // --- Simple audio via WebAudio for clicks/win ---
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const audioCtx = new AudioCtx();
  let musicOn = false;
  let musicOsc = null;

  function beep(freq=440, time=0.06) {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    o.connect(g);
    g.connect(audioCtx.destination);
    g.gain.value = 0.0001;
    g.gain.exponentialRampToValueAtTime(0.2, audioCtx.currentTime + 0.01);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + time);
    o.stop(audioCtx.currentTime + time + 0.02);
  }

  function startMusic() {
    if (musicOn) return;
    musicOn = true;
    musicToggle.setAttribute('aria-pressed','true');
    // simple pleasant drone
    musicOsc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    musicOsc.type = 'triangle';
    musicOsc.frequency.value = 220;
    musicOsc.connect(g);
    g.connect(audioCtx.destination);
    g.gain.value = 0.01;
    musicOsc.start();
  }
  function stopMusic(){
    if (!musicOn) return;
    musicOn = false;
    musicToggle.setAttribute('aria-pressed','false');
    if (musicOsc) { musicOsc.stop(); musicOsc.disconnect(); musicOsc = null; }
  }

  musicToggle.addEventListener('click', (e) => {
    // resume context if needed
    if (audioCtx.state === 'suspended') audioCtx.resume();
    if (!musicOn) startMusic(); else stopMusic();
  });

  shareBtn.addEventListener('click', async () => {
    const text = `Playing Raksha Bandhan games with ${nameBrother.value} & ${nameSister.value}!`;
    if (navigator.share) {
      try { await navigator.share({title:'Raksha Bandhan Fun', text}); }
      catch(e){ alert('Share canceled'); }
    } else {
      await navigator.clipboard.writeText(text);
      alert('Share text copied to clipboard');
    }
  });

  // --- Navigation between screens ---
  function show(section){
    [landing, trSec, memSec].forEach(s=>s.classList.add('hidden'));
    section.classList.remove('hidden');
    // update names where necessary
    document.getElementById('leftName').textContent = nameBrother.value || 'Brother';
    document.getElementById('rightName').textContent = nameSister.value || 'Sister';
    document.getElementById('turnName').textContent = nameBrother.value || 'Brother';
  }

  gameBtns.forEach(b => {
    b.addEventListener('click', () => {
      const g = b.dataset.game;
      if (g === 'taprace') { show(trSec); initTapRace(); }
      if (g === 'memory') { show(memSec); initMemory(); }
    });
  });

  // Back buttons
  document.getElementById('trBack').addEventListener('click', ()=> show(landing));
  document.getElementById('memBack').addEventListener('click', ()=> show(landing));

  // Winner modal
  function showWinner(text){ winnerText.textContent = text; winnerModal.classList.remove('hidden'); }
  closeWinner.addEventListener('click', ()=> winnerModal.classList.add('hidden'));

  // --- Tap Race game ---
  let leftScoreEl = document.getElementById('leftScore');
  let rightScoreEl = document.getElementById('rightScore');
  let leftTap = document.getElementById('leftTap');
  let rightTap = document.getElementById('rightTap');
  let trRestart = document.getElementById('trRestart');

  let leftScore = 0, rightScore = 0, target = 50;
  let lockTap = false;

  function resetTapRace(){
    leftScore = 0; rightScore = 0; lockTap = false;
    leftScoreEl.textContent = '0'; rightScoreEl.textContent = '0';
  }

  function initTapRace(){
    resetTapRace();
    // ensure audio context active
    if (audioCtx.state === 'suspended') audioCtx.resume();
  }

  function handleTap(side){
    if (lockTap) return;
    if (side === 'L') leftScore++; else rightScore++;
    leftScoreEl.textContent = leftScore;
    rightScoreEl.textContent = rightScore;
    beep(400 + (side === 'L' ? -20 : 20), 0.04);
    // first tap optionally starts music briefly
    if (leftScore >= target || rightScore >= target){ lockTap = true; const winner = leftScore>rightScore ? (nameBrother.value||'Brother') : (nameSister.value||'Sister'); showWinner(winner + ' wins the Tap Race! 🎉'); }
  }

  leftTap.addEventListener('touchstart', (e)=>{ e.preventDefault(); handleTap('L'); });
  rightTap.addEventListener('touchstart', (e)=>{ e.preventDefault(); handleTap('R'); });
  // also support clicks for desktop debugging
  leftTap.addEventListener('mousedown', ()=> handleTap('L'));
  rightTap.addEventListener('mousedown', ()=> handleTap('R'));

  trRestart.addEventListener('click', ()=> initTapRace());

  // --- Memory Match ---
  const boardEl = document.getElementById('board');
  const turnNameEl = document.getElementById('turnName');
  const memRestart = document.getElementById('memRestart');

  let cards = [], firstCard = null, secondCard = null;
  let turn = 0; // 0 = brother, 1 = sister
  let scores = [0,0];

  function symbolsForBoard(){
    // small set of festival-themed symbols (emoji) - pairs
    const syms = ['🎀','🪢','🍬','🎁','🪔','🌼','🍥','🎉'];
    // pick first N pairs based on grid size (4x4 => 8 pairs)
    return syms.slice(0,8);
  }

  function shuffle(a){ for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; }

  function buildBoard(){
    const syms = symbolsForBoard();
    const pairset = syms.concat(syms);
    shuffle(pairset);
    cards = pairset.map((s,idx)=>({id:idx,symbol:s,matched:false,flipped:false}));
    renderBoard();
    scores = [0,0]; turn = 0; updateTurn();
  }

  function renderBoard(){
    boardEl.innerHTML = '';
    cards.forEach(c=>{
      const el = document.createElement('div');
      el.className = 'card-item' + (c.flipped||c.matched ? ' flipped' : '');
      el.textContent = (c.flipped || c.matched) ? c.symbol : '';
      el.dataset.id = c.id;
      el.addEventListener('click', onCardClick);
      boardEl.appendChild(el);
    });
  }

  function updateTurn(){ turnNameEl.textContent = (turn===0? (nameBrother.value||'Brother') : (nameSister.value||'Sister')); }

  function onCardClick(e){
    const id = Number(e.currentTarget.dataset.id);
    const card = cards.find(c=>c.id===id);
    if (!card || card.flipped || card.matched) return;
    card.flipped = true; renderBoard(); beep(600,0.05);
    if (!firstCard) { firstCard = card; return; }
    if (!secondCard) { secondCard = card;
      // check match after small delay
      setTimeout(()=>{
        if (firstCard.symbol === secondCard.symbol){
          firstCard.matched = true; secondCard.matched = true;
          scores[turn]++;
          beep(900,0.12);
        } else {
          firstCard.flipped = false; secondCard.flipped = false;
          // switch turn
          turn = 1 - turn;
        }
        firstCard = null; secondCard = null; renderBoard(); updateTurn();
        // check for end
        const allMatched = cards.every(c=>c.matched);
        if (allMatched){
          const winner = scores[0]===scores[1] ? 'It\'s a tie!' : (scores[0]>scores[1] ? (nameBrother.value||'Brother') + ' wins!' : (nameSister.value||'Sister') + ' wins!');
          showWinner('Game over — ' + winner);
        }
      }, 600);
    }
  }

  function initMemory(){ buildBoard(); }

  memRestart.addEventListener('click', ()=> buildBoard());

  // initialize landing view
  show(landing);

  // small accessibility: allow keyboard to trigger tap for desktop testing
  document.addEventListener('keydown',(e)=>{
    if (trSec.classList.contains('hidden')) return;
    if (e.key === 'z') handleTap('L');
    if (e.key === 'm') handleTap('R');
  });

  // touch hint to prevent overscroll on iOS in game areas
  document.body.addEventListener('touchmove',(e)=>{}, {passive:false});
})();
