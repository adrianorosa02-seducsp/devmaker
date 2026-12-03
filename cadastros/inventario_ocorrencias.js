/**
 * inventario_ocorrencias.js
 * Relatório e tratativa de Termos de Ocorrência (B.O., Patrimônio, Destinação).
 */
(function () {
  const api = window.InventarioAPI;
  if (!api) return;

  let todas = [];
  const elLista = document.getElementById('ocoRelatorioLista');
  const elBusca = document.getElementById('ocoFiltroBusca');
  const elStatus = document.getElementById('ocoFiltroStatus');
  const elTipo = document.getElementById('ocoFiltroTipo');
  const elDataIni = document.getElementById('ocoFiltroDataIni');
  const elDataFim = document.getElementById('ocoFiltroDataFim');
  const elModal = document.getElementById('tratativaModal');

  function mostrarMsg(tipo, titulo, msg) {
    if (window.EscolaDoFuturo && EscolaDoFuturo.mostrarAlerta) {
      EscolaDoFuturo.mostrarAlerta('ocoAlertContainer', tipo, titulo, msg);
    } else {
      alert(`${titulo}: ${msg}`);
    }
  }

  window.addEventListener('escolaAlterada', carregarOcorrencias);

  async function carregarOcorrencias() {
    try {
      todas = await api.listarOcorrencias();
      const elPrintHeader = document.getElementById('ocoPrintHeader');
      if (elPrintHeader && typeof api.renderCabecalhoRelatorio === 'function') {
        elPrintHeader.innerHTML = api.renderCabecalhoRelatorio({
          titulo: 'Relatório de Ocorrências Patrimoniais',
          escolaNome: todas[0]?.escola_nome
        });
      }
      atualizarKPIs();
      aplicarFiltros();
    } catch (err) {
      mostrarMsg('error', 'Erro ao carregar', err.message);
    }
  }

  function atualizarKPIs() {
    document.getElementById('kpiOcoTotal').textContent = todas.length;
    document.getElementById('kpiOcoAbertas').textContent = todas.filter(o => (o.status || 'aberto') === 'aberto').length;
    document.getElementById('kpiOcoAnalise').textContent = todas.filter(o => o.status === 'em_analise').length;
    document.getElementById('kpiOcoResolvidas').textContent = todas.filter(o => o.status === 'resolvido').length;
  }

  function aplicarFiltros() {
    const busca = elBusca.value.trim().toLowerCase();
    const st = elStatus.value;
    const tp = elTipo.value;
    const dIni = elDataIni.value;
    const dFim = elDataFim.value;

    const filtradas = todas.filter(oc => {
      const statusAtual = oc.status || 'aberto';
      const tipoAtual = oc.tipo_ocorrencia || 'ausencia_auditoria';
      if (st && statusAtual !== st) return false;
      if (tp && tipoAtual !== tp) return false;

      const dataIso = (oc.data_ocorrencia || '').slice(0, 10);
      if (dIni && dataIso < dIni) return false;
      if (dFim && dataIso > dFim) return false;

      if (busca) {
        const sns = (oc.equipamentos_ausentes || []).map(e => `${e.sn} ${e.numero}`).join(' ');
        const alvo = `${oc.protocolo} ${oc.auditor_nome} ${oc.local_auditado} ${oc.numero_bo || ''} ${oc.numero_patrimonio || ''} ${sns}`.toLowerCase();
        if (!alvo.includes(busca)) return false;
      }
      return true;
    });

    renderizar(filtradas);
  }

  function renderizar(lista) {
    if (!lista || lista.length === 0) {
      elLista.innerHTML = '<div style="text-align:center; padding:24px; color:#64748b;">Nenhuma ocorrência encontrada para os filtros selecionados.</div>';
      return;
    }

    const statusLabel = { aberto: 'Aberto', em_analise: 'Em Análise', resolvido: 'Resolvido' };
    const tipoLabel = {
      ausencia_auditoria: 'Ausência na Auditoria',
      devolucao_sem_baixa: 'Devolução sem Baixa'
    };

    elLista.innerHTML = lista.map(oc => {
      const st = oc.status || 'aberto';
      const tp = oc.tipo_ocorrencia || 'ausencia_auditoria';
      const itens = (oc.equipamentos_ausentes || [])
        .map(e => `<code>${e.sn}</code> (#${e.numero || '-'} ${e.tipo})`)
        .join(', ');

      return `
        <div class="oco-item-card">
          <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
            <div>
              <strong style="font-size:1rem;">${oc.protocolo}</strong>
              <span style="font-size:0.84rem; color:#64748b; margin-left:8px;">${new Date(oc.data_ocorrencia).toLocaleString('pt-BR')}</span>
            </div>
            <div style="display:flex; gap:6px; align-items:center;">
              <span class="oco-badge tipo">${tipoLabel[tp] || tp}</span>
              <span class="oco-badge ${st}">${statusLabel[st] || st}</span>
            </div>
          </div>

          <div style="font-size:0.88rem; color:#334155; line-height:1.55;">
            <strong>Local:</strong> ${oc.local_auditado || 'Todos'} | <strong>Auditor:</strong> ${oc.auditor_nome}<br>
            <strong>Equipamentos:</strong> ${itens}<br>
            <strong>Relato:</strong> ${oc.observacao || '-'}
          </div>

          ${(oc.numero_bo || oc.numero_patrimonio || oc.resolucao_tipo) ? `
            <div style="margin-top:8px; padding:8px 10px; background:#f8fafc; border-radius:8px; font-size:0.83rem; color:#1e293b;">
              ${oc.resolucao_tipo ? `<strong>Destinação:</strong> ${oc.resolucao_tipo} &nbsp;|&nbsp; ` : ''}
              ${oc.numero_bo ? `<strong>B.O.:</strong> ${oc.numero_bo} &nbsp;|&nbsp; ` : ''}
              ${oc.numero_patrimonio ? `<strong>Patrimônio:</strong> ${oc.numero_patrimonio}` : ''}
              ${oc.resolucao_observacao ? `<div style="margin-top:4px; color:#475569;"><em>Parecer: ${oc.resolucao_observacao}</em></div>` : ''}
            </div>
          ` : ''}

          <div class="no-print" style="margin-top:10px; display:flex; justify-content:flex-end;">
            <button class="oco-btn oco-btn-primary btn-tratar-oco" data-id="${oc.id}" style="padding:6px 12px; font-size:0.82rem;">
              <i class="fa-solid fa-pen-to-square"></i> Registrar Tratativa / B.O.
            </button>
          </div>
        </div>
      `;
    }).join('');

    elLista.querySelectorAll('.btn-tratar-oco').forEach(btn => {
      btn.addEventListener('click', () => abrirTratativa(btn.dataset.id));
    });
  }

  function abrirTratativa(id) {
    const oc = todas.find(x => x.id === id);
    if (!oc) return;
    document.getElementById('tratativaTitulo').textContent = `Tratativa — ${oc.protocolo}`;
    document.getElementById('tratOcoId').value = oc.id;
    document.getElementById('tratStatus').value = oc.status || 'aberto';
    document.getElementById('tratResolucaoTipo').value = oc.resolucao_tipo || '';
    document.getElementById('tratNumeroBo').value = oc.numero_bo || '';
    document.getElementById('tratPatrimonio').value = oc.numero_patrimonio || '';
    document.getElementById('tratResolvidoPor').value = oc.resolvido_por || 'Adriano Justino Rosa';
    document.getElementById('tratResolucaoObs').value = oc.resolucao_observacao || '';
    elModal.classList.add('open');
  }

  document.getElementById('formTratativa').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('tratOcoId').value;
    try {
      await api.atualizarOcorrencia(id, {
        status: document.getElementById('tratStatus').value,
        resolucao_tipo: document.getElementById('tratResolucaoTipo').value,
        numero_bo: document.getElementById('tratNumeroBo').value,
        numero_patrimonio: document.getElementById('tratPatrimonio').value,
        resolvido_por: document.getElementById('tratResolvidoPor').value,
        resolucao_observacao: document.getElementById('tratResolucaoObs').value
      });
      elModal.classList.remove('open');
      mostrarMsg('success', 'Tratativa salva', 'Ocorrência atualizada com sucesso.');
      await carregarOcorrencias();
    } catch (err) {
      mostrarMsg('error', 'Erro ao salvar tratativa', err.message);
    }
  });

  [elBusca, elStatus, elTipo, elDataIni, elDataFim].forEach(el => {
    el.addEventListener('input', aplicarFiltros);
    el.addEventListener('change', aplicarFiltros);
  });

  document.getElementById('btnFecharTratativa').addEventListener('click', () => elModal.classList.remove('open'));
  document.getElementById('btnCancelarTratativa').addEventListener('click', () => elModal.classList.remove('open'));

  carregarOcorrencias();
})();
