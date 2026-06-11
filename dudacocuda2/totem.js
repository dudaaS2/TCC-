/* ============================================================
   TOTEM ALMOXARIFADO — JavaScript Principal
   ============================================================ */
 
const API = 'http://localhost:5000/api';
 
// ─── Estado Global ────────────────────────────────────────────
const estado = {
  funcionario: null,
  itensEmUso: [],
  carrinho: [],          // [{item_id, nome, quantidade, tipo, categoria, unidade}]
  telaAnterior: null,
  timerSucesso: null,
};
 
// ─── Ícones por categoria ─────────────────────────────────────
const ICONES = {
  'Chave de Fenda': '🔩', 'Chave Phillips': '🪛', 'Martelo': '🔨',
  'Alicate': '🔧', 'Furadeira': '🔌', 'Serra Manual': '🪚',
  'Nível': '📏', 'Trena': '📐', 'Cola Quente': '🖊️',
  'Fita Adesiva': '🎀', 'Régua': '📏', 'Folha A4': '📄',
  'Bastão Cola': '🖊️', 'Lixa': '🟫', 'Tubo Cola': '🧴',
};
function getIcone(nome) {
  for (const [k, v] of Object.entries(ICONES)) {
    if (nome.includes(k)) return v;
  }
  return '🔧';
}
 
// ─── Relógio ──────────────────────────────────────────────────
function atualizarRelogio() {
  const agora = new Date();
  const h = String(agora.getHours()).padStart(2, '0');
  const m = String(agora.getMinutes()).padStart(2, '0');
  const s = String(agora.getSeconds()).padStart(2, '0');
  const str = `${h}:${m}:${s}`;
  const r1 = document.getElementById('relogio');
  const r2 = document.getElementById('relogioMenu');
  if (r1) r1.textContent = str;
  if (r2) r2.textContent = str;
}
setInterval(atualizarRelogio, 1000);
atualizarRelogio();
 
// ─── Navegação de Telas ───────────────────────────────────────
function irPara(telaId) {
  document.querySelectorAll('.tela').forEach(t => t.classList.remove('ativa'));
  const tela = document.getElementById(telaId);
  if (tela) tela.classList.add('ativa');
  estado.telaAnterior = telaId;
}
 
function voltarDaConfirmacao() {
  if (estado.telaAnterior === 'tela-ferramentas' || estado.telaAnterior === 'tela-confirmar') {
    irPara('tela-ferramentas');
  } else {
    irPara('tela-artesanato');
  }
}
 
// ─── Loading / Erro ───────────────────────────────────────────
function mostrarLoading(msg = 'Aguarde...') {
  document.getElementById('loadingMsg').textContent = msg;
  document.getElementById('overlay-loading').classList.remove('oculto');
}
function ocultarLoading() {
  document.getElementById('overlay-loading').classList.add('oculto');
}
function mostrarErro(msg) {
  document.getElementById('erroMsg').textContent = msg;
  document.getElementById('overlay-erro').classList.remove('oculto');
}
function fecharErro() {
  document.getElementById('overlay-erro').classList.add('oculto');
}
function toast(msg, tipo = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + tipo;
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}
 
// ─── AUTENTICAÇÃO RFID ────────────────────────────────────────
async function simularRFID() {
  const rfid = document.getElementById('rfidInput').value.trim().toUpperCase();
  if (!rfid) { toast('Digite um RFID para simular.', 'vermelho'); return; }
  await autenticar(rfid);
}
 
document.getElementById('rfidInput')?.addEventListener('keydown', e => {
  if (e.key === 'Enter') simularRFID();
});
 
async function autenticar(rfid) {
  mostrarLoading('Verificando cartão...');
  try {
    const resp = await fetch(`${API}/rfid/autenticar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rfid })
    });
    const data = await resp.json();
    ocultarLoading();
 
    if (!data.sucesso) {
      mostrarErro(`❌ ${data.mensagem}`);
      return;
    }
 
    estado.funcionario = data.funcionario;
    estado.itensEmUso = data.itens_em_uso || [];
    estado.carrinho = [];
 
    // Atualizar header
    document.getElementById('userNome').textContent = data.funcionario.nome;
    document.getElementById('userSetor').textContent = data.funcionario.setor;
 
    atualizarBadgeDevolucao();
    irPara('tela-menu');
    toast(`Bem-vindo, ${data.funcionario.nome.split(' ')[0]}! ✓`, 'verde');
 
  } catch (e) {
    ocultarLoading();
    mostrarErro('Erro de conexão. Verifique se o servidor está rodando.');
  }
}
 
function atualizarBadgeDevolucao() {
  const badge = document.getElementById('badgeDevolucao');
  if (badge) badge.textContent = estado.itensEmUso.length;
}
 
// ─── CARRINHO ─────────────────────────────────────────────────
function totalCarrinho() { return estado.carrinho.reduce((s, i) => s + i.quantidade, 0); }
 
function atualizarContadorCarrinho() {
  const total = totalCarrinho();
  const els = document.querySelectorAll('#totalCarrinhoF, #totalCarrinhoA');
  els.forEach(el => el.textContent = total);
}
 
function adicionarAoCarrinho(item, qtd) {
  const idx = estado.carrinho.findIndex(c => c.item_id === item.id);
  if (idx >= 0) {
    estado.carrinho[idx].quantidade = qtd;
    if (qtd <= 0) estado.carrinho.splice(idx, 1);
  } else if (qtd > 0) {
    estado.carrinho.push({
      item_id: item.id,
      nome: item.nome,
      quantidade: qtd,
      tipo: item.tipo,
      categoria: item.categoria,
      unidade: item.unidade,
      armario_id: item.armario_id,
    });
  }
  atualizarContadorCarrinho();
}
 
function getQtdNoCarrinho(item_id) {
  const c = estado.carrinho.find(c => c.item_id === item_id);
  return c ? c.quantidade : 0;
}
 
// ─── TELA DE FERRAMENTAS ──────────────────────────────────────
let itensFerramentas = [];
 
async function carregarFerramentas() {
  mostrarLoading('Carregando ferramentas...');
  try {
    const resp = await fetch(`${API}/itens?categoria=ferramentas`);
    itensFerramentas = await resp.json();
    ocultarLoading();
    renderizarFerramentas(itensFerramentas);
  } catch {
    ocultarLoading();
    mostrarErro('Erro ao carregar ferramentas.');
  }
}
 
function renderizarFerramentas(itens) {
  const grid = document.getElementById('gridFerramentas');
  if (!itens.length) {
    grid.innerHTML = '<p style="color:var(--cinza);padding:40px;text-align:center">Nenhuma ferramenta encontrada.</p>';
    return;
  }
  grid.innerHTML = itens.map(item => renderItemCard(item)).join('');
}
 
function filtrarItens(tipo, btn) {
  document.querySelectorAll('.filtro-btn').forEach(b => b.classList.remove('ativo'));
  btn.classList.add('ativo');
  const filtrados = tipo === 'todos' ? itensFerramentas : itensFerramentas.filter(i => i.tipo === tipo);
  renderizarFerramentas(filtrados);
}
 
// ─── TELA DE ARTESANATO ───────────────────────────────────────
let itensArtesanato = [];
let abaAtual = 'emprestimo';
 
async function carregarArtesanato() {
  mostrarLoading('Carregando materiais...');
  try {
    const resp = await fetch(`${API}/itens?categoria=artesanato`);
    itensArtesanato = await resp.json();
    ocultarLoading();
    renderizarArtesanato();
  } catch {
    ocultarLoading();
    mostrarErro('Erro ao carregar materiais.');
  }
}
 
function mudarAba(aba) {
  abaAtual = aba;
  document.getElementById('tabEmprestimo').classList.toggle('ativo', aba === 'emprestimo');
  document.getElementById('tabUsoUnico').classList.toggle('ativo', aba === 'uso_unico');
  renderizarArtesanato();
}
 
function renderizarArtesanato() {
  const filtrados = itensArtesanato.filter(i => i.tipo === abaAtual);
  const grid = document.getElementById('gridArtesanato');
  if (!filtrados.length) {
    grid.innerHTML = '<p style="color:var(--cinza);padding:40px;text-align:center">Nenhum item nesta categoria.</p>';
    return;
  }
  grid.innerHTML = filtrados.map(item => renderItemCard(item)).join('');
}
 
// ─── RENDER CARD DE ITEM ──────────────────────────────────────
function renderItemCard(item) {
  const qtdCarrinho = getQtdNoCarrinho(item.id);
  const semEstoque = item.quantidade_disponivel <= 0;
  const estoqueBaixo = item.quantidade_disponivel > 0 && item.quantidade_disponivel <= item.quantidade_total * 0.2;
  const estoqueClasse = semEstoque ? 'estoque-zero' : estoqueBaixo ? 'estoque-baixo' : 'estoque-ok';
  const estoqueIcon = semEstoque ? '✕' : estoqueBaixo ? '⚠' : '✓';
 
  return `
  <div class="item-card ${semEstoque ? 'sem-estoque' : ''} ${qtdCarrinho > 0 ? 'selecionado' : ''}" 
       id="card-${item.id}">
    ${qtdCarrinho > 0 ? `<div class="badge-selecionado">${qtdCarrinho}</div>` : ''}
    <div class="item-card-icone">${getIcone(item.nome)}</div>
    <div class="item-card-nome">${item.nome}</div>
    <div class="item-card-tipo">${item.tipo === 'uso_unico' ? 'USO ÚNICO' : 'EMPRÉSTIMO'}</div>
    <div class="item-card-estoque ${estoqueClasse}">
      ${estoqueIcon} ${item.quantidade_disponivel} ${item.unidade} disponíveis
    </div>
    <div class="item-qtd-controls">
      <button class="btn-qtd" onclick="alterarQtd(${item.id}, -1, ${item.quantidade_disponivel})">−</button>
      <span class="qtd-valor" id="qtd-${item.id}">${qtdCarrinho}</span>
      <button class="btn-qtd" onclick="alterarQtd(${item.id}, +1, ${item.quantidade_disponivel})">+</button>
    </div>
  </div>`;
}
 
function alterarQtd(itemId, delta, max) {
  const spanQtd = document.getElementById(`qtd-${itemId}`);
  let atual = parseInt(spanQtd.textContent) || 0;
  let nova = Math.max(0, Math.min(max, atual + delta));
  spanQtd.textContent = nova;
 
  // Buscar item dos arrays
  const item = [...itensFerramentas, ...itensArtesanato].find(i => i.id === itemId);
  if (item) adicionarAoCarrinho(item, nova);
 
  // Atualizar visual do card
  const card = document.getElementById(`card-${itemId}`);
  if (card) {
    card.classList.toggle('selecionado', nova > 0);
    let badge = card.querySelector('.badge-selecionado');
    if (nova > 0) {
      if (!badge) {
        badge = document.createElement('div');
        badge.className = 'badge-selecionado';
        card.appendChild(badge);
      }
      badge.textContent = nova;
    } else {
      badge?.remove();
    }
  }
}
 
// ─── TELA DE CONFIRMAÇÃO ──────────────────────────────────────
function prepararConfirmacao() {
  const lista = document.getElementById('listaPedido');
  if (!estado.carrinho.length) {
    lista.innerHTML = '<p class="carrinho-vazio">🛒 Carrinho vazio.<br>Adicione itens primeiro.</p>';
    return;
  }
  lista.innerHTML = estado.carrinho.map(item => `
    <div class="pedido-item">
      <span style="font-size:28px">${getIcone(item.nome)}</span>
      <span class="pedido-item-nome">${item.nome}</span>
      <span class="pedido-item-tipo">${item.tipo === 'uso_unico' ? 'USO ÚNICO' : 'EMPRÉSTIMO'}</span>
      <span class="pedido-item-qtd">${item.quantidade} ${item.unidade}</span>
      <button class="btn-remover" onclick="removerDoCarrinho(${item.item_id})">✕</button>
    </div>
  `).join('');
 
  document.getElementById('rfidConfirma').value = '';
}
 
function removerDoCarrinho(itemId) {
  estado.carrinho = estado.carrinho.filter(c => c.item_id !== itemId);
  atualizarContadorCarrinho();
  prepararConfirmacao();
  // Resetar qtd no card
  const span = document.getElementById(`qtd-${itemId}`);
  if (span) span.textContent = '0';
  const card = document.getElementById(`card-${itemId}`);
  if (card) {
    card.classList.remove('selecionado');
    card.querySelector('.badge-selecionado')?.remove();
  }
}
 
document.getElementById('rfidConfirma')?.addEventListener('keydown', e => {
  if (e.key === 'Enter') confirmarPedido();
});
 
async function confirmarPedido() {
  const rfid = document.getElementById('rfidConfirma').value.trim().toUpperCase();
  if (!rfid) { toast('Aproxime seu cartão para confirmar.', 'vermelho'); return; }
  if (rfid !== estado.funcionario?.rfid) { toast('Cartão diferente do utilizado no login.', 'vermelho'); return; }
  if (!estado.carrinho.length) { toast('Carrinho vazio.', 'vermelho'); return; }
 
  mostrarLoading('Processando retirada...');
  try {
    const resp = await fetch(`${API}/movimentacao/realizar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        funcionario_id: estado.funcionario.id,
        itens: estado.carrinho.map(c => ({ item_id: c.item_id, quantidade: c.quantidade })),
        setor_destino: estado.funcionario.setor
      })
    });
    const data = await resp.json();
    ocultarLoading();
 
    if (!data.sucesso) {
      mostrarErro('Erro: ' + (data.erros?.join(', ') || 'Tente novamente.'));
      return;
    }
 
    // Atualizar itens em uso
    for (const item of estado.carrinho) {
      estado.itensEmUso.push({
        id: Date.now(),
        nome: item.nome,
        quantidade: item.quantidade,
        tipo: item.tipo,
        categoria: item.categoria,
        data_hora: new Date().toISOString()
      });
    }
    estado.carrinho = [];
    atualizarContadorCarrinho();
    atualizarBadgeDevolucao();
 
    // Tela de sucesso
    mostrarSucesso('RETIRADA CONFIRMADA!',
      'Aguarde, os armários estão sendo abertos...',
      data.armarios_abertos || []);
 
  } catch {
    ocultarLoading();
    mostrarErro('Erro de conexão. Tente novamente.');
  }
}
 
// ─── TELA DE DEVOLUÇÃO ────────────────────────────────────────
function irParaDevolucao() {
  if (!estado.itensEmUso.length) {
    toast('Você não possui itens para devolver.', 'vermelho');
    return;
  }
  renderizarDevolucao();
  irPara('tela-devolucao');
}
 
function renderizarDevolucao() {
  const lista = document.getElementById('listaItensDevolver');
  if (!estado.itensEmUso.length) {
    lista.innerHTML = '<p style="color:var(--cinza);padding:40px;text-align:center">Nenhum item em seu poder.</p>';
    return;
  }
 
  lista.innerHTML = estado.itensEmUso.map(item => {
    const dataFormatada = new Date(item.data_hora).toLocaleString('pt-BR');
    return `
    <div class="dev-item" id="dev-${item.id}" onclick="toggleDevItem(${item.id})">
      <div class="dev-checkbox">✓</div>
      <div class="dev-item-info">
        <div class="dev-item-nome">${item.nome}</div>
        <div class="dev-item-meta">
          ${item.quantidade} ${item.unidade || 'un'} · ${item.tipo === 'uso_unico' ? 'Uso Único' : 'Empréstimo'} · Retirado em ${dataFormatada}
        </div>
      </div>
      <div class="dev-item-acabou" onclick="event.stopPropagation()">
        <input type="checkbox" id="acabou-${item.id}" />
        <label for="acabou-${item.id}">Item acabou?</label>
      </div>
    </div>`;
  }).join('');
 
  atualizarBtnDevolucao();
}
 
function toggleDevItem(id) {
  const el = document.getElementById(`dev-${id}`);
  el.classList.toggle('marcado');
  atualizarBtnDevolucao();
}
 
function atualizarBtnDevolucao() {
  const marcados = document.querySelectorAll('.dev-item.marcado').length;
  const btn = document.getElementById('btnConfirmarDev');
  btn.disabled = marcados === 0;
  btn.textContent = marcados > 0
    ? `↩ CONFIRMAR DEVOLUÇÃO (${marcados} item${marcados > 1 ? 's' : ''})`
    : '↩ SELECIONE ITENS PARA DEVOLVER';
}
 
async function confirmarDevolucao() {
  const marcados = document.querySelectorAll('.dev-item.marcado');
  if (!marcados.length) return;
 
  const movIds = [];
  let itemAcabouId = null;
 
  marcados.forEach(el => {
    const id = parseInt(el.id.replace('dev-', ''));
    movIds.push(id);
    const cbAcabou = document.getElementById(`acabou-${id}`);
    if (cbAcabou?.checked) itemAcabouId = id;
  });
 
  mostrarLoading('Processando devolução...');
  try {
    const resp = await fetch(`${API}/movimentacao/devolver`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        movimentacao_ids: movIds,
        item_acabou: !!itemAcabouId,
        item_id: itemAcabouId
      })
    });
    const data = await resp.json();
    ocultarLoading();
 
    if (!data.sucesso) {
      mostrarErro('Erro ao processar devolução.');
      return;
    }
 
    // Remover itens devolvidos do estado
    estado.itensEmUso = estado.itensEmUso.filter(i => !movIds.includes(i.id));
    atualizarBadgeDevolucao();
 
    mostrarSucesso('DEVOLUÇÃO CONFIRMADA!', 'Os armários estão sendo abertos para receber os itens.', []);
 
  } catch {
    ocultarLoading();
    mostrarErro('Erro de conexão. Tente novamente.');
  }
}
 
// ─── TELA DE SUCESSO ──────────────────────────────────────────
function mostrarSucesso(titulo, msg, armarios) {
  document.getElementById('sucessoIcon').textContent = '✔';
  document.getElementById('sucessoIcon').className = 'sucesso-icon';
  document.getElementById('sucessoTitulo').textContent = titulo;
  document.getElementById('sucessoMsg').textContent = msg;
 
  const armariosInfo = document.getElementById('armariosInfo');
  if (armarios.length) {
    armariosInfo.innerHTML = armarios.map(a =>
      `<div class="armario-tag">🔓 ${a.codigo}</div>`
    ).join('');
  } else {
    armariosInfo.innerHTML = '';
  }
 
  irPara('tela-sucesso');
  iniciarContadorSucesso(10);
}
 
function iniciarContadorSucesso(seg) {
  if (estado.timerSucesso) clearInterval(estado.timerSucesso);
  let restante = seg;
  const span = document.getElementById('contadorSucesso');
  const fill = document.getElementById('progressFill');
 
  span.textContent = restante;
  fill.style.width = '100%';
 
  estado.timerSucesso = setInterval(() => {
    restante--;
    span.textContent = restante;
    fill.style.width = `${(restante / seg) * 100}%`;
    if (restante <= 0) {
      clearInterval(estado.timerSucesso);
      sair();
    }
  }, 1000);
}
 
// ─── SAIR ─────────────────────────────────────────────────────
function sair() {
  if (estado.timerSucesso) clearInterval(estado.timerSucesso);
  estado.funcionario = null;
  estado.itensEmUso = [];
  estado.carrinho = [];
  itensFerramentas = [];
  itensArtesanato = [];
  document.getElementById('rfidInput').value = '';
  atualizarContadorCarrinho();
  irPara('tela-inicio');
}
 
// ─── EVENTOS DE TELA ──────────────────────────────────────────
// Observar mudança de tela para carregar dados
const observer = new MutationObserver(() => {
  if (document.getElementById('tela-ferramentas').classList.contains('ativa') && !itensFerramentas.length) {
    carregarFerramentas();
  }
  if (document.getElementById('tela-artesanato').classList.contains('ativa') && !itensArtesanato.length) {
    carregarArtesanato();
  }
  if (document.getElementById('tela-confirmar').classList.contains('ativa')) {
    prepararConfirmacao();
  }
});
 
document.querySelectorAll('.tela').forEach(t => {
  observer.observe(t, { attributes: true, attributeFilter: ['class'] });
});
 
// ─── INICIALIZAÇÃO ────────────────────────────────────────────
irPara('tela-inicio');
console.log('🚀 Totem Almoxarifado inicializado');