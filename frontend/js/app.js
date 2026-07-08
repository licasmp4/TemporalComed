/* HumorTempo — frontend
   IBGE (estados/cidades) → Open-Meteo (geo + previsão) → backend /api/humor (Groq) */
'use strict';

const $ = s => document.querySelector(s);
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/* ── mapa WMO: código → [descrição, emoji, categoria] ── */
const WMO = {
  0: ['Céu limpo', '☀️', 'sun'], 1: ['Predomínio de sol', '🌤️', 'sun'],
  2: ['Parcialmente nublado', '⛅', 'cloud'], 3: ['Nublado', '☁️', 'cloud'],
  45: ['Neblina', '🌫️', 'fog'], 48: ['Neblina congelante', '🌫️', 'fog'],
  51: ['Garoa fraca', '🌦️', 'rain'], 53: ['Garoa', '🌦️', 'rain'], 55: ['Garoa forte', '🌧️', 'rain'],
  56: ['Garoa congelante', '🌧️', 'rain'], 57: ['Garoa congelante forte', '🌧️', 'rain'],
  61: ['Chuva fraca', '🌧️', 'rain'], 63: ['Chuva', '🌧️', 'rain'], 65: ['Chuva forte', '⛈️', 'rain'],
  66: ['Chuva congelante', '🌧️', 'rain'], 67: ['Chuva congelante forte', '🌧️', 'rain'],
  71: ['Neve fraca', '🌨️', 'snow'], 73: ['Neve', '🌨️', 'snow'], 75: ['Neve forte', '❄️', 'snow'],
  77: ['Grãos de neve', '❄️', 'snow'],
  80: ['Pancadas fracas', '🌦️', 'rain'], 81: ['Pancadas de chuva', '🌧️', 'rain'], 82: ['Pancadas fortes', '⛈️', 'rain'],
  85: ['Pancadas de neve', '🌨️', 'snow'], 86: ['Nevasca', '❄️', 'snow'],
  95: ['Tempestade', '⛈️', 'storm'], 96: ['Tempestade com granizo', '⛈️', 'storm'], 99: ['Tempestade forte', '🌩️', 'storm'],
};
const wmo = code => WMO[code] || ['Clima misterioso', '🔮', 'cloud'];

const LOADING_MSGS = [
  'Subornando o São Pedro… 💸', 'Cutucando as nuvens com uma vara… ☁️',
  'Ligando pro satélite (deu ocupado)… 🛰️', 'Consultando a dor no joelho da vovó… 👵',
  'Traduzindo o canto dos passarinhos… 🐦', 'Jogando os búzios meteorológicos… 🐚',
  'Perguntando pro cachorro se ele sentiu cheiro de chuva… 🐕',
];

const TICKER_DEFAULT = [
  '🚨 URGENTE: tempo continua fazendo exatamente o que quer',
  '📡 Meteorologistas confirmam: amanhã é incerto',
  '📊 Enquete: 87% preferem reclamar do clima a olhar a previsão',
  '🧦 Alerta nacional: par de meias sumiu no varal e o vento nega envolvimento',
  '☁️ Nuvem é flagrada tampando o sol de propósito',
];

const PIADAS_MASCOTE = [
  'Ei, sem cócegas. Sou profissional. 😤', 'Eu previa que você ia clicar. 🔮',
  'Formado em meteorologia pela Universidade do Chute. 🎓',
  'Meu contrato não cobre furacão nem segunda-feira. 📄',
  '50% de chance de chuva = eu não sei. 🤷',
];

const state = { estadoNome: '', ultimoClima: null };

/* ═══ helpers de UI ═══ */
let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 4200);
}

let loadingTimer;
function showLoading(on) {
  $('#loading').classList.toggle('hidden', !on);
  clearInterval(loadingTimer);
  if (on) {
    let i = Math.floor(Math.random() * LOADING_MSGS.length);
    $('#loadingMsg').textContent = LOADING_MSGS[i];
    loadingTimer = setInterval(() => {
      i = (i + 1) % LOADING_MSGS.length;
      $('#loadingMsg').textContent = LOADING_MSGS[i];
    }, 1800);
  }
}

function setTicker(items) {
  const linha = items.map(t => `&nbsp;&nbsp;${t}&nbsp;&nbsp;✦`).join('');
  $('#ticker').innerHTML = linha + linha; // duplicado p/ loop infinito
}

/* ═══ IBGE ═══ */
async function loadUFs() {
  try {
    const r = await fetch('https://servicodados.ibge.gov.br/api/v1/localidades/estados?orderBy=nome');
    const ufs = await r.json();
    $('#selUF').innerHTML = '<option value="">Selecione…</option>' +
      ufs.map(u => `<option value="${u.sigla}" data-nome="${u.nome}">${u.sigla} — ${u.nome}</option>`).join('');
  } catch {
    toast('IBGE fora do ar. Até os estados sumiram do mapa. 🫠');
  }
}

async function loadCidades(uf) {
  const sel = $('#selCidade');
  sel.disabled = true;
  sel.innerHTML = '<option>Carregando cidades…</option>';
  try {
    const r = await fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios?orderBy=nome`);
    const cidades = await r.json();
    sel.innerHTML = '<option value="">Selecione…</option>' +
      cidades.map(c => `<option value="${c.nome}">${c.nome}</option>`).join('');
    sel.disabled = false;
  } catch {
    sel.innerHTML = '<option value="">Deu ruim 😵</option>';
    toast('IBGE escondeu as cidades. Tenta de novo. 🙃');
  }
}

/* ═══ Open-Meteo ═══ */
async function geocode(cidade, estadoNome) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cidade)}&count=10&language=pt&format=json&country=BR`;
  const r = await fetch(url);
  const data = await r.json();
  const results = data.results || [];
  const match = results.find(x => x.admin1 && norm(x.admin1) === norm(estadoNome)) || results[0];
  if (!match) {
    const e = new Error('geocode');
    e.userMsg = `Nem o satélite achou ${cidade}. Cidade tímida essa. 🛰️`;
    throw e;
  }
  return match;
}

async function forecast(geo) {
  const url = 'https://api.open-meteo.com/v1/forecast' +
    `?latitude=${geo.latitude}&longitude=${geo.longitude}` +
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
    '&timezone=auto&forecast_days=7';
  const r = await fetch(url);
  if (!r.ok) {
    const e = new Error('forecast');
    e.userMsg = 'O satélite piscou e perdeu a previsão. Tenta de novo. 📡';
    throw e;
  }
  return r.json();
}

/* ═══ render ═══ */
function renderAtual(nome, prev) {
  const c = prev.current;
  const [desc, emoji, cat] = wmo(c.weather_code);
  const chuvaHoje = prev.daily.precipitation_probability_max[0] ?? 0;

  $('#nowCity').textContent = nome;
  $('#nowTemp').textContent = `${Math.round(c.temperature_2m)}°`;
  $('#nowEmoji').textContent = emoji;
  $('#nowLabel').textContent = desc;
  $('#stSensacao').textContent = `${Math.round(c.apparent_temperature)}°`;
  $('#stUmidade').textContent = `${c.relative_humidity_2m}%`;
  $('#stVento').textContent = Math.round(c.wind_speed_10m);
  $('#stChuva').textContent = `${chuvaHoje}%`;

  setMood(cat, c.temperature_2m);
  setScene(cat, c.temperature_2m);

  state.ultimoClima = {
    desc, cat,
    temp: Math.round(c.temperature_2m),
    sensacao: Math.round(c.apparent_temperature),
    umidade: c.relative_humidity_2m,
    vento: Math.round(c.wind_speed_10m),
    min: Math.round(prev.daily.temperature_2m_min[0]),
    max: Math.round(prev.daily.temperature_2m_max[0]),
    chuva: chuvaHoje,
  };
}

function renderSemana(prev) {
  const d = prev.daily;
  const dias = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  $('#weekGrid').innerHTML = d.time.map((iso, i) => {
    const [desc, emoji] = wmo(d.weather_code[i]);
    const nome = i === 0 ? 'hoje' : dias[new Date(iso + 'T12:00:00').getDay()];
    return `<div class="card day-card${i === 0 ? ' today' : ''}" title="${desc}">
      <span class="day-name">${nome}</span>
      <span class="day-emoji">${emoji}</span>
      <span class="day-temps">${Math.round(d.temperature_2m_max[i])}° <span class="tmin">${Math.round(d.temperature_2m_min[i])}°</span></span>
      <span class="day-rain">☔ ${d.precipitation_probability_max[i] ?? 0}%</span>
    </div>`;
  }).join('');
}

const CORES_NEWS = ['var(--yellow)', 'var(--pink)', 'var(--blue)', 'var(--green)'];
function renderHumor(b) {
  $('#manchete').textContent = b.manchete;
  $('#previsaoComica').textContent = b.previsao;
  $('#dica').textContent = b.dica ? `💡 Dica do dia: ${b.dica}` : '';
  $('#fonteTag').textContent = b.fonte === 'groq'
    ? '🤖 Humor gerado por IA via Groq — reclamações, falar com o robô.'
    : '🥫 Humor de estoque (sem IA hoje). Validade: duvidosa.';

  $('#newsGrid').innerHTML = b.noticias.map((n, i) => `
    <article class="card news-card reveal" style="background:${CORES_NEWS[i % 4]}">
      <span class="news-tag">EXCLUSIVO 🔥</span>
      <h4>${n.titulo}</h4>
      <p>${n.texto}</p>
    </article>`).join('');
  observeReveals();

  setTicker([b.manchete, ...b.noticias.map(n => `🗞️ ${n.titulo}`)]);
  if (b.aviso) toast(b.aviso);
}

/* ═══ mascote + cena ═══ */
function setMood(cat, temp) {
  const extra = temp >= 32 ? ' hot' : temp <= 12 ? ' cold' : '';
  $('#mascot').className = `mascot ${cat}${extra}`;
  // calor/frio extremo mandam mais que a categoria na cor do site
  document.body.className = `w-${cat}${temp >= 32 ? ' w-hot' : temp <= 12 ? ' w-cold' : ''}`;
}

const CLOUD_SVG = `<svg width="120" height="52" viewBox="0 0 120 52">
  <path d="M28 44 a16 16 0 0 1 2 -32 a20 20 0 0 1 38 -6 a16 16 0 0 1 24 14 a13 13 0 0 1 -4 24 Z"/>
</svg>`;

function setScene(cat, temp) {
  const fx = $('#fx-layer');
  const scene = $('#scene');
  fx.innerHTML = '';
  scene.innerHTML = '';

  const add = (parent, cls, style = '', html = '') => {
    const el = document.createElement('div');
    el.className = cls;
    el.style.cssText = style;
    el.innerHTML = html;
    parent.appendChild(el);
    return el;
  };

  // página inteira: chuva / neve / raios
  if (cat === 'rain' || cat === 'storm') {
    const n = cat === 'storm' ? 90 : 60;
    for (let i = 0; i < n; i++) {
      add(fx, 'raindrop',
        `left:${Math.random() * 100}vw;animation-duration:${.6 + Math.random() * .5}s;` +
        `animation-delay:${Math.random() * 2}s;height:${14 + Math.random() * 10}px`);
    }
  }
  if (cat === 'storm') add(fx, 'flash');
  if (cat === 'snow') {
    for (let i = 0; i < 45; i++) {
      add(fx, 'snowflake',
        `left:${Math.random() * 100}vw;animation-duration:${3 + Math.random() * 4}s;` +
        `animation-delay:${Math.random() * 5}s;font-size:${.6 + Math.random() * .8}rem`, '❄️');
    }
  }

  // cena do card do mascote
  if (cat === 'sun' || temp >= 32) {
    let rays = '';
    for (let a = 0; a < 360; a += 45) {
      const r1 = 32, r2 = 42, rad = a * Math.PI / 180;
      rays += `<line x1="${45 + r1 * Math.cos(rad)}" y1="${45 + r1 * Math.sin(rad)}" x2="${45 + r2 * Math.cos(rad)}" y2="${45 + r2 * Math.sin(rad)}"/>`;
    }
    add(scene, 'fx-sun', '', `<svg viewBox="0 0 90 90"><circle cx="45" cy="45" r="24"/>${rays}</svg>`);
  }
  if (['cloud', 'rain', 'storm', 'snow'].includes(cat)) {
    const dark = cat === 'storm' ? ' dark' : '';
    add(scene, 'fx-cloud' + dark, 'top:14px;animation-duration:16s', CLOUD_SVG);
    add(scene, 'fx-cloud' + dark, 'top:64px;animation-duration:23s;animation-delay:-9s;transform:scale(.7)', CLOUD_SVG);
  }
  if (cat === 'fog') {
    add(scene, 'fx-fog', 'top:25%');
    add(scene, 'fx-fog', 'top:50%;animation-delay:-3s');
    add(scene, 'fx-fog', 'top:72%;animation-delay:-5s');
  }
  if (temp >= 32) {
    ['🔥', '🥵', '♨️'].forEach((e, i) =>
      add(scene, 'fx-heat', `left:${18 + i * 30}%;animation-delay:${i * .9}s`, e));
  }
}

/* ═══ fluxo principal ═══ */
async function consultar() {
  const uf = $('#selUF').value;
  const cidade = $('#selCidade').value;
  if (!uf || !cidade) return toast('Escolhe estado E cidade, gênio. 😌');

  showLoading(true);
  try {
    const geo = await geocode(cidade, state.estadoNome);
    await consultarGeo(geo, `${cidade} — ${uf}`, { cidade, uf });
  } catch (err) {
    showLoading(false);
    toast(err.userMsg || 'Deu ruim na atmosfera. Tenta de novo. ⚡');
  }
}

async function consultarGeo(geo, nome, meta) {
  showLoading(true);
  try {
    const prev = await forecast(geo);

    renderAtual(nome, prev);
    renderSemana(prev);
    $('#resultado').classList.remove('hidden');
    observeReveals();
    setTimeout(() => $('#resultado').scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);

    showLoading(false);
    await pedirHumor(meta.cidade, meta.uf);
  } catch (err) {
    showLoading(false);
    toast(err.userMsg || 'Deu ruim na atmosfera. Tenta de novo. ⚡');
  }
}

/* ═══ busca global (mundo todo) ═══ */
const flagEmoji = cc => cc
  ? String.fromCodePoint(...[...cc.toUpperCase()].map(c => 127397 + c.charCodeAt(0)))
  : '🌍';

function debounce(fn, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

let sugestoes = [];
let buscaSeq = 0;
async function atualizarSugestoes() {
  const q = $('#inputBusca').value.trim();
  const box = $('#suggestions');
  if (q.length < 2) { box.classList.add('hidden'); return; }
  const seq = ++buscaSeq;
  try {
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=pt&format=json`);
    const data = await r.json();
    if (seq !== buscaSeq) return; // resposta atrasada, ignora
    sugestoes = data.results || [];
  } catch { sugestoes = []; }
  if (!sugestoes.length) {
    box.innerHTML = '<div class="suggestion">🤷 Nada encontrado. Esse lugar existe mesmo?</div>';
    box.classList.remove('hidden');
    return;
  }
  box.innerHTML = sugestoes.map((s, i) =>
    `<div class="suggestion" data-i="${i}">${flagEmoji(s.country_code)} <strong>${s.name}</strong>
     <small>${[s.admin1, s.country].filter(Boolean).join(', ')}</small></div>`).join('');
  box.classList.remove('hidden');
}

function escolherSugestao(i) {
  const s = sugestoes[i];
  if (!s) return;
  $('#suggestions').classList.add('hidden');
  $('#inputBusca').value = s.name;
  consultarGeo(s, `${flagEmoji(s.country_code)} ${s.name} — ${s.country || 'planeta Terra'}`,
    { cidade: s.name, uf: s.country || 'mundo' });
}

async function pedirHumor(cidade, uf) {
  $('#manchete').textContent = 'O comediante está no camarim ajeitando a gravata… 🎙️';
  $('#previsaoComica').textContent = '';
  $('#dica').textContent = '';
  try {
    const body = { cidade, uf, cat: state.ultimoClima.cat, clima: state.ultimoClima };
    const key = localStorage.getItem('ht_groq_key');
    if (key) body.api_key = key;
    const r = await fetch('/api/humor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    renderHumor(await r.json());
  } catch {
    $('#manchete').textContent = 'O comediante fugiu pelo bastidor. 🏃';
    toast('Falha ao buscar o humor. O servidor está sem graça hoje. 😐');
  }
}

/* ═══ scroll reveal + parallax ═══ */
let observer;
function observeReveals() {
  observer = observer || new IntersectionObserver(entries => {
    entries.forEach(e => e.isIntersecting && e.target.classList.add('visible'));
  }, { threshold: .12 });
  document.querySelectorAll('.reveal:not(.visible)').forEach((el, i) => {
    el.style.transitionDelay = `${(i % 4) * 90}ms`;
    observer.observe(el);
  });
}

function initParallax() {
  const decos = document.querySelectorAll('.hero-deco .deco');
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      decos.forEach((d, i) => { d.style.marginTop = `${y * (0.08 + i * 0.05)}px`; });
      ticking = false;
    });
  }, { passive: true });
}

/* ═══ modais ═══ */
function initModals() {
  // popup de boas-vindas
  if (localStorage.getItem('ht_intro_ok')) $('#introModal').classList.add('hidden');
  $('#btnIntroOk').onclick = () => {
    localStorage.setItem('ht_intro_ok', '1');
    $('#introModal').classList.add('hidden');
  };

  // modal da chave
  const keyModal = $('#keyModal');
  $('#btnKey').onclick = async () => {
    keyModal.classList.remove('hidden');
    $('#inputKey').value = localStorage.getItem('ht_groq_key') || '';
    try {
      const { env_key } = await (await fetch('/api/status')).json();
      $('#keyStatus').textContent = env_key
        ? '✅ Chave detectada no .env do servidor — este campo é opcional.'
        : '⚠️ Sem chave no servidor. Cole a sua ou viva de piada requentada.';
    } catch {
      $('#keyStatus').textContent = '❓ Servidor não respondeu sobre a chave.';
    }
  };
  $('#btnKeyClose').onclick = () => keyModal.classList.add('hidden');
  keyModal.onclick = e => { if (e.target === keyModal) keyModal.classList.add('hidden'); };
  $('#btnKeySave').onclick = () => {
    const v = $('#inputKey').value.trim();
    if (v) { localStorage.setItem('ht_groq_key', v); toast('Chave salva no navegador. Humor premium liberado. 🎩'); }
    else toast('Campo vazio. Isso não é uma chave, é uma esperança. 🫥');
    keyModal.classList.add('hidden');
  };
  $('#btnKeyClear').onclick = () => {
    localStorage.removeItem('ht_groq_key');
    $('#inputKey').value = '';
    toast('Chave removida. De volta às piadas de estoque. 🥫');
  };
}

/* ═══ init ═══ */
document.addEventListener('DOMContentLoaded', () => {
  loadUFs();
  setTicker(TICKER_DEFAULT);
  initModals();
  initParallax();
  observeReveals();

  $('#selUF').addEventListener('change', e => {
    const opt = e.target.selectedOptions[0];
    state.estadoNome = opt?.dataset.nome || '';
    if (e.target.value) loadCidades(e.target.value);
  });
  $('#btnGo').addEventListener('click', consultar);
  $('#selCidade').addEventListener('keydown', e => { if (e.key === 'Enter') consultar(); });

  // busca global com autocomplete
  const inputBusca = $('#inputBusca');
  inputBusca.addEventListener('input', debounce(atualizarSugestoes, 350));
  inputBusca.addEventListener('keydown', e => {
    if (e.key === 'Enter') sugestoes.length ? escolherSugestao(0) : atualizarSugestoes();
    if (e.key === 'Escape') $('#suggestions').classList.add('hidden');
  });
  $('#suggestions').addEventListener('click', e => {
    const el = e.target.closest('.suggestion');
    if (el?.dataset.i !== undefined) escolherSugestao(+el.dataset.i);
  });
  document.addEventListener('click', e => {
    if (!e.target.closest('.search-field')) $('#suggestions').classList.add('hidden');
  });

  // easter egg: clicar no mascote
  $('#mascot').addEventListener('click', () => {
    const m = $('#mascot');
    m.classList.remove('spin');
    void m.offsetWidth; // reinicia a animação
    m.classList.add('spin');
    toast(PIADAS_MASCOTE[Math.floor(Math.random() * PIADAS_MASCOTE.length)]);
  });
});
