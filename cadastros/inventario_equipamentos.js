/**
 * inventario_equipamentos.js
 * Controle de Cadastro, Importação em Lote e Geração de Etiquetas QR Code.
 */
(function () {
  const api = window.InventarioAPI;
  if (!api) return;

  let todosEquipamentos = [];
  let filtrados = [];
  let selecionadosEq = new Set();

  const elTbody = document.getElementById('tabelaEquipamentosBody');
  const elChkTodos = document.getElementById('chkSelecionarTodosEq');
  const elBtnExcluirLote = document.getElementById('btnExcluirSelecionados');
  const elCountSel = document.getElementById('countSelecionadosEq');
  const elFiltroBusca = document.getElementById('filtroBusca');
  const elFiltroLocal = document.getElementById('filtroLocal');
  const elFiltroAuditar = document.getElementById('filtroAuditar');
  const elFiltroStatus = document.getElementById('filtroStatus');
  const elBtnToggleMock = document.getElementById('btnToggleMock');

  const eqModal = document.getElementById('eqModal');
  const importModal = document.getElementById('importModal');
  const qrPrintModal = document.getElementById('qrPrintModal');

  function mostrarMsg(tipo, titulo, msg) {
    if (window.EscolaDoFuturo && EscolaDoFuturo.mostrarAlerta) {
      EscolaDoFuturo.mostrarAlerta('eqAlertContainer', tipo, titulo, msg);
    } else {
      alert(`${titulo}: ${msg}`);
    }
  }

  function atualizarBotaoModo() {
    const mock = api.isMockMode();
    elBtnToggleMock.innerHTML = mock
      ? '<i class="fa-solid fa-flask"></i> Modo: Simulação Local'
      : '<i class="fa-solid fa-cloud"></i> Modo: API Produção';
  }

  function onEscolaAlterada() {
    carregarEquipamentos();
  }
  window.addEventListener('escolaAlterada', onEscolaAlterada);

  elBtnToggleMock.addEventListener('click', () => {
    api.setMockMode(!api.isMockMode());
    atualizarBotaoModo();
    carregarEquipamentos();
  });

  async function carregarEquipamentos() {
    try {
      todosEquipamentos = await api.listarEquipamentos();
      popularFiltroLocais();
      atualizarKPIs();
      aplicarFiltros();
    } catch (err) {
      mostrarMsg('error', 'Erro ao carregar', err.message);
    }
  }

  function popularFiltroLocais() {
    const valorAtual = elFiltroLocal.value;
    const locais = [...new Set(todosEquipamentos.map(e => e.local_padrao).filter(Boolean))].sort();
    elFiltroLocal.innerHTML = '<option value="">Todos os Locais Padrão</option>' +
      locais.map(l => `<option value="${l}">${l}</option>`).join('');
    elFiltroLocal.value = valorAtual;
  }

  function atualizarKPIs() {
    document.getElementById('kpiTotal').textContent = todosEquipamentos.length;
    document.getElementById('kpiAuditar').textContent = todosEquipamentos.filter(e => e.auditar_diario).length;
    document.getElementById('kpiDisponiveis').textContent = todosEquipamentos.filter(e => e.status === 'disponivel').length;
    document.getElementById('kpiEmprestados').textContent = todosEquipamentos.filter(e => e.status === 'emprestado').length;
  }

  function formatarAlunosTexto(alunos) {
    if (!alunos) return '';
    return ['manha', 'tarde', 'noite']
      .filter(t => alunos[t] && (alunos[t].ra || alunos[t].nome))
      .map(t => `${t} ${alunos[t].ra || ''} ${alunos[t].nome || ''}`)
      .join(' ');
  }

  function formatarAlunosBadges(alunos) {
    if (!alunos) return '<span style="color:#94a3b8;">-</span>';
    const labels = { manha: 'M', tarde: 'T', noite: 'N' };
    const badges = ['manha', 'tarde', 'noite']
      .filter(t => alunos[t] && (alunos[t].ra || alunos[t].nome))
      .map(t => {
        const a = alunos[t];
        const txt = a.nome ? `${a.nome}${a.ra ? ` (${a.ra})` : ''}` : `RA ${a.ra}`;
        return `<div style="font-size:0.78rem; margin-bottom:2px;"><span class="inv-badge muted" style="padding:1px 6px;">${labels[t]}</span> ${txt}</div>`;
      });
    return badges.length > 0 ? badges.join('') : '<span style="color:#94a3b8;">-</span>';
  }

  function aplicarFiltros() {
    const busca = elFiltroBusca.value.trim().toLowerCase();
    const local = elFiltroLocal.value;
    const auditar = elFiltroAuditar.value;
    const status = elFiltroStatus.value;

    filtrados = todosEquipamentos.filter(eq => {
      if (busca) {
        const alvo = `${eq.sn} ${eq.numero} ${eq.tipo} ${eq.local_padrao} ${formatarAlunosTexto(eq.alunos_responsaveis)}`.toLowerCase();
        if (!alvo.includes(busca)) return false;
      }
      if (local && eq.local_padrao !== local) return false;
      if (auditar !== '' && String(eq.auditar_diario) !== auditar) return false;
      if (status && eq.status !== status) return false;
      return true;
    });

    renderizarTabela();
  }

  function atualizarBotaoExcluirLote() {
    elCountSel.textContent = selecionadosEq.size;
    elBtnExcluirLote.style.display = selecionadosEq.size > 0 ? 'inline-flex' : 'none';
  }

  function renderizarTabela() {
    if (filtrados.length === 0) {
      elTbody.innerHTML = '<tr><td colspan="10" style="text-align:center; color:#64748b;">Nenhum equipamento encontrado.</td></tr>';
      if (elChkTodos) elChkTodos.checked = false;
      return;
    }

    elTbody.innerHTML = filtrados.map(eq => {
      const badgeStatus = eq.status === 'disponivel'
        ? '<span class="inv-badge ok"><i class="fa-solid fa-check"></i> Disponível</span>'
        : eq.status === 'emprestado'
          ? '<span class="inv-badge warn"><i class="fa-solid fa-right-left"></i> Emprestado</span>'
          : '<span class="inv-badge muted"><i class="fa-solid fa-wrench"></i> Manutenção</span>';

      const badgeAud = eq.auditar_diario
        ? '<span class="inv-badge info">Sim (Diário)</span>'
        : '<span class="inv-badge muted">Não</span>';

      const checked = selecionadosEq.has(eq.id) ? 'checked' : '';

      return `
        <tr>
          <td><input type="checkbox" class="chk-eq-row" data-id="${eq.id}" ${checked}></td>
          <td><strong>${eq.numero || '-'}</strong></td>
          <td><code>${eq.sn}</code></td>
          <td>${eq.tipo}</td>
          <td>${eq.local_padrao || '-'}</td>
          <td>${formatarAlunosBadges(eq.alunos_responsaveis)}</td>
          <td>${eq.local || '-'}</td>
          <td>${badgeAud}</td>
          <td>${badgeStatus}</td>
          <td>
            <button class="inv-btn inv-btn-secondary inv-btn-sm btn-editar-eq" data-id="${eq.id}" title="Editar">
              <i class="fa-solid fa-pen"></i>
            </button>
            <button class="inv-btn inv-btn-secondary inv-btn-sm btn-qr-eq" data-id="${eq.id}" title="Ver QR Code">
              <i class="fa-solid fa-qrcode"></i>
            </button>
            <button class="inv-btn inv-btn-danger inv-btn-sm btn-excluir-eq" data-id="${eq.id}" data-sn="${eq.sn}" title="Excluir">
              <i class="fa-solid fa-trash"></i>
            </button>
          </td>
        </tr>
      `;
    }).join('');

    if (elChkTodos) {
      elChkTodos.checked = filtrados.length > 0 && filtrados.every(eq => selecionadosEq.has(eq.id));
    }

    elTbody.querySelectorAll('.chk-eq-row').forEach(chk => {
      chk.addEventListener('change', () => {
        if (chk.checked) selecionadosEq.add(chk.dataset.id);
        else selecionadosEq.delete(chk.dataset.id);
        if (elChkTodos) {
          elChkTodos.checked = filtrados.length > 0 && filtrados.every(eq => selecionadosEq.has(eq.id));
        }
        atualizarBotaoExcluirLote();
      });
    });

    elTbody.querySelectorAll('.btn-editar-eq').forEach(btn => {
      btn.addEventListener('click', () => abrirModalEquipamento(btn.dataset.id));
    });
    elTbody.querySelectorAll('.btn-qr-eq').forEach(btn => {
      btn.addEventListener('click', () => {
        const eq = todosEquipamentos.find(e => e.id === btn.dataset.id);
        if (eq) abrirModalQR([eq]);
      });
    });
    elTbody.querySelectorAll('.btn-excluir-eq').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!confirm(`Deseja realmente excluir o equipamento ${btn.dataset.sn}?`)) return;
        try {
          await api.excluirEquipamento(btn.dataset.id);
          selecionadosEq.delete(btn.dataset.id);
          atualizarBotaoExcluirLote();
          mostrarMsg('success', 'Excluído', `Equipamento ${btn.dataset.sn} removido do inventário.`);
          await carregarEquipamentos();
        } catch (err) {
          mostrarMsg('error', 'Erro ao excluir', err.message);
        }
      });
    });
  }

  function abrirModalEquipamento(id = null) {
    const form = document.getElementById('formEquipamento');
    form.reset();
    document.getElementById('eqId').value = '';
    document.getElementById('eqAuditarDiario').checked = true;

    if (id) {
      const eq = todosEquipamentos.find(e => e.id === id);
      if (!eq) return;
      document.getElementById('eqModalTitle').textContent = `Editar Equipamento (${eq.sn})`;
      document.getElementById('eqId').value = eq.id;
      document.getElementById('eqSn').value = eq.sn;
      document.getElementById('eqNumero').value = eq.numero || '';
      document.getElementById('eqTipo').value = eq.tipo || '';
      document.getElementById('eqNotaFiscal').value = eq.nota_fiscal || '';
      document.getElementById('eqCurso').value = eq.curso || '';
      document.getElementById('eqLocalPadrao').value = eq.local_padrao || '';
      document.getElementById('eqLocalAtual').value = eq.local || '';
      const al = eq.alunos_responsaveis || {};
      document.getElementById('eqRaManha').value = al.manha?.ra || '';
      document.getElementById('eqNomeManha').value = al.manha?.nome || '';
      document.getElementById('eqRaTarde').value = al.tarde?.ra || '';
      document.getElementById('eqNomeTarde').value = al.tarde?.nome || '';
      document.getElementById('eqRaNoite').value = al.noite?.ra || '';
      document.getElementById('eqNomeNoite').value = al.noite?.nome || '';
      document.getElementById('eqStatus').value = eq.status || 'disponivel';
      document.getElementById('eqAuditarDiario').checked = !!eq.auditar_diario;
    } else {
      document.getElementById('eqModalTitle').textContent = 'Novo Equipamento';
    }
    eqModal.classList.add('open');
  }

  document.getElementById('formEquipamento').addEventListener('submit', async (e) => {
    e.preventDefault();
    const lerTurno = (raId, nomeId) => {
      const ra = document.getElementById(raId).value.trim();
      const nome = document.getElementById(nomeId).value.trim();
      return (ra || nome) ? { ra, nome } : null;
    };

    const dados = {
      id: document.getElementById('eqId').value || undefined,
      sn: document.getElementById('eqSn').value,
      numero: document.getElementById('eqNumero').value,
      tipo: document.getElementById('eqTipo').value,
      nota_fiscal: document.getElementById('eqNotaFiscal').value,
      curso: document.getElementById('eqCurso').value,
      local_padrao: document.getElementById('eqLocalPadrao').value,
      local: document.getElementById('eqLocalAtual').value || document.getElementById('eqLocalPadrao').value,
      alunos_responsaveis: {
        manha: lerTurno('eqRaManha', 'eqNomeManha'),
        tarde: lerTurno('eqRaTarde', 'eqNomeTarde'),
        noite: lerTurno('eqRaNoite', 'eqNomeNoite')
      },
      status: document.getElementById('eqStatus').value,
      auditar_diario: document.getElementById('eqAuditarDiario').checked
    };

    try {
      await api.salvarEquipamento(dados);
      eqModal.classList.remove('open');
      mostrarMsg('success', 'Salvo com sucesso', `Equipamento ${dados.sn} atualizado no inventário.`);
      await carregarEquipamentos();
    } catch (err) {
      mostrarMsg('error', 'Erro ao salvar', err.message);
    }
  });

  // Importação em lote
  document.getElementById('btnConfirmarImport').addEventListener('click', async () => {
    const raw = document.getElementById('txtImportLote').value.trim();
    if (!raw) return;

    const linhas = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const lista = [];
    linhas.forEach((linha, idx) => {
      const sep = linha.includes('\t') ? '\t' : (linha.includes(';') ? ';' : ',');
      const cols = linha.split(sep).map(c => c.trim());
      if (idx === 0 && cols[0].toUpperCase() === 'SN') return; // ignora cabeçalho
      if (!cols[0]) return;
      const audFlag = cols[6] !== undefined ? cols[6] : 'S';
      lista.push({
        sn: cols[0],
        numero: cols[1] || '',
        tipo: cols[2] || 'Notebook',
        nota_fiscal: cols[3] || '',
        curso: cols[4] || '',
        local_padrao: cols[5] || 'Laboratório Maker',
        auditar_diario: ['S', 'SIM', 'TRUE', '1'].includes(String(audFlag).toUpperCase()),
        user_aluno: cols[7] || ''
      });
    });

    try {
      const res = await api.importarEquipamentosLote(lista);
      importModal.classList.remove('open');
      document.getElementById('txtImportLote').value = '';
      mostrarMsg('success', 'Importação concluída', `${res.inseridos} inseridos, ${res.atualizados} atualizados.`);
      await carregarEquipamentos();
    } catch (err) {
      mostrarMsg('error', 'Erro na importação', err.message);
    }
  });

  // QR Code Lib loader
  function carregarLibQRCode() {
    return new Promise((resolve, reject) => {
      if (window.QRCode) return resolve();
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
      s.onload = resolve;
      s.onerror = () => reject(new Error('Falha ao carregar biblioteca QRCode.'));
      document.head.appendChild(s);
    });
  }

  async function abrirModalQR(lista) {
    if (!lista || lista.length === 0) {
      mostrarMsg('error', 'Sem itens', 'Nenhum equipamento filtrado para gerar QR Code.');
      return;
    }
    try {
      await carregarLibQRCode();
      const grid = document.getElementById('qrGridContainer');
      grid.innerHTML = '';
      lista.forEach((eq, i) => {
        const card = document.createElement('div');
        card.className = 'qr-label-card';
        card.innerHTML = `
          <div style="font-size:0.75rem; color:#64748b;">${eq.local_padrao || 'Escola do Futuro'}</div>
          <div style="font-weight:700; font-size:0.95rem;">#${eq.numero || '-'} • ${eq.tipo}</div>
          <div class="qr-box" id="qr_box_${i}"></div>
          <div style="font-family:monospace; font-size:0.82rem; font-weight:600;">${eq.sn}</div>
        `;
        grid.appendChild(card);
        new window.QRCode(document.getElementById(`qr_box_${i}`), {
          text: eq.sn,
          width: 110,
          height: 110
        });
      });
      qrPrintModal.classList.add('open');
    } catch (err) {
      mostrarMsg('error', 'Erro ao gerar QR', err.message);
    }
  }

  // Event listeners
  elFiltroBusca.addEventListener('input', aplicarFiltros);
  elFiltroLocal.addEventListener('change', aplicarFiltros);
  elFiltroAuditar.addEventListener('change', aplicarFiltros);
  elFiltroStatus.addEventListener('change', aplicarFiltros);

  if (elChkTodos) {
    elChkTodos.addEventListener('change', () => {
      filtrados.forEach(eq => {
        if (elChkTodos.checked) selecionadosEq.add(eq.id);
        else selecionadosEq.delete(eq.id);
      });
      atualizarBotaoExcluirLote();
      renderizarTabela();
    });
  }

  elBtnExcluirLote.addEventListener('click', async () => {
    const qtd = selecionadosEq.size;
    if (qtd === 0) return;
    if (!confirm(`Deseja realmente excluir os ${qtd} equipamento(s) selecionado(s)?`)) return;
    try {
      const res = await api.excluirEquipamentosLote(Array.from(selecionadosEq));
      selecionadosEq.clear();
      atualizarBotaoExcluirLote();
      mostrarMsg('success', 'Exclusão concluída', `${res.excluidos} equipamento(s) removido(s) do inventário.`);
      await carregarEquipamentos();
    } catch (err) {
      mostrarMsg('error', 'Erro na exclusão em lote', err.message);
    }
  });

  document.getElementById('btnNovoEquipamento').addEventListener('click', () => abrirModalEquipamento());
  document.getElementById('btnFecharEqModal').addEventListener('click', () => eqModal.classList.remove('open'));
  document.getElementById('btnCancelarEqModal').addEventListener('click', () => eqModal.classList.remove('open'));

  document.getElementById('btnAbrirImportar').addEventListener('click', () => importModal.classList.add('open'));
  document.getElementById('btnFecharImportModal').addEventListener('click', () => importModal.classList.remove('open'));
  document.getElementById('btnCancelarImport').addEventListener('click', () => importModal.classList.remove('open'));

  document.getElementById('btnImprimirQRs').addEventListener('click', () => abrirModalQR(filtrados));
  document.getElementById('btnFecharQrModal').addEventListener('click', () => qrPrintModal.classList.remove('open'));
  document.getElementById('btnImprimirModalQR').addEventListener('click', () => {
    document.body.classList.add('printing-qr');
    window.print();
  });

  if (!window.__qrPrintListenersBound) {
    window.__qrPrintListenersBound = true;
    window.addEventListener('beforeprint', () => {
      const modal = document.getElementById('qrPrintModal');
      if (modal && modal.classList.contains('open')) {
        document.body.classList.add('printing-qr');
      }
    });
    window.addEventListener('afterprint', () => {
      document.body.classList.remove('printing-qr');
    });
  }

  atualizarBotaoModo();
  carregarEquipamentos();
})();
