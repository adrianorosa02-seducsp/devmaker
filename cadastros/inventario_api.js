/**
 * inventario_api.js
 * Camada de serviço para o módulo de Inventário, Auditoria Diária e Termos Online.
 * Suporta API FastAPI (geduc.inetz.com.br) e Modo Simulação Local (localStorage) para testes.
 */

window.InventarioConfig = {
  ESCOLA_ID: localStorage.getItem('inventario_escola_id') || 'c83b5925-3c67-43d7-8ccf-7b72ff4dd479',
  URL_BASE: 'https://geduc.inetz.com.br',
  // Client ID do Google Cloud Console (OAuth 2.0 Web)
  GOOGLE_CLIENT_ID: localStorage.getItem('inventario_google_client_id') || '444414247762-pma1jb9maunblvd2haqlqvre9qh62bmq.apps.googleusercontent.com',
  DOMINIOS_PERMITIDOS: ['prof.educacao.sp.gov.br', 'servidor.educacao.sp.gov.br']
};

window.InventarioAPI = (function () {
  const STORAGE_KEY = 'escola_futuro_inventario_db_v3';
  const MOCK_FLAG_KEY = 'inventario_modo_mock';
  const ESCOLA_STORAGE_KEY = 'inventario_escola_id';
  const ESCOLA_NOME_KEY = 'inventario_escola_nome';

  const ESCOLAS_DEMO = [
    {
      id: 'c83b5925-3c67-43d7-8ccf-7b72ff4dd479',
      nome: 'EE Antonio Reginato Prof',
      endereco: 'Rua Corifeu de Azevedo Marques, 807',
      telefone: '(14) 3425-3044',
      email: 'e043242a@educacao.sp.gov.br'
    },
    {
      id: 'afee7de7-12e8-449b-97cc-e1dd111eed3d',
      nome: 'EE Amilcare Mattei',
      endereco: 'Av. Brigadeiro Eduardo Gomes, 265',
      telefone: '(14) 3433-3518',
      email: 'e033728a@educacao.sp.gov.br'
    }
  ];

  function getEscolaAtual() {
    const id = localStorage.getItem(ESCOLA_STORAGE_KEY) || window.InventarioConfig.ESCOLA_ID;
    window.InventarioConfig.ESCOLA_ID = id;
    return id;
  }

  function setEscolaAtual(escolaId, escolaNome) {
    if (!escolaId) return;
    localStorage.setItem(ESCOLA_STORAGE_KEY, escolaId);
    window.InventarioConfig.ESCOLA_ID = escolaId;
    if (escolaNome) {
      localStorage.setItem(ESCOLA_NOME_KEY, escolaNome);
    }
  }

  function getEscolaNomeAtual() {
    const salvo = localStorage.getItem(ESCOLA_NOME_KEY);
    if (salvo) return salvo;
    const id = getEscolaAtual();
    const demo = ESCOLAS_DEMO.find(e => e.id === id);
    return demo ? demo.nome : 'Unidade Escolar';
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Padrão oficial de cabeçalho para todos os relatórios e termos do sistema.
   */
  function renderCabecalhoRelatorio({ titulo, escolaNome, protocolo = '', acaoDireitaHtml = '' } = {}) {
    const nomeEscola = escapeHtml(escolaNome || getEscolaNomeAtual());
    const tituloSeguro = escapeHtml(titulo || 'Relatório');
    const protocoloSeguro = protocolo ? `<div style="font-weight:700; color:#2563eb; font-size:0.95rem;">${escapeHtml(protocolo)}</div>` : '';
    const emitidoEm = new Date().toLocaleString('pt-BR');

    return `
      <div class="relatorio-header-padrao" style="display:flex; justify-content:space-between; align-items:flex-start; gap:16px; border-bottom:2px solid #e2e8f0; padding-bottom:14px; margin-bottom:20px;">
        <div>
          <div style="font-size:0.78rem; color:#64748b; text-transform:uppercase; font-weight:700; letter-spacing:0.04em;">
            ESCOLA DO FUTURO &bull; SEDUC SP
          </div>
          <div style="font-size:1rem; color:#334155; font-weight:600; margin-top:2px;">
            ${nomeEscola}
          </div>
          <h2 style="margin:4px 0 0 0; font-size:1.35rem; color:#0f172a; line-height:1.25;">
            ${tituloSeguro}
          </h2>
        </div>
        <div style="text-align:right; flex-shrink:0;">
          ${protocoloSeguro}
          <div style="font-size:0.75rem; color:#64748b; margin-top:2px;">Emitido em ${emitidoEm}</div>
          ${acaoDireitaHtml}
        </div>
      </div>
    `;
  }

  async function listarEscolas() {
    if (!isMockMode()) {
      return requestAPI('/escolas/');
    }
    return ESCOLAS_DEMO;
  }

  // Conecta na API FastAPI (geduc.inetz.com.br) por padrão; pode ser alternado para Simulação Local na UI
  function isMockMode() {
    return localStorage.getItem(MOCK_FLAG_KEY) === 'true';
  }

  function setMockMode(enabled) {
    localStorage.setItem(MOCK_FLAG_KEY, enabled ? 'true' : 'false');
  }

  function gerarId(prefixo = 'id') {
    return `${prefixo}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function gerarProtocolo(prefixo) {
    const ano = new Date().getFullYear();
    const num = Math.floor(1000 + Math.random() * 9000);
    return `${prefixo}-${ano}-${num}`;
  }

  async function sha256(texto) {
    if (window.crypto && window.crypto.subtle) {
      const data = new TextEncoder().encode(texto);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return 'sha256_simulado_' + btoa(unescape(encodeURIComponent(texto))).slice(0, 24);
  }

  // Seed inicial baseado em inventario/equipamentos.md
  function getSeedDB() {
    const sns = [
      ['5A526QK3J', '01'], ['5A527039Z', '02'], ['5A526VP0I', '03'],
      ['5A527056Q', '04'], ['5A526M10R', '05'], ['5A526M190', '06'],
      ['5A526V19R', '07'], ['5A526M400', '08'], ['5A526M396', '09'],
      ['5A527094S', '10'], ['5A527053B', '11'], ['5A526M94Z', '12'],
      ['5A526VL1B', '13'], ['5A527038U', '14'], ['5A526M24E', '15']
    ];

    const equipamentos = sns.map(([sn, numero], idx) => ({
      id: `eq_${sn}`,
      escola_id: 'c83b5925-3c67-43d7-8ccf-7b72ff4dd479',
      sn,
      numero,
      tipo: 'Notebook Positivo',
      nota_fiscal: 'NF-2025-001',
      curso: 'Desenvolvimento de Sistemas',
      local: idx === 14 ? 'Sala de OT / Diretoria' : 'Laboratório Maker',
      local_padrao: 'Laboratório Maker',
      alunos_responsaveis: idx === 0 ? {
        manha: { ra: '109876543-SP', nome: 'Ana Clara Souza', turma: '2ºA' },
        tarde: { ra: '108765432-SP', nome: 'Lucas Oliveira', turma: '1ºB' },
        noite: null
      } : idx === 1 ? {
        manha: { ra: '107654321-SP', nome: 'Mariana Costa', turma: '2ºA' },
        tarde: null,
        noite: null
      } : { manha: null, tarde: null, noite: null },
      user_auditor: 'Adriano Justino Rosa',
      auditar_diario: true,
      status: idx === 14 ? 'emprestado' : 'disponivel'
    }));

    // Seed mínimo para a segunda escola (EE Amilcare Mattei)
    equipamentos.push({
      id: 'eq_AMILCARE_01',
      escola_id: 'afee7de7-12e8-449b-97cc-e1dd111eed3d',
      sn: '5B999AMIL01',
      numero: '01',
      tipo: 'Notebook Positivo',
      nota_fiscal: 'NF-2026-010',
      curso: 'Desenvolvimento de Sistemas',
      local: 'Laboratório de Informática',
      local_padrao: 'Laboratório de Informática',
      alunos_responsaveis: {
        manha: { ra: '110223344-SP', nome: 'Pedro Henrique', turma: '1ºA' },
        tarde: null,
        noite: null
      },
      user_auditor: 'Adriano Justino Rosa',
      auditar_diario: true,
      status: 'disponivel'
    });

    const amanha = new Date(Date.now() + 86400000).toISOString().slice(0, 16);
    const hoje = new Date().toISOString().slice(0, 16);

    const termos = [
      {
        id: 'term_demo_1',
        escola_id: window.InventarioConfig.ESCOLA_ID,
        protocolo: 'TERM-2026-1001',
        token_assinatura: 'demo-ot-2026',
        finalidade: 'OT',
        descricao_uso: 'Orientação Técnica - Formação Docente',
        local_destino: 'Sala de OT / Diretoria',
        responsavel_nome: 'Prof. Carlos Eduardo',
        responsavel_email: 'carlos.eduardo@prof.educacao.sp.gov.br',
        data_retirada: hoje,
        data_prevista_devolucao: amanha,
        status_termo: 'ativo',
        assinatura_email: 'carlos.eduardo@prof.educacao.sp.gov.br',
        assinatura_nome: 'Prof. Carlos Eduardo',
        assinatura_data: new Date().toISOString(),
        termo_hash_sha256: 'demo_hash_9f86d081884c7d659a2feaa0c55ad015',
        itens: [
          {
            equipamento_id: 'eq_5A526M24E',
            sn: '5A526M24E',
            numero: '15',
            tipo: 'Notebook Positivo',
            local_padrao: 'Laboratório Maker',
            devolvido: false,
            data_devolucao: null
          }
        ]
      }
    ];

    return {
      equipamentos,
      termos,
      auditorias: [],
      ocorrencias: []
    };
  }

  function loadDB() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = getSeedDB();
      saveDB(seed);
      return seed;
    }
    try {
      return JSON.parse(raw);
    } catch {
      const seed = getSeedDB();
      saveDB(seed);
      return seed;
    }
  }

  function saveDB(db) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  async function requestAPI(path, options = {}) {
    const url = `${window.InventarioConfig.URL_BASE}${path}`;
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(text || `Erro HTTP ${res.status}`);
    }
    return res.json();
  }

  // =========================================================================
  // EQUIPAMENTOS
  // =========================================================================
  async function listarEquipamentos(filtros = {}) {
    const escolaId = filtros.escola_id || getEscolaAtual();
    if (!isMockMode()) {
      const params = new URLSearchParams({ escola_id: escolaId });
      Object.entries(filtros).forEach(([k, v]) => {
        if (k !== 'escola_id' && v !== undefined && v !== null && v !== '') {
          params.set(k, String(v));
        }
      });
      return requestAPI(`/inventario/equipamentos?${params.toString()}`);
    }
    const db = loadDB();
    return db.equipamentos.filter(eq => {
      if (eq.escola_id !== escolaId) return false;
      if (filtros.local && eq.local_padrao !== filtros.local) return false;
      if (filtros.tipo && eq.tipo !== filtros.tipo) return false;
      if (filtros.auditar_diario !== undefined && eq.auditar_diario !== filtros.auditar_diario) return false;
      if (filtros.status && eq.status !== filtros.status) return false;
      return true;
    });
  }

  async function salvarEquipamento(dados) {
    const escolaId = dados.escola_id || getEscolaAtual();
    if (!isMockMode()) {
      const method = dados.id ? 'PUT' : 'POST';
      const path = dados.id ? `/inventario/equipamentos/${dados.id}` : '/inventario/equipamentos';
      return requestAPI(path, { method, body: JSON.stringify({ ...dados, escola_id: escolaId }) });
    }
    const db = loadDB();
    const auditar = dados.auditar_diario === true || String(dados.auditar_diario).toUpperCase() === 'S';
    if (dados.id) {
      const idx = db.equipamentos.findIndex(e => e.id === dados.id);
      if (idx === -1) throw new Error('Equipamento não encontrado.');
      db.equipamentos[idx] = { ...db.equipamentos[idx], ...dados, auditar_diario: auditar };
      saveDB(db);
      return db.equipamentos[idx];
    }
    if (db.equipamentos.some(e => e.escola_id === escolaId && e.sn.toUpperCase() === dados.sn.trim().toUpperCase())) {
      throw new Error(`Já existe um equipamento com o SN ${dados.sn} nesta escola.`);
    }
    const novo = {
      id: gerarId('eq'),
      escola_id: escolaId,
      sn: dados.sn.trim().toUpperCase(),
      numero: (dados.numero || '').trim(),
      tipo: (dados.tipo || '').trim(),
      nota_fiscal: (dados.nota_fiscal || '').trim(),
      curso: (dados.curso || '').trim(),
      local: (dados.local || dados.local_padrao || '').trim(),
      local_padrao: (dados.local_padrao || '').trim(),
      alunos_responsaveis: dados.alunos_responsaveis || { manha: null, tarde: null, noite: null },
      user_auditor: (dados.user_auditor || '').trim(),
      auditar_diario: auditar,
      status: dados.status || 'disponivel'
    };
    db.equipamentos.push(novo);
    saveDB(db);
    return novo;
  }

  async function importarEquipamentosLote(lista) {
    const escolaId = getEscolaAtual();
    if (!isMockMode()) {
      return requestAPI('/inventario/equipamentos/importar', {
        method: 'POST',
        body: JSON.stringify({ escola_id: escolaId, equipamentos: lista })
      });
    }
    const db = loadDB();
    let inseridos = 0;
    let atualizados = 0;
    lista.forEach(item => {
      const sn = (item.sn || '').trim().toUpperCase();
      if (!sn) return;
      const auditar = item.auditar_diario === true || ['S', 'SIM', 'TRUE', '1'].includes(String(item.auditar_diario || '').trim().toUpperCase());
      const existente = db.equipamentos.find(e => e.escola_id === escolaId && e.sn.toUpperCase() === sn);
      if (existente) {
        Object.assign(existente, item, { sn, auditar_diario: auditar });
        atualizados++;
      } else {
        db.equipamentos.push({
          id: gerarId('eq'),
          escola_id: escolaId,
          sn,
          numero: item.numero || '',
          tipo: item.tipo || 'Equipamento',
          nota_fiscal: item.nota_fiscal || '',
          curso: item.curso || '',
          local: item.local || item.local_padrao || '',
          local_padrao: item.local_padrao || item.local || '',
          alunos_responsaveis: item.alunos_responsaveis || { manha: null, tarde: null, noite: null },
          user_auditor: item.user_auditor || '',
          auditar_diario: auditar,
          status: 'disponivel'
        });
        inseridos++;
      }
    });
    saveDB(db);
    return { inseridos, atualizados };
  }

  async function excluirEquipamento(id) {
    if (!isMockMode()) {
      return requestAPI(`/inventario/equipamentos/${id}`, { method: 'DELETE' });
    }
    const db = loadDB();
    const antes = db.equipamentos.length;
    db.equipamentos = db.equipamentos.filter(e => e.id !== id);
    if (db.equipamentos.length === antes) throw new Error('Equipamento não encontrado.');
    saveDB(db);
    return { excluidos: 1 };
  }

  async function excluirEquipamentosLote(ids) {
    if (!ids || ids.length === 0) return { excluidos: 0 };
    if (!isMockMode()) {
      return requestAPI('/inventario/equipamentos/excluir-lote', {
        method: 'POST',
        body: JSON.stringify({ escola_id: getEscolaAtual(), ids })
      });
    }
    const db = loadDB();
    const setIds = new Set(ids);
    const antes = db.equipamentos.length;
    db.equipamentos = db.equipamentos.filter(e => !setIds.has(e.id));
    saveDB(db);
    return { excluidos: antes - db.equipamentos.length };
  }

  // =========================================================================
  // AUDITORIA DIÁRIA
  // =========================================================================
  async function iniciarAuditoria({ local, tipo, auditor_nome, auditor_email, escola_id }) {
    const escolaId = escola_id || getEscolaAtual();
    if (!isMockMode()) {
      return requestAPI('/inventario/auditorias/iniciar', {
        method: 'POST',
        body: JSON.stringify({ escola_id: escolaId, local, tipo, auditor_nome, auditor_email })
      });
    }
    const db = loadDB();
    const candidatos = db.equipamentos.filter(eq => {
      if (eq.escola_id !== escolaId) return false;
      if (!eq.auditar_diario) return false;
      if (local && eq.local_padrao !== local) return false;
      if (tipo && eq.tipo !== tipo) return false;
      return true;
    });

    const pendentes = [];
    const emprestados = [];

    candidatos.forEach(eq => {
      // Busca termo ativo contendo este equipamento
      const termoAtivo = db.termos.find(t =>
        t.escola_id === escolaId &&
        (t.status_termo === 'ativo' || t.status_termo === 'devolvido_parcial') &&
        t.itens.some(i => i.equipamento_id === eq.id && !i.devolvido)
      );

      if (termoAtivo || eq.status === 'emprestado') {
        emprestados.push({
          ...eq,
          alocacao: termoAtivo ? {
            protocolo: termoAtivo.protocolo,
            finalidade: termoAtivo.finalidade,
            responsavel_nome: termoAtivo.responsavel_nome,
            local_destino: termoAtivo.local_destino,
            data_prevista_devolucao: termoAtivo.data_prevista_devolucao
          } : {
            protocolo: 'SEM-TERMO',
            finalidade: 'Uso Externo',
            responsavel_nome: 'Não informado',
            local_destino: eq.local,
            data_prevista_devolucao: null
          }
        });
      } else {
        pendentes.push({ ...eq, conferido: false });
      }
    });

    const auditoria = {
      id: gerarId('aud'),
      escola_id: escolaId,
      data_auditoria: new Date().toISOString(),
      auditor_nome: auditor_nome || 'Auditor',
      auditor_email: auditor_email || '',
      filtro_local: local || 'Todos',
      filtro_tipo: tipo || 'Todos',
      status: 'em_andamento',
      pendentes_ids: pendentes.map(p => p.id),
      conferidos_ids: [],
      emprestados_ids: emprestados.map(e => e.id)
    };

    db.auditorias.push(auditoria);
    saveDB(db);

    return {
      auditoria_id: auditoria.id,
      escola_id: escolaId,
      pendentes,
      emprestados,
      total_esperado_fisico: pendentes.length,
      total_emprestados: emprestados.length
    };
  }

  async function conferirItemAuditoria(auditoriaId, codigoLido) {
    if (!isMockMode()) {
      return requestAPI(`/inventario/auditorias/${auditoriaId}/conferir`, {
        method: 'POST',
        body: JSON.stringify({ codigo: codigoLido })
      });
    }
    const db = loadDB();
    const aud = db.auditorias.find(a => a.id === auditoriaId);
    if (!aud) throw new Error('Auditoria não encontrada.');

    const termo = (codigoLido || '').trim().toUpperCase();
    const eq = db.equipamentos.find(e =>
      e.escola_id === aud.escola_id &&
      (e.sn.toUpperCase() === termo || e.numero.toUpperCase() === termo)
    );

    if (!eq) {
      throw new Error(`Código "${codigoLido}" não encontrado no inventário desta escola.`);
    }

    if (aud.conferidos_ids.includes(eq.id)) {
      return { status: 'ja_conferido', equipamento: eq, mensagem: `Item ${eq.numero || eq.sn} já foi bipado nesta auditoria.` };
    }

    if (aud.emprestados_ids.includes(eq.id)) {
      const termoAtivo = db.termos.find(t =>
        t.escola_id === aud.escola_id &&
        (t.status_termo === 'ativo' || t.status_termo === 'devolvido_parcial') &&
        t.itens.some(i => i.equipamento_id === eq.id && !i.devolvido)
      );
      const respNome = termoAtivo ? termoAtivo.responsavel_nome : 'Responsável não identificado';

      // Evita duplicar ocorrência para o mesmo equipamento na mesma auditoria
      const jaGerou = db.ocorrencias.some(o =>
        o.auditoria_id === aud.id &&
        o.tipo_ocorrencia === 'devolucao_sem_baixa' &&
        o.equipamentos_ausentes.some(x => x.id === eq.id)
      );

      let ocorrenciaGerada = null;
      if (!jaGerou) {
        ocorrenciaGerada = {
          id: gerarId('oco'),
          escola_id: aud.escola_id,
          auditoria_id: aud.id,
          protocolo: gerarProtocolo('OCOR'),
          tipo_ocorrencia: 'devolucao_sem_baixa',
          data_ocorrencia: new Date().toISOString(),
          auditor_nome: aud.auditor_nome,
          local_auditado: aud.filtro_local,
          tipo_auditado: aud.filtro_tipo,
          observacao: `Equipamento bipado na escola constando como emprestado para ${respNome} (${termoAtivo ? termoAtivo.protocolo : 'sem termo'}). Possível devolução sem notificação ao responsável.`,
          equipamentos_ausentes: [{ id: eq.id, sn: eq.sn, numero: eq.numero, tipo: eq.tipo, local_padrao: eq.local_padrao }],
          status: 'aberto',
          numero_bo: '',
          numero_patrimonio: eq.numero || '',
          resolucao_tipo: '',
          resolucao_observacao: '',
          resolvido_por: '',
          resolvido_em: null
        };
        db.ocorrencias.unshift(ocorrenciaGerada);
        saveDB(db);
      }

      return {
        status: 'emprestado',
        equipamento: eq,
        responsavel_nome: respNome,
        ocorrencia: ocorrenciaGerada,
        mensagem: `Consta como emprestado para ${respNome}. Ocorrência registrada (devolução sem notificar o responsável).`
      };
    }

    if (!aud.pendentes_ids.includes(eq.id)) {
      throw new Error(`Equipamento ${eq.numero || eq.sn} (${eq.local_padrao}) não pertence à lista desta auditoria.`);
    }

    aud.pendentes_ids = aud.pendentes_ids.filter(id => id !== eq.id);
    aud.conferidos_ids.push(eq.id);
    eq.user_auditor = aud.auditor_nome;
    saveDB(db);

    return {
      status: 'ok',
      equipamento: eq,
      restantes: aud.pendentes_ids.length
    };
  }

  async function finalizarAuditoria(auditoriaId, observacaoOcorrencia = '') {
    if (!isMockMode()) {
      return requestAPI(`/inventario/auditorias/${auditoriaId}/finalizar`, {
        method: 'POST',
        body: JSON.stringify({ observacao_ocorrencia: observacaoOcorrencia })
      });
    }
    const db = loadDB();
    const aud = db.auditorias.find(a => a.id === auditoriaId);
    if (!aud) throw new Error('Auditoria não encontrada.');

    const ausentes = db.equipamentos.filter(e => aud.pendentes_ids.includes(e.id));
    aud.finalizada_em = new Date().toISOString();

    if (ausentes.length === 0) {
      aud.status = 'concluida_ok';
      saveDB(db);
      return { status: 'concluida_ok', ocorrencia: null };
    }

    aud.status = 'concluida_com_ocorrencia';
    const ocorrencia = {
      id: gerarId('oco'),
      escola_id: aud.escola_id,
      auditoria_id: aud.id,
      protocolo: gerarProtocolo('OCOR'),
      tipo_ocorrencia: 'ausencia_auditoria',
      data_ocorrencia: new Date().toISOString(),
      auditor_nome: aud.auditor_nome,
      local_auditado: aud.filtro_local,
      tipo_auditado: aud.filtro_tipo,
      observacao: observacaoOcorrencia || 'Equipamentos não localizados durante a auditoria diária.',
      equipamentos_ausentes: ausentes.map(e => ({ id: e.id, sn: e.sn, numero: e.numero, tipo: e.tipo, local_padrao: e.local_padrao })),
      status: 'aberto',
      numero_bo: '',
      numero_patrimonio: '',
      resolucao_tipo: '',
      resolucao_observacao: '',
      resolvido_por: '',
      resolvido_em: null
    };

    db.ocorrencias.unshift(ocorrencia);
    saveDB(db);
    return { status: 'concluida_com_ocorrencia', ocorrencia };
  }

  async function listarOcorrencias() {
    const escolaId = getEscolaAtual();
    if (!isMockMode()) {
      return requestAPI(`/inventario/ocorrencias?escola_id=${escolaId}`);
    }
    return loadDB().ocorrencias.filter(o => o.escola_id === escolaId);
  }

  async function atualizarOcorrencia(ocorrenciaId, dados) {
    if (!isMockMode()) {
      return requestAPI(`/inventario/ocorrencias/${ocorrenciaId}`, {
        method: 'PUT',
        body: JSON.stringify(dados)
      });
    }
    const db = loadDB();
    const idx = db.ocorrencias.findIndex(o => o.id === ocorrenciaId);
    if (idx === -1) throw new Error('Ocorrência não encontrada.');

    const atual = db.ocorrencias[idx];
    const atualizado = {
      ...atual,
      status: dados.status || atual.status,
      numero_bo: dados.numero_bo !== undefined ? dados.numero_bo.trim() : (atual.numero_bo || ''),
      numero_patrimonio: dados.numero_patrimonio !== undefined ? dados.numero_patrimonio.trim() : (atual.numero_patrimonio || ''),
      resolucao_tipo: dados.resolucao_tipo !== undefined ? dados.resolucao_tipo : (atual.resolucao_tipo || ''),
      resolucao_observacao: dados.resolucao_observacao !== undefined ? dados.resolucao_observacao.trim() : (atual.resolucao_observacao || ''),
      resolvido_por: dados.resolvido_por !== undefined ? dados.resolvido_por.trim() : (atual.resolvido_por || ''),
      resolvido_em: dados.status === 'resolvido' ? (atual.resolvido_em || new Date().toISOString()) : atual.resolvido_em
    };
    db.ocorrencias[idx] = atualizado;
    saveDB(db);
    return atualizado;
  }

  // =========================================================================
  // SOLICITAÇÕES, EMPRÉSTIMOS E TERMOS ONLINE
  // =========================================================================
  async function listarTermos() {
    const escolaId = getEscolaAtual();
    if (!isMockMode()) {
      return requestAPI(`/inventario/termos?escola_id=${escolaId}`);
    }
    return loadDB().termos.filter(t => t.escola_id === escolaId);
  }

  async function criarTermo(dados) {
    const escolaId = dados.escola_id || getEscolaAtual();
    if (!isMockMode()) {
      return requestAPI('/inventario/termos', {
        method: 'POST',
        body: JSON.stringify({ ...dados, escola_id: escolaId })
      });
    }
    const db = loadDB();
    const selecionados = db.equipamentos.filter(e => e.escola_id === escolaId && dados.equipamento_ids.includes(e.id));
    if (selecionados.length === 0) throw new Error('Selecione ao menos um equipamento desta escola.');

    const token = 'tk_' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
    const novoTermo = {
      id: gerarId('term'),
      escola_id: escolaId,
      protocolo: gerarProtocolo('TERM'),
      token_assinatura: token,
      finalidade: dados.finalidade,
      descricao_uso: dados.descricao_uso || '',
      local_destino: dados.local_destino,
      responsavel_nome: dados.responsavel_nome,
      responsavel_email: dados.responsavel_email,
      data_retirada: dados.data_retirada || new Date().toISOString().slice(0, 16),
      data_prevista_devolucao: dados.data_prevista_devolucao,
      status_termo: 'aguardando_assinatura',
      assinatura_email: null,
      assinatura_nome: null,
      assinatura_data: null,
      termo_hash_sha256: null,
      itens: selecionados.map(eq => ({
        equipamento_id: eq.id,
        sn: eq.sn,
        numero: eq.numero,
        tipo: eq.tipo,
        local_padrao: eq.local_padrao,
        devolvido: false,
        data_devolucao: null
      }))
    };

    db.termos.unshift(novoTermo);
    saveDB(db);
    return novoTermo;
  }

  async function obterTermoPublico(token) {
    if (!isMockMode()) {
      return requestAPI(`/inventario/termos/publico/${encodeURIComponent(token)}`);
    }
    const db = loadDB();
    const termo = db.termos.find(t => t.token_assinatura === token);
    if (!termo) throw new Error('Termo não encontrado ou link inválido.');
    return termo;
  }

  async function reenviarEmailTermo(termoId) {
    if (!isMockMode()) {
      return requestAPI(`/inventario/termos/${termoId}/reenviar-email`, {
        method: 'POST'
      });
    }
    return {
      enviado: false,
      mensagem: 'Modo simulação local: o disparo SMTP funciona apenas conectado à API de produção.'
    };
  }

  async function assinarTermoGoogle(token, { id_token, email, nome, sub }) {
    const emailLower = (email || '').trim().toLowerCase();
    const dominio = emailLower.split('@')[1] || '';
    const permitido = window.InventarioConfig.DOMINIOS_PERMITIDOS.includes(dominio);

    if (!permitido) {
      throw new Error(`Domínio "@${dominio}" não autorizado. Utilize uma conta @prof.educacao.sp.gov.br ou @servidor.educacao.sp.gov.br.`);
    }

    if (!isMockMode()) {
      return requestAPI(`/inventario/termos/publico/${encodeURIComponent(token)}/assinar-google`, {
        method: 'POST',
        body: JSON.stringify({ id_token })
      });
    }

    const db = loadDB();
    const termo = db.termos.find(t => t.token_assinatura === token);
    if (!termo) throw new Error('Termo não encontrado.');
    if (termo.status_termo !== 'aguardando_assinatura') {
      throw new Error('Este termo já foi assinado anteriormente.');
    }

    const payloadHash = JSON.stringify({
      protocolo: termo.protocolo,
      responsavel: termo.responsavel_nome,
      email: emailLower,
      itens: termo.itens.map(i => i.sn),
      timestamp: new Date().toISOString()
    });

    termo.status_termo = 'ativo';
    termo.assinatura_email = emailLower;
    termo.assinatura_nome = nome || termo.responsavel_nome;
    termo.assinatura_google_sub = sub || 'google_oauth_sub';
    termo.assinatura_data = new Date().toISOString();
    termo.termo_hash_sha256 = await sha256(payloadHash);

    // Atualiza status e localização dos equipamentos
    termo.itens.forEach(item => {
      const eq = db.equipamentos.find(e => e.id === item.equipamento_id);
      if (eq) {
        eq.status = 'emprestado';
        eq.local = termo.local_destino;
      }
    });

    saveDB(db);
    return termo;
  }

  async function devolverItensTermo(termoId, equipamentoIds, observacao = '') {
    if (!isMockMode()) {
      return requestAPI(`/inventario/termos/${termoId}/devolver`, {
        method: 'POST',
        body: JSON.stringify({ equipamento_ids: equipamentoIds, observacao })
      });
    }
    const db = loadDB();
    const termo = db.termos.find(t => t.id === termoId);
    if (!termo) throw new Error('Termo não encontrado.');

    const agora = new Date().toISOString();
    termo.itens.forEach(item => {
      if (equipamentoIds.includes(item.equipamento_id) && !item.devolvido) {
        item.devolvido = true;
        item.data_devolucao = agora;
        item.observacao_devolucao = observacao;

        const eq = db.equipamentos.find(e => e.id === item.equipamento_id);
        if (eq) {
          eq.status = 'disponivel';
          eq.local = eq.local_padrao;
        }
      }
    });

    const todosDevolvidos = termo.itens.every(i => i.devolvido);
    termo.status_termo = todosDevolvidos ? 'devolvido' : 'devolvido_parcial';
    saveDB(db);
    return termo;
  }

  function resetarDemoDB() {
    localStorage.removeItem(STORAGE_KEY);
    return loadDB();
  }

  return {
    isMockMode,
    setMockMode,
    listarEscolas,
    getEscolaAtual,
    setEscolaAtual,
    getEscolaNomeAtual,
    renderCabecalhoRelatorio,
    listarEquipamentos,
    salvarEquipamento,
    importarEquipamentosLote,
    excluirEquipamento,
    excluirEquipamentosLote,
    iniciarAuditoria,
    conferirItemAuditoria,
    finalizarAuditoria,
    listarOcorrencias,
    atualizarOcorrencia,
    listarTermos,
    criarTermo,
    obterTermoPublico,
    reenviarEmailTermo,
    assinarTermoGoogle,
    devolverItensTermo,
    resetarDemoDB
  };
})();
