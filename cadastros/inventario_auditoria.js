/**
 * inventario_auditoria.js
 * Auditoria Diária Mobile com Leitor QR Code, lista separada de emprestados e Termo de Ocorrência.
 */
(function () {
  const api = window.InventarioAPI;
  if (!api) return;

  let auditoriaAtualId = null;
  let pendentes = [];
  let emprestados = [];
  let totalFisicoInicial = 0;

  let html5QrCode = null;
  let cameraAtiva = false;
  let ultimoCodigoLido = '';
  let ultimoTimestamp = 0;

  const elFiltroLocal = document.getElementById('audFiltroLocal');
  const elFiltroTipo = document.getElementById('audFiltroTipo');
  const elQrMobileCard = document.getElementById('audQrMobileCard');
  const elQrMobileBox = document.getElementById('audQrMobileBox');
  const elQrMobileUrl = document.getElementById('audQrMobileUrl');
  const elBtnQrCelular = document.getElementById('btnAbrirQrCelular');
  const elAtivaSection = document.getElementById('audAtivaSection');
  const elSetupCard = document.getElementById('audSetupCard');
  const elQrContainer = document.getElementById('qrReaderContainer');
  const elBtnCamera = document.getElementById('btnToggleCamera');
  const elInputManual = document.getElementById('audInputManual');
  const elOcorrenciaModal = document.getElementById('ocorrenciaModal');

  function mostrarMsg(tipo, titulo, msg) {
    if (window.EscolaDoFuturo && EscolaDoFuturo.mostrarAlerta) {
      EscolaDoFuturo.mostrarAlerta('audAlertContainer', tipo, titulo, msg);
    } else {
      alert(`${titulo}: ${msg}`);
    }
  }

  function tocarBeep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      setTimeout(() => { osc.stop(); ctx.close(); }, 110);
    } catch { /* ignore */ }
  }

  window.addEventListener('escolaAlterada', async () => {
    await inicializarFiltros();
    await carregarOcorrencias();
    atualizarQrMobile();
  });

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

  function montarUrlMobile() {
    const base = new URL('index.html', window.location.href);
    base.searchParams.set('modulo', 'inventario_auditoria.html');
    base.searchParams.set('escola_id', api.getEscolaAtual());
    if (elFiltroLocal.value) base.searchParams.set('local', elFiltroLocal.value);
    if (elFiltroTipo.value) base.searchParams.set('tipo', elFiltroTipo.value);
    return base.href;
  }

  async function atualizarQrMobile() {
    if (!elQrMobileCard || elQrMobileCard.style.display === 'none') return;
    const url = montarUrlMobile();
    elQrMobileUrl.value = url;
    try {
      await carregarLibQRCode();
      elQrMobileBox.innerHTML = '';
      new window.QRCode(elQrMobileBox, {
        text: url,
        width: 150,
        height: 150
      });
    } catch (err) {
      elQrMobileBox.innerHTML = `<span style="color:#dc2626; font-size:0.8rem;">${err.message}</span>`;
    }
  }

  elBtnQrCelular.addEventListener('click', () => {
    const aberto = elQrMobileCard.style.display !== 'none';
    elQrMobileCard.style.display = aberto ? 'none' : 'block';
    if (!aberto) atualizarQrMobile();
  });

  document.getElementById('btnCopiarUrlMobile').addEventListener('click', async () => {
    await navigator.clipboard.writeText(elQrMobileUrl.value);
    mostrarMsg('success', 'Link copiado!', 'Abra este endereço no navegador do celular para iniciar a leitura dos QR Codes.');
  });

  elFiltroLocal.addEventListener('change', atualizarQrMobile);
  elFiltroTipo.addEventListener('change', atualizarQrMobile);

  async function inicializarFiltros() {
    try {
      const eqs = await api.listarEquipamentos({ auditar_diario: true });
      const locais = [...new Set(eqs.map(e => e.local_padrao).filter(Boolean))].sort();
      const tipos = [...new Set(eqs.map(e => e.tipo).filter(Boolean))].sort();

      elFiltroLocal.innerHTML = '<option value="">Todos os Locais</option>' +
        locais.map(l => `<option value="${l}">${l}</option>`).join('');
      elFiltroTipo.innerHTML = '<option value="">Todos os Tipos</option>' +
        tipos.map(t => `<option value="${t}">${t}</option>`).join('');

      const params = new URLSearchParams(window.location.search);
      if (params.get('local') && locais.includes(params.get('local'))) {
        elFiltroLocal.value = params.get('local');
      }
      if (params.get('tipo') && tipos.includes(params.get('tipo'))) {
        elFiltroTipo.value = params.get('tipo');
      }
    } catch (err) {
      mostrarMsg('error', 'Erro ao carregar filtros', err.message);
    }
  }

  async function carregarOcorrencias() {
    const container = document.getElementById('listaOcorrenciasContainer');
    try {
      const lista = await api.listarOcorrencias();
      if (!lista || lista.length === 0) {
        container.innerHTML = 'Nenhuma ocorrência registrada até o momento.';
        return;
      }
      container.innerHTML = lista.map(oc => `
        <div class="aud-item-row" style="border-color:#fecaca; background:#fef2f2;">
          <div>
            <strong>${oc.protocolo}</strong> • ${new Date(oc.data_ocorrencia).toLocaleString('pt-BR')}<br>
            <span style="font-size:0.84rem; color:#475569;">
              Local: ${oc.local_auditado} | Auditor: ${oc.auditor_nome} |
              <strong>${oc.equipamentos_ausentes.length} item(ns) ausente(s):</strong>
              ${oc.equipamentos_ausentes.map(e => `#${e.numero || e.sn} (${e.sn})`).join(', ')}
            </span><br>
            <em style="font-size:0.82rem; color:#7f1d1d;">Obs: ${oc.observacao}</em>
          </div>
          <span class="aud-tag pending">${oc.status.toUpperCase()}</span>
        </div>
      `).join('');
    } catch (err) {
      container.innerHTML = `Erro ao carregar ocorrências: ${err.message}`;
    }
  }

  function renderizarListas() {
    const conferidos = totalFisicoInicial - pendentes.length;
    const pct = totalFisicoInicial > 0 ? Math.round((conferidos / totalFisicoInicial) * 100) : 100;

    document.getElementById('audResumoTexto').textContent = `${conferidos} de ${totalFisicoInicial} conferidos (${pct}%)`;
    document.getElementById('audProgressFill').style.width = `${pct}%`;
    document.getElementById('countPendentes').textContent = pendentes.length;
    document.getElementById('countEmprestados').textContent = emprestados.length;

    const elPend = document.getElementById('listaPendentesContainer');
    if (pendentes.length === 0) {
      elPend.innerHTML = `
        <div style="text-align:center; padding:18px; color:#166534; background:#dcfce7; border-radius:10px;">
          <i class="fa-solid fa-circle-check" style="font-size:1.8rem;"></i><br>
          <strong>Todos os equipamentos físicos foram conferidos!</strong> Clique em "Finalizar Auditoria".
        </div>
      `;
    } else {
      elPend.innerHTML = pendentes.map(eq => {
        const al = eq.alunos_responsaveis || {};
        const turnosTxt = ['manha', 'tarde', 'noite']
          .filter(t => al[t] && (al[t].ra || al[t].nome))
          .map(t => `${t[0].toUpperCase()}: ${al[t].nome || ''}${al[t].ra ? ` (${al[t].ra})` : ''}`)
          .join(' • ');
        return `
        <div class="aud-item-row">
          <div>
            <strong>#${eq.numero || '-'} • ${eq.tipo}</strong><br>
            <span style="font-size:0.83rem; color:#475569;">
              SN: <code>${eq.sn}</code> | Local: ${eq.local_padrao}
              ${turnosTxt ? `<br>Alunos (RA): <strong>${turnosTxt}</strong>` : ''}
            </span>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="aud-tag pending">Pendente</span>
            <button class="aud-btn aud-btn-secondary btn-bipar-direto" data-sn="${eq.sn}" style="padding:6px 10px; font-size:0.8rem;">
              <i class="fa-solid fa-check"></i> OK
            </button>
          </div>
        </div>
      `;
      }).join('');

      elPend.querySelectorAll('.btn-bipar-direto').forEach(btn => {
        btn.addEventListener('click', () => processarLeitura(btn.dataset.sn));
      });
    }

    const elEmp = document.getElementById('listaEmprestadosContainer');
    if (emprestados.length === 0) {
      elEmp.innerHTML = '<div style="color:#78350f; font-size:0.88rem;">Nenhum equipamento alocado em solicitação externa neste filtro.</div>';
    } else {
      elEmp.innerHTML = emprestados.map(eq => {
        const al = eq.alocacao || {};
        const prev = al.data_prevista_devolucao ? new Date(al.data_prevista_devolucao).toLocaleDateString('pt-BR') : 'N/I';
        return `
          <div class="aud-item-row emprestado">
            <div>
              <strong>#${eq.numero || '-'} • ${eq.tipo}</strong> (<code>${eq.sn}</code>)<br>
              <span style="font-size:0.83rem; color:#78350f;">
                Responsável: <strong>${al.responsavel_nome || '-'}</strong> | Destino: ${al.local_destino || '-'} | Prev. Devolução: ${prev}
              </span>
            </div>
            <span class="aud-tag loan"><i class="fa-solid fa-tag"></i> ${al.finalidade || 'Emprestado'} • ${al.protocolo || ''}</span>
          </div>
        `;
      }).join('');
    }
  }

  async function processarLeitura(codigo) {
    const clean = (codigo || '').trim();
    if (!clean || !auditoriaAtualId) return;

    // Debounce para evitar leituras repetidas da câmera
    const agora = Date.now();
    if (clean.toUpperCase() === ultimoCodigoLido && (agora - ultimoTimestamp) < 1800) {
      return;
    }
    ultimoCodigoLido = clean.toUpperCase();
    ultimoTimestamp = agora;

    try {
      const res = await api.conferirItemAuditoria(auditoriaAtualId, clean);
      if (res.status === 'ok') {
        tocarBeep();
        pendentes = pendentes.filter(p => p.id !== res.equipamento.id);
        document.getElementById('audUltimoBip').textContent = `✓ Conferido: #${res.equipamento.numero || res.equipamento.sn} (${res.equipamento.sn})`;
        elInputManual.value = '';
        renderizarListas();
      } else {
        mostrarMsg('error', 'Atenção', res.mensagem);
      }
    } catch (err) {
      mostrarMsg('error', 'Leitura inválida', err.message);
    }
  }

  // Iniciar Auditoria
  document.getElementById('btnIniciarAuditoria').addEventListener('click', async () => {
    try {
      const res = await api.iniciarAuditoria({
        escola_id: api.getEscolaAtual(),
        local: elFiltroLocal.value,
        tipo: elFiltroTipo.value,
        auditor_nome: document.getElementById('audNomeAuditor').value.trim() || 'Auditor'
      });

      auditoriaAtualId = res.auditoria_id;
      pendentes = res.pendentes;
      emprestados = res.emprestados;
      totalFisicoInicial = res.total_esperado_fisico;

      if (totalFisicoInicial === 0 && emprestados.length === 0) {
        mostrarMsg('error', 'Lista vazia', 'Nenhum equipamento com auditar_diario = true encontrado para este filtro.');
        return;
      }

      elSetupCard.style.display = 'none';
      elAtivaSection.style.display = 'block';
      document.getElementById('audUltimoBip').textContent = '';
      renderizarListas();
    } catch (err) {
      mostrarMsg('error', 'Erro ao iniciar', err.message);
    }
  });

  // Leitura Manual
  document.getElementById('btnConfirmarManual').addEventListener('click', () => {
    processarLeitura(elInputManual.value);
  });
  elInputManual.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      processarLeitura(elInputManual.value);
    }
  });

  // Câmera QR Code (html5-qrcode)
  function carregarLibScanner() {
    return new Promise((resolve, reject) => {
      if (window.Html5Qrcode) return resolve();
      const s = document.createElement('script');
      s.src = 'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';
      s.onload = resolve;
      s.onerror = () => reject(new Error('Falha ao carregar leitor de câmera QR Code.'));
      document.head.appendChild(s);
    });
  }

  async function pararCamera() {
    if (html5QrCode && cameraAtiva) {
      try {
        await html5QrCode.stop();
        await html5QrCode.clear();
      } catch { /* ignore */ }
    }
    cameraAtiva = false;
    elQrContainer.style.display = 'none';
    elBtnCamera.innerHTML = '<i class="fa-solid fa-video"></i> Abrir Câmera';
  }

  elBtnCamera.addEventListener('click', async () => {
    if (cameraAtiva) {
      await pararCamera();
      return;
    }
    try {
      await carregarLibScanner();
      elQrContainer.style.display = 'block';
      html5QrCode = new window.Html5Qrcode('qrReaderContainer');
      await html5QrCode.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (decodedText) => processarLeitura(decodedText),
        () => { /* ignore frame errors */ }
      );
      cameraAtiva = true;
      elBtnCamera.innerHTML = '<i class="fa-solid fa-video-slash"></i> Fechar Câmera';
    } catch (err) {
      elQrContainer.style.display = 'none';
      mostrarMsg('error', 'Câmera indisponível', 'Permita acesso à câmera ou use a digitação manual. Detalhe: ' + (err.message || err));
    }
  });

  // Finalização da Auditoria
  document.getElementById('btnFinalizarAuditoria').addEventListener('click', async () => {
    if (pendentes.length > 0) {
      document.getElementById('ocoQtdFaltante').textContent = pendentes.length;
      document.getElementById('ocoListaFaltantes').innerHTML = pendentes
        .map(p => `• <strong>#${p.numero || '-'} ${p.tipo}</strong> (SN: <code>${p.sn}</code>)`)
        .join('<br>');
      document.getElementById('ocoObservacao').value = '';
      elOcorrenciaModal.classList.add('open');
      return;
    }

    try {
      await pararCamera();
      await api.finalizarAuditoria(auditoriaAtualId);
      mostrarMsg('success', 'Auditoria Concluída!', '100% dos equipamentos físicos esperados foram conferidos.');
      elAtivaSection.style.display = 'none';
      elSetupCard.style.display = 'block';
      auditoriaAtualId = null;
    } catch (err) {
      mostrarMsg('error', 'Erro ao finalizar', err.message);
    }
  });

  document.getElementById('btnCancelarOcorrencia').addEventListener('click', () => {
    elOcorrenciaModal.classList.remove('open');
  });

  document.getElementById('btnConfirmarOcorrencia').addEventListener('click', async () => {
    const obs = document.getElementById('ocoObservacao').value.trim();
    try {
      await pararCamera();
      const res = await api.finalizarAuditoria(auditoriaAtualId, obs);
      elOcorrenciaModal.classList.remove('open');
      mostrarMsg(
        'error',
        `Auditoria Finalizada com Ocorrência (${res.ocorrencia.protocolo})`,
        `${res.ocorrencia.equipamentos_ausentes.length} item(ns) registrado(s) como ausente(s) no Termo de Ocorrência.`
      );
      elAtivaSection.style.display = 'none';
      elSetupCard.style.display = 'block';
      auditoriaAtualId = null;
      await carregarOcorrencias();
    } catch (err) {
      mostrarMsg('error', 'Erro ao gerar ocorrência', err.message);
    }
  });

  inicializarFiltros().then(atualizarQrMobile);
  carregarOcorrencias();
})();
