/**
 * coleta_qrcode.js
 * Coleta rápida exclusiva para celular com html5-qrcode e lista em tempo real dos itens lidos.
 */
(function () {
  const api = window.InventarioAPI;
  if (!api) return;

  let auditoriaId = null;
  let pendentes = [];
  let totalEsperado = 0;
  let itensLidos = [];
  let html5QrCode = null;
  let ultimoCodigo = '';
  let ultimoTempo = 0;

  const elEscola = document.getElementById('coletaEscola');
  const elLocal = document.getElementById('coletaLocal');
  const elTipo = document.getElementById('coletaTipo');
  const elLblEscola = document.getElementById('lblEscolaAtiva');
  const elSetupCard = document.getElementById('setupCard');
  const elAtiva = document.getElementById('ativaSection');
  const elBanner = document.getElementById('feedbackBanner');
  const elListaLidos = document.getElementById('listaLidosContainer');
  const elOcoModal = document.getElementById('ocoModal');

  function feedback(tipo, msg) {
    elBanner.className = `feedback-banner ${tipo}`;
    elBanner.textContent = msg;

    if (navigator.vibrate) {
      navigator.vibrate(tipo === 'ok' ? 70 : [100, 50, 100]);
    }
    tocarBeep(tipo === 'ok' ? 920 : tipo === 'warn' ? 520 : 280);
  }

  function tocarBeep(freq) {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.value = 0.1;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      setTimeout(() => { osc.stop(); ctx.close(); }, 120);
    } catch { /* ignore */ }
  }

  async function inicializar() {
    const params = new URLSearchParams(window.location.search);
    const urlEscola = params.get('escola_id');
    if (urlEscola) api.setEscolaAtual(urlEscola);

    const escolas = await api.listarEscolas();
    const atual = api.getEscolaAtual();
    elEscola.innerHTML = escolas.map(e => `<option value="${e.id}">${e.nome}</option>`).join('');
    elEscola.value = escolas.some(e => e.id === atual) ? atual : (escolas[0]?.id || '');
    const nomeEscola = elEscola.options[elEscola.selectedIndex]?.textContent || '';
    elLblEscola.textContent = nomeEscola;

    await carregarFiltros(params.get('local'), params.get('tipo'));
  }

  async function carregarFiltros(presetLocal = '', presetTipo = '') {
    const eqs = await api.listarEquipamentos({ auditar_diario: true });
    const locais = [...new Set(eqs.map(e => e.local_padrao).filter(Boolean))].sort();
    const tipos = [...new Set(eqs.map(e => e.tipo).filter(Boolean))].sort();

    elLocal.innerHTML = '<option value="">Todos os Locais</option>' + locais.map(l => `<option value="${l}">${l}</option>`).join('');
    elTipo.innerHTML = '<option value="">Todos os Tipos</option>' + tipos.map(t => `<option value="${t}">${t}</option>`).join('');

    if (presetLocal && locais.includes(presetLocal)) elLocal.value = presetLocal;
    if (presetTipo && tipos.includes(presetTipo)) elTipo.value = presetTipo;
  }

  elEscola.addEventListener('change', async () => {
    api.setEscolaAtual(elEscola.value);
    elLblEscola.textContent = elEscola.options[elEscola.selectedIndex]?.textContent || '';
    await carregarFiltros();
  });

  function atualizarPlacar() {
    const qtdOk = itensLidos.filter(i => i.tipoStatus === 'ok').length;
    document.getElementById('numLidos').textContent = qtdOk;
    document.getElementById('numEsperados').textContent = totalEsperado;
    document.getElementById('numFaltam').textContent = pendentes.length;
  }

  function renderizarLidos() {
    if (itensLidos.length === 0) {
      elListaLidos.innerHTML = 'Aguardando a primeira leitura de QR Code...';
      return;
    }
    elListaLidos.innerHTML = itensLidos.map(item => `
      <div class="read-item ${item.tipoStatus === 'warn' ? 'warn' : ''}">
        <div>
          <strong>#${item.numero || '-'} • ${item.tipo}</strong><br>
          <span style="font-size:0.78rem; color:#94a3b8;">SN: <code>${item.sn}</code> • ${item.hora}</span>
          ${item.detalhe ? `<div style="font-size:0.76rem; color:#fcd34d; margin-top:2px;">${item.detalhe}</div>` : ''}
        </div>
        <span class="tag ${item.tipoStatus === 'warn' ? 'tag-warn' : 'tag-ok'}">
          ${item.tipoStatus === 'warn' ? 'EMPRESTADO' : 'OK'}
        </span>
      </div>
    `).join('');
  }

  async function processarCodigo(codigo) {
    const clean = (codigo || '').trim();
    if (!clean || !auditoriaId) return;

    const agora = Date.now();
    if (clean.toUpperCase() === ultimoCodigo && (agora - ultimoTempo) < 1800) return;
    ultimoCodigo = clean.toUpperCase();
    ultimoTempo = agora;

    try {
      const res = await api.conferirItemAuditoria(auditoriaId, clean);
      const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

      if (res.status === 'ok') {
        pendentes = pendentes.filter(p => p.id !== res.equipamento.id);
        itensLidos.unshift({
          sn: res.equipamento.sn,
          numero: res.equipamento.numero,
          tipo: res.equipamento.tipo,
          hora,
          tipoStatus: 'ok'
        });
        feedback('ok', `✓ #${res.equipamento.numero || res.equipamento.sn} (${res.equipamento.sn}) conferido!`);
        atualizarPlacar();
        renderizarLidos();
      } else if (res.status === 'emprestado') {
        const jaNaLista = itensLidos.some(i => i.sn === res.equipamento.sn && i.tipoStatus === 'warn');
        if (!jaNaLista) {
          itensLidos.unshift({
            sn: res.equipamento.sn,
            numero: res.equipamento.numero,
            tipo: res.equipamento.tipo,
            hora,
            tipoStatus: 'warn',
            detalhe: `Emprestado para ${res.responsavel_nome} — Ocorrência gerada`
          });
          renderizarLidos();
        }
        feedback('warn', `⚠ ${res.mensagem}`);
      } else if (res.status === 'ja_conferido') {
        feedback('warn', `Item #${res.equipamento.numero || res.equipamento.sn} já foi lido.`);
      }
    } catch (err) {
      feedback('err', `✖ ${err.message}`);
    }
  }

  async function iniciarCamera() {
    if (!window.Html5Qrcode) {
      feedback('err', 'Biblioteca html5-qrcode não carregada.');
      return;
    }
    html5QrCode = new window.Html5Qrcode('readerBox');
    try {
      await html5QrCode.start(
        { facingMode: 'environment' },
        { fps: 12, qrbox: { width: 240, height: 240 } },
        (decodedText) => processarCodigo(decodedText),
        () => {}
      );
    } catch (err) {
      feedback('err', 'Câmera indisponível neste dispositivo. Use o campo manual abaixo.');
    }
  }

  async function pararCamera() {
    if (html5QrCode) {
      try {
        await html5QrCode.stop();
        await html5QrCode.clear();
      } catch { /* ignore */ }
    }
  }

  document.getElementById('btnIniciarColeta').addEventListener('click', async () => {
    const res = await api.iniciarAuditoria({
      escola_id: elEscola.value,
      local: elLocal.value,
      tipo: elTipo.value,
      auditor_nome: document.getElementById('coletaAuditor').value.trim() || 'Auditor'
    });

    auditoriaId = res.auditoria_id;
    pendentes = res.pendentes;
    totalEsperado = res.total_esperado_fisico;
    itensLidos = [];

    elSetupCard.style.display = 'none';
    elAtiva.style.display = 'block';
    atualizarPlacar();
    renderizarLidos();
    await iniciarCamera();
  });

  document.getElementById('btnBiparManual').addEventListener('click', () => {
    const input = document.getElementById('inputManualSn');
    processarCodigo(input.value);
    input.value = '';
  });

  document.getElementById('btnFinalizarColeta').addEventListener('click', async () => {
    if (pendentes.length > 0) {
      document.getElementById('ocoQtd').textContent = pendentes.length;
      document.getElementById('ocoLista').innerHTML = pendentes
        .map(p => `• #${p.numero || '-'} ${p.tipo} (<code>${p.sn}</code>)`)
        .join('<br>');
      document.getElementById('ocoObs').value = '';
      elOcoModal.classList.add('open');
      return;
    }
    await pararCamera();
    await api.finalizarAuditoria(auditoriaId);
    alert('Coleta finalizada com 100% dos equipamentos conferidos!');
    window.location.reload();
  });

  document.getElementById('btnVoltarColeta').addEventListener('click', () => {
    elOcoModal.classList.remove('open');
  });

  document.getElementById('btnConfirmarOco').addEventListener('click', async () => {
    const obs = document.getElementById('ocoObs').value.trim();
    await pararCamera();
    const res = await api.finalizarAuditoria(auditoriaId, obs);
    elOcoModal.classList.remove('open');
    alert(`Coleta finalizada! Termo de Ocorrência ${res.ocorrencia.protocolo} gravado com ${res.ocorrencia.equipamentos_ausentes.length} item(ns) ausente(s).`);
    window.location.reload();
  });

  inicializar();
})();
