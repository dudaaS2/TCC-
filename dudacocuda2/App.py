"""
=============================================================
SISTEMA DE ALMOXARIFADO - TOTEM INTELIGENTE
Backend Flask - app.py
=============================================================
"""
 
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import sqlite3
import os
import json
from datetime import datetime
import threading
import time
 
# ─── Configuração ────────────────────────────────────────────
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.join(BASE_DIR, '..', 'frontend')
DB_PATH = os.path.join(BASE_DIR, '..', 'database', 'almoxarifado.db')
 
app = Flask(__name__, static_folder=FRONTEND_DIR)
CORS(app)
 
# ─── Banco de Dados ───────────────────────────────────────────
def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn
 
def init_db():
    """Cria todas as tabelas e dados iniciais."""
    conn = get_db()
    c = conn.cursor()
 
    # Funcionários
    c.execute('''
        CREATE TABLE IF NOT EXISTS funcionarios (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            rfid TEXT UNIQUE NOT NULL,
            nome TEXT NOT NULL,
            setor TEXT NOT NULL,
            cargo TEXT NOT NULL,
            autorizado INTEGER DEFAULT 1,
            foto TEXT DEFAULT NULL,
            criado_em TEXT DEFAULT CURRENT_TIMESTAMP
        )
    ''')
 
    # Armários
    c.execute('''
        CREATE TABLE IF NOT EXISTS armarios (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            codigo TEXT UNIQUE NOT NULL,
            descricao TEXT NOT NULL,
            ip_wifi TEXT DEFAULT NULL,
            status TEXT DEFAULT 'fechado'
        )
    ''')
 
    # Itens do estoque
    c.execute('''
        CREATE TABLE IF NOT EXISTS itens (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nome TEXT NOT NULL,
            categoria TEXT NOT NULL,
            tipo TEXT NOT NULL,
            quantidade_total INTEGER DEFAULT 0,
            quantidade_disponivel INTEGER DEFAULT 0,
            unidade TEXT DEFAULT 'un',
            armario_id INTEGER,
            peso_unitario REAL DEFAULT 0,
            foto TEXT DEFAULT NULL,
            ativo INTEGER DEFAULT 1,
            FOREIGN KEY (armario_id) REFERENCES armarios(id)
        )
    ''')
 
    # Empréstimos/Devoluções
    c.execute('''
        CREATE TABLE IF NOT EXISTS movimentacoes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            funcionario_id INTEGER NOT NULL,
            item_id INTEGER NOT NULL,
            quantidade INTEGER NOT NULL,
            tipo TEXT NOT NULL,
            status TEXT DEFAULT 'ativo',
            setor_destino TEXT,
            observacao TEXT,
            data_hora TEXT DEFAULT CURRENT_TIMESTAMP,
            data_devolucao TEXT DEFAULT NULL,
            FOREIGN KEY (funcionario_id) REFERENCES funcionarios(id),
            FOREIGN KEY (item_id) REFERENCES itens(id)
        )
    ''')
 
    # Alertas / Notificações
    c.execute('''
        CREATE TABLE IF NOT EXISTS alertas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            tipo TEXT NOT NULL,
            mensagem TEXT NOT NULL,
            funcionario_id INTEGER,
            item_id INTEGER,
            lido INTEGER DEFAULT 0,
            data_hora TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (funcionario_id) REFERENCES funcionarios(id),
            FOREIGN KEY (item_id) REFERENCES itens(id)
        )
    ''')
 
    # Logs de acesso RFID
    c.execute('''
        CREATE TABLE IF NOT EXISTS logs_acesso (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            rfid TEXT NOT NULL,
            sucesso INTEGER NOT NULL,
            data_hora TEXT DEFAULT CURRENT_TIMESTAMP
        )
    ''')
 
    # ─── Dados iniciais de exemplo ────────────────────────────
    # Funcionários
    funcionarios_exemplo = [
        ('RFID001', 'João Silva', 'Produção', 'Operador'),
        ('RFID002', 'Maria Santos', 'Manutenção', 'Técnica'),
        ('RFID003', 'Carlos Oliveira', 'Produção', 'Supervisor'),
        ('RFID004', 'Ana Costa', 'Qualidade', 'Analista'),
        ('RFID999', 'Roberto Lima', 'Almoxarifado', 'Gerente'),
    ]
    for f in funcionarios_exemplo:
        c.execute('INSERT OR IGNORE INTO funcionarios (rfid, nome, setor, cargo) VALUES (?,?,?,?)', f)
 
    # Armários
    armarios_exemplo = [
        ('ARM-01', 'Armário de Ferramentas A', '192.168.1.101'),
        ('ARM-02', 'Armário de Ferramentas B', '192.168.1.102'),
        ('ARM-03', 'Armário de Artesanato', '192.168.1.103'),
    ]
    for a in armarios_exemplo:
        c.execute('INSERT OR IGNORE INTO armarios (codigo, descricao, ip_wifi) VALUES (?,?,?)', a)
 
    # Itens
    itens_exemplo = [
        # (nome, categoria, tipo, qtd_total, qtd_disp, unidade, armario_id, peso_unitario)
        ('Chave de Fenda', 'ferramentas', 'emprestimo', 10, 10, 'un', 1, 200.0),
        ('Chave Phillips', 'ferramentas', 'emprestimo', 8, 8, 'un', 1, 180.0),
        ('Martelo', 'ferramentas', 'emprestimo', 5, 5, 'un', 1, 500.0),
        ('Alicate', 'ferramentas', 'emprestimo', 6, 6, 'un', 1, 250.0),
        ('Furadeira', 'ferramentas', 'emprestimo', 3, 3, 'un', 2, 1500.0),
        ('Serra Manual', 'ferramentas', 'emprestimo', 4, 4, 'un', 2, 600.0),
        ('Nível', 'ferramentas', 'emprestimo', 5, 5, 'un', 2, 300.0),
        ('Trena 5m', 'ferramentas', 'emprestimo', 7, 7, 'un', 2, 150.0),
        ('Cola Quente', 'artesanato', 'emprestimo', 12, 12, 'un', 3, 80.0),
        ('Fita Adesiva', 'artesanato', 'emprestimo', 20, 20, 'rolo', 3, 50.0),
        ('Régua 30cm', 'artesanato', 'emprestimo', 10, 10, 'un', 3, 60.0),
        ('Bastão Cola Quente', 'artesanato', 'uso_unico', 50, 50, 'un', 3, 20.0),
        ('Folha A4', 'artesanato', 'uso_unico', 500, 500, 'un', 3, 5.0),
        ('Tubo Cola Silicone', 'artesanato', 'uso_unico', 30, 30, 'un', 3, 100.0),
        ('Lixa 120', 'artesanato', 'uso_unico', 40, 40, 'un', 3, 15.0),
    ]
    for i in itens_exemplo:
        c.execute('''INSERT OR IGNORE INTO itens 
                     (nome, categoria, tipo, quantidade_total, quantidade_disponivel, unidade, armario_id, peso_unitario) 
                     VALUES (?,?,?,?,?,?,?,?)''', i)
 
    conn.commit()
    conn.close()
    print("✅ Banco de dados inicializado com sucesso!")
 
# ─── ROTAS: AUTENTICAÇÃO RFID ──────────────────────────────────
 
@app.route('/api/rfid/autenticar', methods=['POST'])
def autenticar_rfid():
    """Autentica um cartão RFID e retorna dados do funcionário."""
    data = request.json
    rfid = data.get('rfid', '').strip().upper()
 
    conn = get_db()
    c = conn.cursor()
 
    # Registrar log
    funcionario = c.execute(
        'SELECT * FROM funcionarios WHERE rfid = ? AND autorizado = 1', (rfid,)
    ).fetchone()
 
    sucesso = 1 if funcionario else 0
    c.execute('INSERT INTO logs_acesso (rfid, sucesso) VALUES (?, ?)', (rfid, sucesso))
    conn.commit()
 
    if not funcionario:
        conn.close()
        return jsonify({'sucesso': False, 'mensagem': 'Cartão não autorizado ou não encontrado.'}), 401
 
    # Itens que o funcionário tem emprestado
    itens_com_funcionario = c.execute('''
        SELECT m.id, m.quantidade, m.data_hora, i.nome, i.categoria, i.tipo, i.unidade
        FROM movimentacoes m
        JOIN itens i ON m.item_id = i.id
        WHERE m.funcionario_id = ? AND m.status = 'ativo' AND m.tipo IN ('emprestimo', 'uso_unico')
        ORDER BY m.data_hora DESC
    ''', (funcionario['id'],)).fetchall()
 
    conn.close()
 
    return jsonify({
        'sucesso': True,
        'funcionario': {
            'id': funcionario['id'],
            'nome': funcionario['nome'],
            'setor': funcionario['setor'],
            'cargo': funcionario['cargo'],
            'rfid': funcionario['rfid']
        },
        'itens_em_uso': [dict(i) for i in itens_com_funcionario]
    })
 
# ─── ROTAS: ITENS ─────────────────────────────────────────────
 
@app.route('/api/itens', methods=['GET'])
def listar_itens():
    """Lista todos os itens disponíveis, com filtros opcionais."""
    categoria = request.args.get('categoria')
    tipo = request.args.get('tipo')
 
    conn = get_db()
    c = conn.cursor()
 
    query = 'SELECT i.*, a.codigo as armario_codigo, a.descricao as armario_desc FROM itens i LEFT JOIN armarios a ON i.armario_id = a.id WHERE i.ativo = 1'
    params = []
 
    if categoria:
        query += ' AND i.categoria = ?'
        params.append(categoria)
    if tipo:
        query += ' AND i.tipo = ?'
        params.append(tipo)
 
    query += ' ORDER BY i.nome'
    itens = c.execute(query, params).fetchall()
    conn.close()
 
    return jsonify([dict(i) for i in itens])
 
@app.route('/api/itens/<int:item_id>', methods=['GET'])
def detalhe_item(item_id):
    conn = get_db()
    item = conn.execute('SELECT * FROM itens WHERE id = ?', (item_id,)).fetchone()
    conn.close()
    if not item:
        return jsonify({'erro': 'Item não encontrado'}), 404
    return jsonify(dict(item))
 
# ─── ROTAS: MOVIMENTAÇÕES ─────────────────────────────────────
 
@app.route('/api/movimentacao/realizar', methods=['POST'])
def realizar_movimentacao():
    """Processa retirada (empréstimo ou uso único) de itens."""
    data = request.json
    funcionario_id = data.get('funcionario_id')
    itens_selecionados = data.get('itens', [])  # [{item_id, quantidade}]
    setor_destino = data.get('setor_destino', '')
 
    if not funcionario_id or not itens_selecionados:
        return jsonify({'erro': 'Dados incompletos'}), 400
 
    conn = get_db()
    c = conn.cursor()
    armarios_para_abrir = set()
    erros = []
 
    for sel in itens_selecionados:
        item_id = sel['item_id']
        quantidade = int(sel['quantidade'])
 
        item = c.execute('SELECT * FROM itens WHERE id = ?', (item_id,)).fetchone()
        if not item:
            erros.append(f'Item {item_id} não encontrado.')
            continue
 
        if item['quantidade_disponivel'] < quantidade:
            erros.append(f'Quantidade insuficiente para: {item["nome"]}')
            continue
 
        tipo_mov = item['tipo']
 
        # Registrar movimentação
        c.execute('''
            INSERT INTO movimentacoes (funcionario_id, item_id, quantidade, tipo, status, setor_destino)
            VALUES (?, ?, ?, ?, 'ativo', ?)
        ''', (funcionario_id, item_id, quantidade, tipo_mov, setor_destino))
 
        # Atualizar estoque
        c.execute('''
            UPDATE itens SET quantidade_disponivel = quantidade_disponivel - ?
            WHERE id = ?
        ''', (quantidade, item_id))
 
        if item['armario_id']:
            armarios_para_abrir.add(item['armario_id'])
 
    if erros:
        conn.rollback()
        conn.close()
        return jsonify({'sucesso': False, 'erros': erros}), 400
 
    conn.commit()
 
    # Buscar IPs dos armários para abrir
    armarios_info = []
    for arm_id in armarios_para_abrir:
        arm = c.execute('SELECT * FROM armarios WHERE id = ?', (arm_id,)).fetchone()
        if arm:
            armarios_info.append({'id': arm['id'], 'codigo': arm['codigo'], 'ip': arm['ip_wifi']})
            # Simular abertura do armário (em produção: chamada HTTP para ESP32)
            c.execute('UPDATE armarios SET status = ? WHERE id = ?', ('aberto', arm_id))
 
    conn.commit()
    conn.close()
 
    # Thread para fechar armários após 15 segundos
    def fechar_armarios(ids):
        time.sleep(15)
        conn2 = get_db()
        for aid in ids:
            conn2.execute('UPDATE armarios SET status = ? WHERE id = ?', ('fechado', aid))
        conn2.commit()
        conn2.close()
 
    threading.Thread(target=fechar_armarios, args=(list(armarios_para_abrir),), daemon=True).start()
 
    return jsonify({
        'sucesso': True,
        'mensagem': 'Movimentação registrada com sucesso!',
        'armarios_abertos': armarios_info
    })
 
@app.route('/api/movimentacao/devolver', methods=['POST'])
def devolver_itens():
    """Registra devolução de itens."""
    data = request.json
    movimentacao_ids = data.get('movimentacao_ids', [])
    item_acabou = data.get('item_acabou', False)
    item_id_acabou = data.get('item_id', None)
 
    if not movimentacao_ids:
        return jsonify({'erro': 'Nenhuma movimentação selecionada'}), 400
 
    conn = get_db()
    c = conn.cursor()
    armarios_para_abrir = set()
 
    for mov_id in movimentacao_ids:
        mov = c.execute('SELECT * FROM movimentacoes WHERE id = ?', (mov_id,)).fetchone()
        if not mov:
            continue
 
        item = c.execute('SELECT * FROM itens WHERE id = ?', (mov['item_id'],)).fetchone()
 
        # Atualizar movimentação
        c.execute('''
            UPDATE movimentacoes SET status = 'devolvido', data_devolucao = CURRENT_TIMESTAMP
            WHERE id = ?
        ''', (mov_id,))
 
        # Restaurar estoque
        c.execute('''
            UPDATE itens SET quantidade_disponivel = quantidade_disponivel + ?
            WHERE id = ?
        ''', (mov['quantidade'], mov['item_id']))
 
        if item and item['armario_id']:
            armarios_para_abrir.add(item['armario_id'])
 
    # Alerta de item acabando
    if item_acabou and item_id_acabou:
        item = c.execute('SELECT * FROM itens WHERE id = ?', (item_id_acabou,)).fetchone()
        if item:
            c.execute('''
                INSERT INTO alertas (tipo, mensagem, item_id)
                VALUES ('estoque_baixo', ?, ?)
            ''', (f'Funcionário informou que o item "{item["nome"]}" está acabando/acabou.', item_id_acabou))
 
    # Abrir armários
    for arm_id in armarios_para_abrir:
        c.execute('UPDATE armarios SET status = ? WHERE id = ?', ('aberto', arm_id))
 
    conn.commit()
    conn.close()
 
    def fechar_armarios(ids):
        time.sleep(15)
        conn2 = get_db()
        for aid in ids:
            conn2.execute('UPDATE armarios SET status = ? WHERE id = ?', ('fechado', aid))
        conn2.commit()
        conn2.close()
 
    threading.Thread(target=fechar_armarios, args=(list(armarios_para_abrir),), daemon=True).start()
 
    return jsonify({'sucesso': True, 'mensagem': 'Devolução registrada com sucesso!'})
 
# ─── ROTAS: SENSOR DE PESO ────────────────────────────────────
 
@app.route('/api/sensor/peso', methods=['POST'])
def verificar_peso():
    """
    Recebe leitura do sensor de peso e verifica se bate com o esperado.
    Chamado pelo ESP32/Arduino quando o armário fecha.
    """
    data = request.json
    armario_id = data.get('armario_id')
    peso_retirado = float(data.get('peso_retirado', 0))
    movimentacao_ids = data.get('movimentacao_ids', [])
 
    conn = get_db()
    c = conn.cursor()
 
    peso_esperado = 0
    for mov_id in movimentacao_ids:
        mov = c.execute('''
            SELECT m.quantidade, i.peso_unitario, i.nome
            FROM movimentacoes m JOIN itens i ON m.item_id = i.id
            WHERE m.id = ?
        ''', (mov_id,)).fetchone()
        if mov:
            peso_esperado += mov['quantidade'] * mov['peso_unitario']
 
    tolerancia = 0.15  # 15% de tolerância
    diferenca = abs(peso_retirado - peso_esperado)
    percentual = diferenca / peso_esperado if peso_esperado > 0 else 0
 
    alerta_gerado = False
    if percentual > tolerancia and diferenca > 50:  # mais de 50g de diferença
        # Buscar funcionário da movimentação
        if movimentacao_ids:
            mov = c.execute('SELECT funcionario_id FROM movimentacoes WHERE id = ?', (movimentacao_ids[0],)).fetchone()
            func_id = mov['funcionario_id'] if mov else None
            func = c.execute('SELECT nome, rfid FROM funcionarios WHERE id = ?', (func_id,)).fetchone() if func_id else None
 
            nome_func = func['nome'] if func else 'Desconhecido'
            rfid_func = func['rfid'] if func else 'N/A'
 
            mensagem = (f'⚠️ ALERTA DE PESO: Funcionário {nome_func} (ID: {rfid_func}) '
                       f'retirou peso diferente do informado. '
                       f'Esperado: {peso_esperado:.0f}g | Retirado: {peso_retirado:.0f}g')
 
            c.execute('''
                INSERT INTO alertas (tipo, mensagem, funcionario_id)
                VALUES ('peso_divergente', ?, ?)
            ''', (mensagem, func_id))
            alerta_gerado = True
 
    conn.commit()
    conn.close()
 
    return jsonify({
        'sucesso': True,
        'peso_esperado': peso_esperado,
        'peso_retirado': peso_retirado,
        'alerta_gerado': alerta_gerado
    })
 
# ─── ROTAS: PAINEL DO GERENTE ─────────────────────────────────
 
@app.route('/api/gerente/dashboard', methods=['GET'])
def dashboard_gerente():
    """Retorna dados consolidados para o painel do gerente."""
    conn = get_db()
    c = conn.cursor()
 
    # Totais
    total_itens = c.execute('SELECT COUNT(*) as c FROM itens WHERE ativo=1').fetchone()['c']
    itens_emprestados = c.execute('SELECT COUNT(*) as c FROM movimentacoes WHERE status="ativo"').fetchone()['c']
    alertas_nao_lidos = c.execute('SELECT COUNT(*) as c FROM alertas WHERE lido=0').fetchone()['c']
    total_funcionarios = c.execute('SELECT COUNT(*) as c FROM funcionarios WHERE autorizado=1').fetchone()['c']
 
    # Itens mais usados (últimos 30 dias)
    mais_usados = c.execute('''
        SELECT i.nome, i.categoria, COUNT(m.id) as total_usos, SUM(m.quantidade) as total_qtd
        FROM movimentacoes m JOIN itens i ON m.item_id = i.id
        WHERE m.data_hora >= datetime('now', '-30 days')
        GROUP BY i.id ORDER BY total_usos DESC LIMIT 10
    ''').fetchall()
 
    # Empréstimos por setor
    por_setor = c.execute('''
        SELECT f.setor, COUNT(m.id) as total
        FROM movimentacoes m JOIN funcionarios f ON m.funcionario_id = f.id
        WHERE m.data_hora >= datetime('now', '-30 days') AND m.status = 'ativo'
        GROUP BY f.setor ORDER BY total DESC
    ''').fetchall()
 
    # Itens com estoque baixo (< 20% do total)
    estoque_baixo = c.execute('''
        SELECT nome, categoria, quantidade_disponivel, quantidade_total
        FROM itens WHERE ativo=1
        AND CAST(quantidade_disponivel AS FLOAT)/CAST(quantidade_total AS FLOAT) < 0.2
        ORDER BY quantidade_disponivel ASC
    ''').fetchall()
 
    # Últimas movimentações
    ultimas_movs = c.execute('''
        SELECT m.id, m.tipo, m.quantidade, m.status, m.data_hora,
               f.nome as funcionario, f.setor,
               i.nome as item, i.unidade
        FROM movimentacoes m
        JOIN funcionarios f ON m.funcionario_id = f.id
        JOIN itens i ON m.item_id = i.id
        ORDER BY m.data_hora DESC LIMIT 20
    ''').fetchall()
 
    # Alertas recentes
    alertas = c.execute('''
        SELECT al.*, f.nome as funcionario_nome
        FROM alertas al
        LEFT JOIN funcionarios f ON al.funcionario_id = f.id
        ORDER BY al.data_hora DESC LIMIT 10
    ''').fetchall()
 
    # Itens por funcionário (em aberto)
    com_funcionario = c.execute('''
        SELECT f.nome, f.setor, f.rfid,
               i.nome as item, m.quantidade, m.data_hora, m.id as mov_id
        FROM movimentacoes m
        JOIN funcionarios f ON m.funcionario_id = f.id
        JOIN itens i ON m.item_id = i.id
        WHERE m.status = 'ativo'
        ORDER BY m.data_hora DESC
    ''').fetchall()
 
    conn.close()
 
    return jsonify({
        'totais': {
            'total_itens': total_itens,
            'itens_emprestados': itens_emprestados,
            'alertas_nao_lidos': alertas_nao_lidos,
            'total_funcionarios': total_funcionarios
        },
        'mais_usados': [dict(i) for i in mais_usados],
        'por_setor': [dict(i) for i in por_setor],
        'estoque_baixo': [dict(i) for i in estoque_baixo],
        'ultimas_movimentacoes': [dict(m) for m in ultimas_movs],
        'alertas': [dict(a) for a in alertas],
        'com_funcionario': [dict(i) for i in com_funcionario]
    })
 
@app.route('/api/gerente/alertas/marcar-lido', methods=['POST'])
def marcar_alertas_lidos():
    data = request.json
    ids = data.get('ids', [])
    conn = get_db()
    for aid in ids:
        conn.execute('UPDATE alertas SET lido = 1 WHERE id = ?', (aid,))
    conn.commit()
    conn.close()
    return jsonify({'sucesso': True})
 
@app.route('/api/gerente/relatorio', methods=['GET'])
def relatorio():
    """Relatório completo de movimentações com filtros."""
    data_inicio = request.args.get('inicio', '2000-01-01')
    data_fim = request.args.get('fim', '2099-12-31')
    funcionario_id = request.args.get('funcionario_id')
    categoria = request.args.get('categoria')
 
    conn = get_db()
    query = '''
        SELECT m.id, m.tipo, m.quantidade, m.status,
               m.data_hora, m.data_devolucao, m.setor_destino,
               f.nome as funcionario, f.setor, f.rfid,
               i.nome as item, i.categoria, i.unidade
        FROM movimentacoes m
        JOIN funcionarios f ON m.funcionario_id = f.id
        JOIN itens i ON m.item_id = i.id
        WHERE m.data_hora BETWEEN ? AND ?
    '''
    params = [data_inicio, data_fim + ' 23:59:59']
 
    if funcionario_id:
        query += ' AND m.funcionario_id = ?'
        params.append(funcionario_id)
    if categoria:
        query += ' AND i.categoria = ?'
        params.append(categoria)
 
    query += ' ORDER BY m.data_hora DESC'
    movs = conn.execute(query, params).fetchall()
    funcionarios = conn.execute('SELECT id, nome FROM funcionarios ORDER BY nome').fetchall()
    conn.close()
 
    return jsonify({
        'movimentacoes': [dict(m) for m in movs],
        'funcionarios': [dict(f) for f in funcionarios]
    })
 
@app.route('/api/gerente/itens', methods=['GET', 'POST', 'PUT'])
def gerenciar_itens():
    """CRUD de itens pelo gerente."""
    conn = get_db()
 
    if request.method == 'GET':
        itens = conn.execute('''
            SELECT i.*, a.codigo as armario_codigo 
            FROM itens i LEFT JOIN armarios a ON i.armario_id = a.id
            WHERE i.ativo = 1 ORDER BY i.categoria, i.nome
        ''').fetchall()
        armarios = conn.execute('SELECT * FROM armarios').fetchall()
        conn.close()
        return jsonify({
            'itens': [dict(i) for i in itens],
            'armarios': [dict(a) for a in armarios]
        })
 
    elif request.method == 'POST':
        d = request.json
        conn.execute('''
            INSERT INTO itens (nome, categoria, tipo, quantidade_total, quantidade_disponivel, unidade, armario_id, peso_unitario)
            VALUES (?,?,?,?,?,?,?,?)
        ''', (d['nome'], d['categoria'], d['tipo'], d['quantidade_total'],
              d['quantidade_total'], d.get('unidade', 'un'), d.get('armario_id'), d.get('peso_unitario', 0)))
        conn.commit()
        conn.close()
        return jsonify({'sucesso': True, 'mensagem': 'Item cadastrado!'})
 
    elif request.method == 'PUT':
        d = request.json
        conn.execute('''
            UPDATE itens SET nome=?, quantidade_total=?, quantidade_disponivel=?, unidade=?, peso_unitario=?
            WHERE id=?
        ''', (d['nome'], d['quantidade_total'], d['quantidade_disponivel'],
              d.get('unidade', 'un'), d.get('peso_unitario', 0), d['id']))
        conn.commit()
        conn.close()
        return jsonify({'sucesso': True, 'mensagem': 'Item atualizado!'})
 
# ─── SERVIR FRONTEND ──────────────────────────────────────────
 
@app.route('/')
def index():
    return send_from_directory(FRONTEND_DIR, 'index.html')
 
@app.route('/gerente')
def gerente():
    return send_from_directory(FRONTEND_DIR, 'gerente.html')
 
@app.route('/<path:path>')
def static_files(path):
    return send_from_directory(FRONTEND_DIR, path)
 
# ─── INICIALIZAÇÃO ────────────────────────────────────────────
 
if __name__ == '__main__':
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    init_db()
    print("🚀 Servidor iniciado em http://localhost:5000")
    print("📋 Painel do Gerente: http://localhost:5000/gerente")
    app.run(host='0.0.0.0', port=5000, debug=True)