'use strict';

const STORAGE_KEY = 'sabatina-oab-data-v1';
const SOUND_KEY = 'sabatina-oab-sound';

const state = {
  screen: 'home',
  data: loadData(),
  session: null,
  sound: localStorage.getItem(SOUND_KEY) !== 'false',
  modal: null,
  installPrompt: null
};

function cryptoId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = new Uint8Array(16); crypto.getRandomValues(bytes);
  return [...bytes].map(b => b.toString(16).padStart(2,'0')).join('');
}

function loadData() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (parsed && Array.isArray(parsed.themes)) return parsed;
  } catch (_) {}
  return { version: 1, themes: [] };
}
function saveData() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data)); }
function esc(value='') { return String(value).replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])); }
function randomItem(items) {
  if (!items.length) return null;
  const range = 0x100000000;
  const limit = range - (range % items.length);
  const value = new Uint32Array(1);
  do crypto.getRandomValues(value); while (value[0] >= limit);
  return items[value[0] % items.length];
}
function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message; el.classList.add('show');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('show'), 2800);
}
function playTone(frequency, duration=120, delay=0) {
  if (!state.sound) return;
  setTimeout(() => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx(); const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.frequency.value = frequency; osc.type = 'sine';
      gain.gain.setValueAtTime(.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(.16, ctx.currentTime + .015);
      gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + duration/1000);
      osc.connect(gain); gain.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + duration/1000 + .02);
      osc.onended = () => ctx.close();
    } catch (_) {}
  }, delay);
}
function setScreen(screen) { state.screen = screen; state.modal = null; render(); window.scrollTo({top:0,behavior:'smooth'}); }
function counts() {
  return {
    themes: state.data.themes.length,
    validThemes: state.data.themes.filter(t => t.questions.length).length,
    questions: state.data.themes.reduce((n,t) => n+t.questions.length,0)
  };
}

function topbar(title, session=false) {
  return `<header class="topbar">
    <div class="brand-mini"><img class="brand-logo" src="logo-oab-eleitoral.jpg" alt="OAB – Comissão do Direito Eleitoral"><span>${esc(title)}</span></div>
    <div class="top-actions">
      ${session ? `<button class="icon-btn" data-action="toggle-sound" title="Ativar/desativar som" aria-label="Ativar ou desativar som">${state.sound?'🔊':'🔇'}</button>`:''}
      ${state.screen !== 'home' ? `<button class="icon-btn" data-action="go-home" title="Voltar ao início">Início</button>`:''}
    </div>
  </header>`;
}

function homeView() {
  const c = counts();
  return `<div class="app-shell">${topbar('Sabatina OAB/PR')}
    <main class="main">
      <section class="hero">
        <div class="hero-logo"><img class="hero-official-logo" src="logo-oab-eleitoral.jpg" alt="OAB – Comissão do Direito Eleitoral"><div><p class="eyebrow">Ordem dos Advogados do Brasil · Paraná</p><h1>Sabatina<br>OAB/PR</h1></div></div>
        <p>Sistema local para sorteio imparcial de temas e perguntas da Sabatina Eleições 2026. Os dados ficam armazenados neste dispositivo.</p>
      </section>
      <section class="grid-actions">
        <button class="card action-card" data-action="start-session"><span class="action-icon">⚖️</span><strong>Iniciar sabatina</strong><span>Sortear temas e perguntas sem repetição de tema na sessão.</span></button>
        <button class="card action-card" data-action="manage"><span class="action-icon">🗂️</span><strong>Gerenciar temas e perguntas</strong><span>Cadastrar, editar, excluir ou importar listas de perguntas.</span></button>
      </section>
      <section class="stats" aria-label="Resumo do banco">
        <div class="card stat"><b>${c.themes}</b><span>temas cadastrados</span></div>
        <div class="card stat"><b>${c.questions}</b><span>perguntas cadastradas</span></div>
        <div class="card stat"><b>${c.validThemes}</b><span>temas aptos ao sorteio</span></div>
      </section>
      <div class="install-note"><strong>Instalação no celular:</strong> abra o menu do navegador e escolha “Adicionar à tela inicial” ou “Instalar aplicativo”.</div>
    </main></div>`;
}

function manageView() {
  const cards = state.data.themes.length ? state.data.themes.map(theme => `
    <article class="card theme-card">
      <div class="theme-header">
        <div class="theme-name"><strong>${esc(theme.name)}</strong><span>${theme.questions.length} pergunta${theme.questions.length===1?'':'s'}</span></div>
        <div class="row-actions">
          <button class="mini-btn" data-action="add-question" data-theme="${theme.id}">+ Pergunta</button>
          <button class="mini-btn" data-action="import-list" data-theme="${theme.id}">Colar lista</button>
          <button class="mini-btn" data-action="edit-theme" data-theme="${theme.id}">Editar</button>
          <button class="mini-btn danger" data-action="delete-theme" data-theme="${theme.id}">Excluir</button>
        </div>
      </div>
      <div class="questions">${theme.questions.length ? [...theme.questions].sort((a,b)=>a.number-b.number).map(q => `
        <div class="question-row"><div class="q-number">${q.number}</div><div class="q-text">${esc(q.text)}</div><div class="row-actions"><button class="mini-btn" data-action="edit-question" data-theme="${theme.id}" data-question="${q.id}">Editar</button><button class="mini-btn danger" data-action="delete-question" data-theme="${theme.id}" data-question="${q.id}">Excluir</button></div></div>`).join('') : '<div class="empty">Nenhuma pergunta cadastrada neste tema.</div>'}</div>
    </article>`).join('') : '<div class="card empty">Nenhum tema cadastrado. Crie o primeiro tema para começar.</div>';
  return `<div class="app-shell">${topbar('Gerenciar conteúdo')}<main class="main">
    <div class="section-head"><div><h2>Temas e perguntas</h2><p>O cadastro é salvo automaticamente neste navegador.</p></div><button class="btn btn-primary" data-action="add-theme">+ Novo tema</button></div>
    <div class="toolbar">
      <button class="btn btn-outline" data-action="export-data">Exportar banco</button>
      <button class="btn btn-outline" data-action="restore-data">Restaurar banco</button>
      <button class="btn btn-ghost" data-action="clear-data">Apagar tudo</button>
    </div>
    <section class="theme-list">${cards}</section>
  </main>${modalView()}</div>`;
}

function sessionView() {
  const s = state.session;
  if (!s) { setTimeout(()=>setScreen('home'),0); return ''; }
  let content = '';
  if (s.step === 'draw-theme') content = `<div class="session-label">Próxima etapa</div><h2 class="session-title">Pronto para o sorteio</h2><p class="session-description">Toque no botão para sortear um tema com probabilidade igual entre todos os temas restantes.</p><div class="session-buttons"><button class="btn btn-primary" data-action="draw-theme">🎲 ${s.used ? 'Sortear próximo tema' : 'Sortear tema'}</button></div>`;
  if (s.step === 'theme-drawn') content = `<div class="session-label">Tema sorteado</div><h2 class="session-title">${esc(s.currentTheme.name)}</h2><p class="session-description">O tema foi reservado nesta sessão. Agora sorteie uma das perguntas cadastradas.</p><div class="session-buttons"><button class="btn btn-gold" data-action="draw-question">Sortear pergunta</button><button class="btn btn-outline" data-action="cancel-theme">Sortear outro tema</button></div>`;
  if (s.step === 'question-drawn') content = `<div class="session-label">Pergunta nº ${s.currentQuestion.number} · ${esc(s.currentTheme.name)}</div><h2 class="session-title question-display">${esc(s.currentQuestion.text)}</h2><p class="session-description">Confirme a utilização para retirar definitivamente este tema da sessão.</p><div class="session-buttons"><button class="btn btn-primary" data-action="confirm-question">Confirmar utilização</button><button class="btn btn-outline" data-action="open-redraw">Novo sorteio</button></div>`;
  if (s.step === 'completed') content = `<div class="session-label">Sessão concluída</div><h2 class="session-title">Todos os temas foram utilizados</h2><p class="session-description">A sabatina foi concluída. Ao iniciar uma nova sessão, todos os temas aptos voltarão a ficar disponíveis.</p><div class="session-buttons"><button class="btn btn-primary" data-action="restart-session">Reiniciar sabatina</button><button class="btn btn-outline" data-action="go-home">Voltar ao início</button></div>`;
  return `<div class="app-shell">${topbar('Sessão de sabatina',true)}<main class="main session-wrap">
    <div class="session-progress"><div class="card stat"><b>${s.total}</b><span>total</span></div><div class="card stat"><b>${s.used}</b><span>utilizados</span></div><div class="card stat"><b>${s.remaining.length}</b><span>restantes</span></div></div>
    <section class="card session-panel">${content}</section>
    <div class="toolbar" style="justify-content:center"><button class="btn btn-ghost" data-action="end-session">Encerrar sabatina</button></div>
  </main>${modalView()}</div>`;
}

function modalView() {
  const m = state.modal; if (!m) return '';
  if (m.type === 'theme') return `<div class="modal-backdrop"><div class="modal"><h3>${m.id?'Editar tema':'Novo tema'}</h3><form data-form="theme" class="form-grid"><div class="field"><label for="theme-name">Nome do tema</label><input id="theme-name" name="name" maxlength="120" required value="${esc(m.name||'')}" autofocus></div><div class="modal-actions"><button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button><button class="btn btn-primary">Salvar</button></div></form></div></div>`;
  if (m.type === 'question') return `<div class="modal-backdrop"><div class="modal"><h3>${m.questionId?'Editar pergunta':'Nova pergunta'}</h3><form data-form="question" class="form-grid"><div class="field"><label for="q-number-input">Número</label><input id="q-number-input" name="number" type="number" min="1" required value="${m.number||1}"></div><div class="field"><label for="q-text-input">Pergunta</label><textarea id="q-text-input" name="text" required>${esc(m.text||'')}</textarea></div><div class="modal-actions"><button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button><button class="btn btn-primary">Salvar</button></div></form></div></div>`;
  if (m.type === 'import') { const parsed = parseList(m.text||'', m.start||1); return `<div class="modal-backdrop"><div class="modal"><h3>Colar lista de perguntas</h3><p>Uma pergunta por linha. Prefixos como “1.”, “2)”, “-” e “•” serão reconhecidos automaticamente.</p><form data-form="import" class="form-grid"><div class="field"><label for="import-text">Lista</label><textarea id="import-text" name="text" placeholder="1. Primeira pergunta&#10;2. Segunda pergunta">${esc(m.text||'')}</textarea></div>${parsed.length?`<div><strong>Prévia (${parsed.length})</strong><div class="preview">${parsed.map(q=>`<div><b>${q.number}.</b> ${esc(q.text)}</div>`).join('')}</div></div>`:''}<div class="modal-actions"><button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button><button class="btn btn-primary" ${parsed.length?'':'disabled'}>Importar perguntas</button></div></form></div></div>`; }
  if (m.type === 'redraw') return `<div class="modal-backdrop"><div class="modal"><h3>Realizar novo sorteio</h3><p>Escolha como deseja prosseguir.</p><div class="form-grid"><button class="btn btn-primary full" data-action="redraw-question">Outra pergunta do mesmo tema</button><button class="btn btn-outline full" data-action="cancel-theme">Cancelar e sortear outro tema</button><button class="btn btn-ghost full" data-action="close-modal">Voltar</button></div></div></div>`;
  return '';
}

function render() {
  document.getElementById('app').innerHTML = state.screen === 'home' ? homeView() : state.screen === 'manage' ? manageView() : sessionView();
}

function parseList(input, start=1) {
  let next = start; const result=[];
  for (const raw of input.split(/\r?\n/)) {
    let line=raw.trim(); if(!line) continue;
    let number=null, text=line;
    const n=line.match(/^(\d+)[.)\s]+(.*)$/); const b=line.match(/^[*\-•]\s*(.*)$/);
    if(n){ number=Number(n[1]); text=n[2].trim(); } else if(b) text=b[1].trim();
    if(!text) continue; const finalNumber=number??next; result.push({number:finalNumber,text}); next=Math.max(next,finalNumber)+1;
  }
  return result;
}
function findTheme(id) { return state.data.themes.find(t=>t.id===id); }
function openTheme(id=null) { const t=id?findTheme(id):null; state.modal={type:'theme',id,name:t?.name||''}; render(); }
function openQuestion(themeId, questionId=null) { const t=findTheme(themeId); const q=t?.questions.find(q=>q.id===questionId); state.modal={type:'question',themeId,questionId,number:q?.number || ((Math.max(0,...(t?.questions.map(x=>x.number)||[])))+1),text:q?.text||''}; render(); }
function startSession() {
  const valid=state.data.themes.filter(t=>t.questions.length).map(t=>structuredClone(t));
  if(!valid.length){ toast('Cadastre pelo menos um tema com uma pergunta.'); return; }
  state.session={all:valid,remaining:[...valid],total:valid.length,used:0,currentTheme:null,currentQuestion:null,step:'draw-theme'}; setScreen('session');
}
function exportData() {
  const blob=new Blob([JSON.stringify({...state.data,exportedAt:new Date().toISOString()},null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`sabatina-oab-backup-${new Date().toISOString().slice(0,10)}.json`; a.click(); URL.revokeObjectURL(a.href);
}

window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); state.installPrompt=e; });
document.addEventListener('click', e => {
  const el=e.target.closest('[data-action]'); if(!el) return; const a=el.dataset.action;
  if(a==='go-home') { if(state.screen==='session' && state.session && !confirm('Encerrar a sabatina e voltar ao início?')) return; state.session=null; setScreen('home'); }
  else if(a==='manage') setScreen('manage');
  else if(a==='start-session'||a==='restart-session') startSession();
  else if(a==='add-theme') openTheme();
  else if(a==='edit-theme') openTheme(el.dataset.theme);
  else if(a==='add-question') openQuestion(el.dataset.theme);
  else if(a==='edit-question') openQuestion(el.dataset.theme,el.dataset.question);
  else if(a==='import-list') { const t=findTheme(el.dataset.theme); state.modal={type:'import',themeId:t.id,text:'',start:Math.max(0,...t.questions.map(q=>q.number))+1}; render(); }
  else if(a==='close-modal') { state.modal=null; render(); }
  else if(a==='delete-theme') { const t=findTheme(el.dataset.theme); if(confirm(`Excluir o tema “${t.name}” e todas as suas perguntas?`)){ state.data.themes=state.data.themes.filter(x=>x.id!==t.id); saveData(); render(); toast('Tema excluído.'); } }
  else if(a==='delete-question') { const t=findTheme(el.dataset.theme); if(confirm('Excluir esta pergunta?')){ t.questions=t.questions.filter(q=>q.id!==el.dataset.question); saveData(); render(); toast('Pergunta excluída.'); } }
  else if(a==='export-data') exportData();
  else if(a==='restore-data') document.getElementById('restore-file').click();
  else if(a==='clear-data') { if(confirm('Apagar todos os temas e perguntas deste navegador?')){ state.data={version:1,themes:[]}; saveData(); render(); toast('Banco apagado.'); } }
  else if(a==='toggle-sound') { state.sound=!state.sound; localStorage.setItem(SOUND_KEY,String(state.sound)); render(); }
  else if(a==='draw-theme') { const s=state.session; if(!s.remaining.length){s.step='completed';render();return;} const t=randomItem(s.remaining); s.currentTheme=t; s.currentQuestion=null; s.remaining=s.remaining.filter(x=>x.id!==t.id); s.step='theme-drawn'; playTone(880,150); render(); }
  else if(a==='draw-question'||a==='redraw-question') { const s=state.session; s.currentQuestion=randomItem(s.currentTheme.questions); s.step='question-drawn'; state.modal=null; playTone(587,100); playTone(880,150,105); render(); }
  else if(a==='open-redraw') { state.modal={type:'redraw'}; render(); }
  else if(a==='cancel-theme') { const s=state.session; if(s.currentTheme && !s.remaining.some(t=>t.id===s.currentTheme.id)) s.remaining.push(s.currentTheme); s.currentTheme=null;s.currentQuestion=null;s.step='draw-theme';state.modal=null;render(); }
  else if(a==='confirm-question') { const s=state.session; s.used++; s.currentTheme=null;s.currentQuestion=null;s.step=s.remaining.length?'draw-theme':'completed'; render(); }
  else if(a==='end-session') { if(confirm('Deseja encerrar esta sabatina? Os temas voltarão a ficar disponíveis em uma nova sessão.')){state.session=null;setScreen('home');} }
});

document.addEventListener('input', e => {
  if (state.modal?.type==='import' && e.target.name==='text') { const pos=e.target.selectionStart; state.modal.text=e.target.value; render(); const ta=document.querySelector('[name="text"]'); ta?.focus(); ta?.setSelectionRange(pos,pos); }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const form=e.target; const fd=new FormData(form);
  if(form.dataset.form==='theme') {
    const name=String(fd.get('name')).trim(); if(!name) return;
    if(state.data.themes.some(t=>t.name.toLocaleLowerCase('pt-BR')===name.toLocaleLowerCase('pt-BR') && t.id!==state.modal.id)){toast('Já existe um tema com esse nome.');return;}
    if(state.modal.id) findTheme(state.modal.id).name=name; else state.data.themes.push({id:cryptoId(),name,questions:[]});
    state.data.themes.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')); saveData(); state.modal=null; render(); toast('Tema salvo.');
  } else if(form.dataset.form==='question') {
    const number=Number(fd.get('number')); const text=String(fd.get('text')).trim(); if(!text||number<1)return; const t=findTheme(state.modal.themeId);
    if(state.modal.questionId){const q=t.questions.find(x=>x.id===state.modal.questionId);q.number=number;q.text=text;} else t.questions.push({id:cryptoId(),number,text});
    saveData();state.modal=null;render();toast('Pergunta salva.');
  } else if(form.dataset.form==='import') {
    const items=parseList(String(fd.get('text')),state.modal.start); if(!items.length)return; const t=findTheme(state.modal.themeId); items.forEach(q=>t.questions.push({id:cryptoId(),...q})); saveData();state.modal=null;render();toast(`${items.length} pergunta(s) importada(s).`);
  }
});

document.getElementById('restore-file').addEventListener('change', async e => {
  const file=e.target.files[0]; if(!file)return;
  try { const obj=JSON.parse(await file.text()); if(!obj||!Array.isArray(obj.themes))throw new Error(); if(!confirm('Substituir o banco atual pelo conteúdo do arquivo?'))return; state.data={version:1,themes:obj.themes};saveData();render();toast('Banco restaurado.'); }
  catch(_){toast('Arquivo de backup inválido.');} finally {e.target.value='';}
});

if ('serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('./service-worker.js').catch(()=>{}));
render();
