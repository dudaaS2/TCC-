/* ============================================================
   PAINEL GERENTE — JavaScript
   ============================================================ */
 
const API = 'http://localhost:5000/api';
let dadosDashboard = {};
let todosItensEstoque = [];
let todosArmarios = [];
let todasMovs = [];
let todosFuncionarios = [];
 
// ─── Toast ────────────────────────────────────────────────────
function toast(msg, tipo = '') {
  const el = document.createElement('div');
  el.className = 'toast-g ' + tipo;
  el.textContent = msg;
  document.getElementById('toastContainer').appendChild(el);
  setTimeout(() => el.remove(), 3500);
}
 
function mostrarLoading()  { document.getElementById('overlay-loading').classList.remove('oculto'); }
function ocultarLoading()  { document.getElementById('overlay-loading').classList.add('oculto'); }
 
// ─── Navegação ────────────────────────────────────────────────
function mudarAba(nome, btn) {
  document.querySelectorAll('.aba').forEach(a => a.classList.remove('ativa'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('ativo'));
  document.getElementById(`aba-${nome}`)?.classList.add('ativa');
  btn?.classList.add('ativo');
 
  // Lazy load
  if (nome === 'dashboard')    carregarDashboard();
  if (nome === 'movimentacoes') carregarMovimentacoes();
  if (nome === 'estoque')       carregarEstoque();
  if (nome === 'alertas')       carregarAlertasCompleto();
  if (nome === 'relatorio')     carregarFuncionariosRelatorio();
}
 
// ─── DASHBOARD ────────────────────────────────────────────────
async function carregarDashboard() {
  mostrarLoading();
  try {
    const resp = await fetch(`${API}/gerente/dashboard`);
    dadosDashboard = await resp.json();
    ocultarLoading();
    renderizarDashboard(dadosDashboard);
  } catch {
    ocultarLoading();
    toast('Erro ao carregar dashboard.', 'vermelho');
  }
}
 
function renderizarDashboard(d) {
  // Cards totais
  const t = d.totais;
  document.getElementById('cardsTotais').innerHTML = `
    <div class="card-total amarelo">
      <span class="card-total-icon">🗄️</span>
      <span class="card-total-label">Total de Itens</span>
      <span class="card-total-valor">${t.total_itens}</span>
    </div>
    <div class="card-total vermelho">
      <span class="card-total-icon">📤</span>
      <span class="card-total-label">Em Empréstimo</span>
      <span class="card-total-valor">${t.itens_emprestados}</span>
    </div>
    <div class="card-total verde">
      <span class="card-total-icon">👷</span>
      <span class="card-total-label">Funcionários</span>
      <span class="card-total-valor">${t.total_funcionarios}</span>
    </div>
    <div class="card-total azul">
      <span class="card-total-icon">🔔</span>
      <span class="card-total-label">Alertas Novos</span>
      <span class="card-total-valor">${t.alertas_nao_lidos}</span>
    </div>
  `;
 
  // Badge nav
  document.getElementById('navBadgeAlertas').textContent = t.alertas_nao_lidos;
 
  // Itens com funcionário
  const listaUso = document.getElementById('listaComFuncionario');
  document.getElementById('totalEmUso').textContent = `${d.com_funcionario.length} itens`;
  if (!d.com_funcionario.length) {
    listaUso.innerHTML = '<p class="sem-dados">Nenhum item em uso.</p>';
  } else {
    listaUso.innerHTML = d.com_funcionario.map(i => `
      <div class="item-em-uso-row">
        <div style="flex:1">
          <div class="uso-func">${i.nome}</div>
          <div class="uso-item">${i.setor}</div>
        </div>
        <div style="flex:2">
          <div style="font-size:13px;font-weight:600">${i.item}</div>
          <div class="uso-hora">${formatarData(i.data_hora)}</div>
        </div>
        <div class="uso-qtd">${i.quantidade}x</div>
      </div>
    `).join('');
  }
 
  // Alertas
  const listaAlertas = document.getElementById('listaAlertas');
  if (!d.alertas.length) {
    listaAlertas.innerHTML = '<p class="sem-dados">Sem alertas.</p>';
  } else {
    listaAlertas.innerHTML = d.alertas.map(a => `
      <div class="alerta-item ${a.lido ? '' : 'nao-lido'}">
        <span class="alerta-icon">${alertaIcone(a.tipo)}</span>
        <div>
          <div class="alerta-msg">${a.mensagem}</div>
          <div class="alerta-hora">${formatarData(a.data_hora)}</div>
        </div>
      </div>
    `).join('');
  }
 
  // Estoque baixo
  const listaEB = document.getElementById('listaEstoqueBaixo');
  if (!d.estoque_baixo.length) {
    listaEB.innerHTML = '<p class="sem-dados">Todos os estoques OK. ✓</p>';
  } else {
    listaEB.innerHTML = d.estoque_baixo.map(i => {
      const pct = Math.round((i.quantidade_disponivel / i.quantidade_total) * 100);
      const cor = pct < 10 ? '#ff2d55' : '#ff6b00';
      return `
      <div style="padding:10px 16px;border-bottom:1px solid rgba(42,42,58,.4)">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <span style="font-size:13px;font-weight:600">${i.nome}</span>
          <span style="font-family:var(--fonte-d);font-size:16px;color:${cor}">${i.quantidade_disponivel}/${i.quantidade_total}</span>
        </div>
        <div class="barra-bg">
          <div class="barra-fill" style="width:${pct}%;background:${cor}"></div>
        </div>
      </div>`;
    }).join('');
  }
 
  // Tabela últimas movimentações
  const tbody = document.getElementById('tbodyUltimas');
  if (!d.ultimas_movimentacoes.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="sem-dados">Sem movimentações.</td></tr>';
  } else {
    tbody.innerHTML = d.ultimas_movimentacoes.map(m => `
      <tr>
        <td><strong>${m.funcionario}</strong></td>
        <td>${m.setor}</td>
        <td>${m.item}</td>
        <td>${m.quantidade} ${m.unidade}</td>
        <td><span class="badge-tipo ${m.tipo}">${m.tipo === 'uso_unico' ? 'USO ÚNICO' : m.tipo.toUpperCase()}</span></td>
        <td><span class="badge-status ${m.status}">${m.status.toUpperCase()}</span></td>
        <td>${formatarData(m.data_hora)}</td>
      </tr>
    `).join('');
  }
}
 
// ─── MOVIMENTAÇÕES ────────────────────────────────────────────
async function carregarMovimentacoes() {
  mostrarLoading();
  try {
    const resp = await fetch(`${API}/gerente/relatorio`);
    const data = await resp.json();
    ocultarLoading();
    todasMovs = data.movimentacoes;
 
    const tbody = document.getElementById('tbodyMovs');
    if (!todasMovs.length) {
      tbody.innerHTML = '<tr><td colspan="9" class="sem-dados">Nenhuma movimentação.</td></tr>';
      return;
    }
    tbody.innerHTML = todasMovs.map(m => `
      <tr>
        <td style="color:var(--cinza)">${m.id}</td>
        <td><strong>${m.funcionario}</strong></td>
        <td>${m.setor}</td>
        <td>${m.item}</td>
        <td>${m.quantidade} ${m.unidade}</td>
        <td><span class="badge-tipo ${m.tipo}">${m.tipo === 'uso_unico' ? 'USO ÚNICO' : m.tipo.toUpperCase()}</span></td>
        <td><span class="badge-status ${m.status}">${m.status.toUpperCase()}</span></td>
        <td>${formatarData(m.data_hora)}</td>
        <td>${m.data_devolucao ? formatarData(m.data_devolucao) : '<span style="color:var(--cinza)">—</span>'}</td>
      </tr>
    `).join('');
  } catch {
    ocultarLoading();
    toast('Erro ao carregar movimentações.', 'vermelho');
  }
}
 
// ─── ESTOQUE ──────────────────────────────────────────────────
async function carregarEstoque() {
  mostrarLoading();
  try {
    const resp = await fetch(`${API}/gerente/itens`);
    const data = await resp.json();
    ocultarLoading();
    todosItensEstoque = data.itens;
    todosArmarios = data.armarios;
    renderizarEstoque(todosItensEstoque);
  } catch {
    ocultarLoading();
    toast('Erro ao carregar estoque.', 'vermelho');
  }
}
 
function renderizarEstoque(itens) {
  const tbody = document.getElementById('tbodyEstoque');
  if (!itens.length) {
    tbody.innerHTML = '<tr><td colspan="8" class="sem-dados">Nenhum item.</td></tr>';
    return;
  }
  tbody.innerHTML = itens.map(i => {
    const pct = i.quantidade_total > 0 ? Math.round((i.quantidade_disponivel / i.quantidade_total) * 100) : 0;
    const cor = pct < 10 ? 'var(--vermelho)' : pct < 25 ? 'var(--laranja)' : 'var(--verde)';
    return `
    <tr>
      <td><strong>${i.nome}</strong></td>
      <td>${i.categoria}</td>
      <td><span class="badge-tipo ${i.tipo}">${i.tipo === 'uso_unico' ? 'USO ÚNICO' : i.tipo.toUpperCase()}</span></td>
      <td>${i.armario_codigo || '—'}</td>
      <td style="font-family:var(--fonte-d);font-size:18px;color:${cor}">${i.quantidade_disponivel} ${i.unidade}</td>
      <td style="color:var(--cinza)">${i.quantidade_total} ${i.unidade}</td>
      <td>
        <div class="barra-estoque">
          <span style="font-family:var(--fonte-d);font-size:14px;color:${cor};min-width:36px">${pct}%</span>
          <div class="barra-bg">
            <div class="barra-fill" style="width:${pct}%;background:${cor}"></div>
          </div>
        </div>
      </td>
      <td><button class="btn-editar" onclick="editarItem(${JSON.stringify(i).replace(/"/g, '&quot;')})">✏ Editar</button></td>
    </tr>`;
  }).join('');
}
 
function filtrarEstoque() {
  const cat = document.getElementById('filtroCategoria').value;
  const busca = document.getElementById('buscaItem').value.toLowerCase();
  let filtrados = todosItensEstoque;
  if (cat)   filtrados = filtrados.filter(i => i.categoria === cat);
  if (busca) filtrados = filtrados.filter(i => i.nome.toLowerCase().includes(busca));
  renderizarEstoque(filtrados);
}
 
// ─── ALERTAS ──────────────────────────────────────────────────
async function carregarAlertasCompleto() {
  if (!dadosDashboard.alertas) await carregarDashboard();
  const lista = document.getElementById('listaAlertasCompleta');
  const alertas = dadosDashboard.alertas || [];
  if (!alertas.length) {
    lista.innerHTML = '<p class="sem-dados">Sem alertas.</p>';
    return;
  }
  lista.innerHTML = alertas.map(a => `
    <div class="alerta-card ${a.lido ? 'lido' : ''}">
      <div class="alerta-card-titulo">${alertaIcone(a.tipo)} ${alertaTitulo(a.tipo)}</div>
      <div class="alerta-card-msg">${a.mensagem}</div>
      <div class="alerta-card-hora">${formatarData(a.data_hora)} ${a.funcionario_nome ? '· ' + a.funcionario_nome : ''}</div>
    </div>
  `).join('');
}
 
async function marcarTodosLidos() {
  const ids = (dadosDashboard.alertas || []).map(a => a.id);
  if (!ids.length) return;
  try {
    await fetch(`${API}/gerente/alertas/marcar-lido`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids })
    });
    await carregarDashboard();
    toast('Alertas marcados como lidos.', 'verde');
  } catch {
    toast('Erro ao marcar alertas.', 'vermelho');
  }
}
 
function alertaIcone(tipo) {
  const mapa = {
    'peso_divergente': '⚖️',
    'estoque_baixo': '📉',
    'item_nao_devolvido': '⏰',
  };
  return mapa[tipo] || '⚠️';
}
function alertaTitulo(tipo) {
  const mapa = {
    'peso_divergente': 'Divergência de Peso',
    'estoque_baixo': 'Estoque Baixo',
    'item_nao_devolvido': 'Item Não Devolvido',
  };
  return mapa[tipo] || 'Alerta';
}
 
// ─── RELATÓRIO ────────────────────────────────────────────────
async function carregarFuncionariosRelatorio() {
  try {
    const resp = await fetch(`${API}/gerente/relatorio`);
    const data = await resp.json();
    todosFuncionarios = data.funcionarios;
    const sel = document.getElementById('filtroFuncionario');
    sel.innerHTML = '<option value="">Todos</option>' +
      todosFuncionarios.map(f => `<option value="${f.id}">${f.nome}</option>`).join('');
 
    // Datas padrão: últimos 30 dias
    const hoje = new Date();
    const inicio = new Date(); inicio.setDate(hoje.getDate() - 30);
    document.getElementById('filtroInicio').value = inicio.toISOString().split('T')[0];
    document.getElementById('filtroFim').value = hoje.toISOString().split('T')[0];
  } catch {
    toast('Erro ao carregar filtros.', 'vermelho');
  }
}
 
async function carregarRelatorio() {
  const inicio = document.getElementById('filtroInicio').value;
  const fim = document.getElementById('filtroFim').value;
  const funcId = document.getElementById('filtroFuncionario').value;
  const categ = document.getElementById('filtroCategRel').value;
 
  mostrarLoading();
  try {
    let url = `${API}/gerente/relatorio?inicio=${inicio}&fim=${fim}`;
    if (funcId) url += `&funcionario_id=${funcId}`;
    if (categ) url += `&categoria=${categ}`;
    const resp = await fetch(url);
    const data = await resp.json();
    ocultarLoading();
    renderizarRelatorio(data.movimentacoes);
  } catch {
    ocultarLoading();
    toast('Erro ao gerar relatório.', 'vermelho');
  }
}
 
function renderizarRelatorio(movs) {
  // Resumo
  const total = movs.length;
  const ativos = movs.filter(m => m.status === 'ativo').length;
  const devolvidos = movs.filter(m => m.status === 'devolvido').length;
  const funcsUnicos = new Set(movs.map(m => m.rfid)).size;
 
  document.getElementById('resumoRelatorio').innerHTML = `
    <div class="resumo-rel-item">
      <span class="resumo-rel-label">Total</span>
      <span class="resumo-rel-valor">${total}</span>
    </div>
    <div class="resumo-rel-item">
      <span class="resumo-rel-label">Em Aberto</span>
      <span class="resumo-rel-valor" style="color:var(--amarelo)">${ativos}</span>
    </div>
    <div class="resumo-rel-item">
      <span class="resumo-rel-label">Devolvidos</span>
      <span class="resumo-rel-valor" style="color:var(--verde)">${devolvidos}</span>
    </div>
    <div class="resumo-rel-item">
      <span class="resumo-rel-label">Funcionários</span>
      <span class="resumo-rel-valor" style="color:var(--azul)">${funcsUnicos}</span>
    </div>
  `;
 
  const tbody = document.getElementById('tbodyRelatorio');
  if (!movs.length) {
    tbody.innerHTML = '<tr><td colspan="11" class="sem-dados">Nenhum resultado para os filtros selecionados.</td></tr>';
    return;
  }
  tbody.innerHTML = movs.map(m => `
    <tr>
      <td style="color:var(--cinza)">${m.id}</td>
      <td><strong>${m.funcionario}</strong></td>
      <td style="font-family:var(--fonte-d);color:var(--cinza)">${m.rfid}</td>
      <td>${m.setor}</td>
      <td>${m.item}</td>
      <td>${m.categoria}</td>
      <td>${m.quantidade} ${m.unidade}</td>
      <td><span class="badge-tipo ${m.tipo}">${m.tipo === 'uso_unico' ? 'USO ÚNICO' : m.tipo.toUpperCase()}</span></td>
      <td><span class="badge-status ${m.status}">${m.status.toUpperCase()}</span></td>
      <td>${formatarData(m.data_hora)}</td>
      <td>${m.data_devolucao ? formatarData(m.data_devolucao) : '<span style="color:var(--cinza)">—</span>'}</td>
    </tr>
  `).join('');
}
 
function exportarCSV() {
  const tbody = document.getElementById('tbodyRelatorio');
  const rows = tbody.querySelectorAll('tr');
  if (!rows.length || rows[0].cells.length === 1) {
    toast('Gere um relatório primeiro.', 'amarelo');
    return;
  }
 
  const headers = ['#', 'Funcionário', 'RFID', 'Setor', 'Item', 'Categoria', 'Qtd', 'Tipo', 'Status', 'Retirada', 'Devolução'];
  const linhas = [headers.join(',')];
 
  rows.forEach(tr => {
    const cols = Array.from(tr.cells).map(td => `"${td.innerText.trim()}"`);
    linhas.push(cols.join(','));
  });
 
  const blob = new Blob(['\ufeff' + linhas.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `relatorio_almoxarifado_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  toast('CSV exportado com sucesso!', 'verde');
}
 
// ─── MODAL DE ITEM ────────────────────────────────────────────
function abrirModalNovoItem() {
  document.getElementById('modalTitulo').textContent = 'Novo Item';
  document.getElementById('itemId').value = '';
  document.getElementById('itemNome').value = '';
  document.getElementById('itemCategoria').value = 'ferramentas';
  document.getElementById('itemTipo').value = 'emprestimo';
  document.getElementById('itemQtdTotal').value = '1';
  document.getElementById('itemQtdDisp').value = '1';
  document.getElementById('itemUnidade').value = 'un';
  document.getElementById('itemPeso').value = '0';
  preencherSelectArmarios();
  document.getElementById('modalItem').classList.remove('oculto');
}
 
function editarItem(item) {
  document.getElementById('modalTitulo').textContent = 'Editar Item';
  document.getElementById('itemId').value = item.id;
  document.getElementById('itemNome').value = item.nome;
  document.getElementById('itemCategoria').value = item.categoria;
  document.getElementById('itemTipo').value = item.tipo;
  document.getElementById('itemQtdTotal').value = item.quantidade_total;
  document.getElementById('itemQtdDisp').value = item.quantidade_disponivel;
  document.getElementById('itemUnidade').value = item.unidade;
  document.getElementById('itemPeso').value = item.peso_unitario || 0;
  preencherSelectArmarios(item.armario_id);
  document.getElementById('modalItem').classList.remove('oculto');
}
 
function preencherSelectArmarios(selecionado = null) {
  const sel = document.getElementById('itemArmario');
  sel.innerHTML = '<option value="">Nenhum</option>' +
    todosArmarios.map(a => `<option value="${a.id}" ${a.id == selecionado ? 'selected' : ''}>${a.codigo} — ${a.descricao}</option>`).join('');
}
 
function fecharModal() {
  document.getElementById('modalItem').classList.add('oculto');
}
 
async function salvarItem() {
  const id = document.getElementById('itemId').value;
  const payload = {
    id: id || null,
    nome: document.getElementById('itemNome').value.trim(),
    categoria: document.getElementById('itemCategoria').value,
    tipo: document.getElementById('itemTipo').value,
    quantidade_total: parseInt(document.getElementById('itemQtdTotal').value) || 1,
    quantidade_disponivel: parseInt(document.getElementById('itemQtdDisp').value) || 1,
    unidade: document.getElementById('itemUnidade').value,
    armario_id: document.getElementById('itemArmario').value || null,
    peso_unitario: parseFloat(document.getElementById('itemPeso').value) || 0,
  };
 
  if (!payload.nome) { toast('Nome é obrigatório.', 'vermelho'); return; }
 
  mostrarLoading();
  try {
    const method = id ? 'PUT' : 'POST';
    const resp = await fetch(`${API}/gerente/itens`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await resp.json();
    ocultarLoading();
 
    if (data.sucesso) {
      fecharModal();
      toast(data.mensagem, 'verde');
      carregarEstoque();
    } else {
      toast('Erro ao salvar item.', 'vermelho');
    }
  } catch {
    ocultarLoading();
    toast('Erro de conexão.', 'vermelho');
  }
}
 
// ─── UTILITÁRIOS ─────────────────────────────────────────────
function formatarData(str) {
  if (!str) return '—';
  const d = new Date(str);
  return d.toLocaleString('pt-BR', { day:'2-digit', month:'2-digit', year:'2-digit', hour:'2-digit', minute:'2-digit' });
}
 
// ─── INICIALIZAÇÃO ────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  carregarDashboard();
  // Auto-atualizar a cada 30 segundos
  setInterval(() => {
    if (document.getElementById('aba-dashboard').classList.contains('ativa')) {
      carregarDashboard();
    }
  }, 30000);
});
 