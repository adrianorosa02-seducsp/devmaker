/**
 * inventario_emprestimos.js
 * Gestão de Solicitações com múltiplos equipamentos, link de assinatura Google SEDUC e devoluções.
 */
(function () {
  const api = window.InventarioAPI;
  if (!api) return;

  let disponiveis = [];
  let selecionadosIds = new Set();
  let termoDevolucaoAtual = null;

  const elFormCard = document.getElementById('empFormCard');
  const elPicker = document.getElementById('empEquipPicker');
  const elBuscaDisp = document.getElementById('empBuscaDisp');
  const elDevModal = document.getElementById('devolucaoModal');

  window.addEventListener('escolaAlterada', async () => {
    selecionadosIds.clear();
    document.getElementById('empQtdSelecionados').textContent = '0';
    await carregarDisponiveis();
    await carregarTermos();
  });

  function mostrarMsg(tipo, titulo, msg) {
    if (window.EscolaDoFuturo && EscolaDoFuturo.mostrarAlerta) {
      EscolaDoFuturo.mostrarAlerta('empAlertContainer', tipo, titulo, msg);
    } else {
      alert(`${titulo}: ${msg}`);
    }
  }

  function preencherDatasPadrao() {
    const agora = new Date();
    const amanha = new Date(agora.getTime() + 86400000);
    const fmt = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    document.getElementById('termDataRetirada').value = fmt(agora);
    document.getElementById('termDataDevolucao').value = fmt(amanha);
  }

  async function carregarDisponiveis() {
    disponiveis = await api.listarEquipamentos({ status: 'disponivel' });
    renderizarPicker();
  }

  function renderizarPicker() {
    const filtro = elBuscaDisp.value.trim().toLowerCase();
    const lista = disponiveis.filter(eq => {
      if (!filtro) return true;
      return `${eq.sn} ${eq.numero} ${eq.tipo} ${eq.local_padrao}`.toLowerCase().includes(filtro);
    });

    if (lista.length === 0) {
      elPicker.innerHTML = '<div style="padding:10px; color:#64748b;">Nenhum equipamento disponível.</div>';
      return;
    }

    elPicker.innerHTML = lista.map(eq => {
      const checked = selecionadosIds.has(eq.id) ? 'checked' : '';
      return `
        <label class="emp-equip-option">
          <div>
            <input type="checkbox" class="chk-eq-termo" value="${eq.id}" ${checked} style="margin-right:8px;">
            <strong>#${eq.numero || '-'} • ${eq.tipo}</strong>
            <span style="font-size:0.82rem; color:#64748b;">(SN: ${eq.sn} • ${eq.local_padrao})</span>
          </div>
        </label>
      `;
    }).join('');

    elPicker.querySelectorAll('.chk-eq-termo').forEach(chk => {
      chk.addEventListener('change', () => {
        if (chk.checked) selecionadosIds.add(chk.value);
        else selecionadosIds.delete(chk.value);
        document.getElementById('empQtdSelecionados').textContent = selecionadosIds.size;
      });
    });
  }

  async function carregarTermos() {
    const container = document.getElementById('listaTermosContainer');
    try {
      const termos = await api.listarTermos();
      if (!termos || termos.length === 0) {
        container.innerHTML = '<div style="color:#64748b;">Nenhum termo emitido ainda.</div>';
        return;
      }

      container.innerHTML = termos.map(t => {
        const badge = t.status_termo === 'aguardando_assinatura'
          ? '<span class="emp-badge wait"><i class="fa-solid fa-clock"></i> Aguardando Assinatura Google</span>'
          : t.status_termo === 'devolvido'
            ? '<span class="emp-badge done"><i class="fa-solid fa-check-double"></i> Devolvido</span>'
            : '<span class="emp-badge active"><i class="fa-solid fa-file-signature"></i> Ativo / Assinado</span>';

        const linkAssinatura = new URL(`termo_assinatura.html?token=${encodeURIComponent(t.token_assinatura)}`, window.location.href).href;
        const pendentesDevolucao = t.itens.filter(i => !i.devolvido).length;

        return `
          <div style="border:1px solid #e2e8f0; border-radius:10px; padding:14px; margin-bottom:12px;">
            <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px;">
              <div>
                <strong>${t.protocolo}</strong> • <span style="color:#2563eb; font-weight:600;">${t.finalidade}</span>
                — ${t.responsavel_nome} (<span style="font-size:0.84rem; color:#475569;">${t.responsavel_email}</span>)
              </div>
              ${badge}
            </div>
            <div style="font-size:0.85rem; color:#475569; margin:8px 0;">
              Destino: <strong>${t.local_destino}</strong> |
              Prev. Devolução: <strong>${new Date(t.data_prevista_devolucao).toLocaleString('pt-BR')}</strong> |
              Itens (${t.itens.length}): ${t.itens.map(i => `#${i.numero || i.sn}${i.devolvido ? ' (devolvido)' : ''}`).join(', ')}
            </div>
            ${t.assinatura_email ? `<div style="font-size:0.8rem; color:#166534; margin-bottom:8px;"><i class="fa-brands fa-google"></i> Assinado por ${t.assinatura_email} em ${new Date(t.assinatura_data).toLocaleString('pt-BR')}</div>` : ''}
            <div style="display:flex; flex-wrap:wrap; gap:8px;">
              ${t.status_termo === 'aguardando_assinatura' ? `
                <button class="emp-btn emp-btn-primary emp-btn-sm btn-qr-termo" data-id="${t.id}">
                  <i class="fa-solid fa-qrcode"></i> QR Code Assinatura
                </button>
                <button class="emp-btn emp-btn-secondary emp-btn-sm btn-reenviar-email" data-id="${t.id}">
                  <i class="fa-solid fa-envelope"></i> Reenviar E-mail
                </button>
              ` : ''}
              <button class="emp-btn emp-btn-secondary emp-btn-sm btn-copiar-link" data-link="${linkAssinatura}">
                <i class="fa-solid fa-copy"></i> Copiar Link do Termo
              </button>
              <a href="${linkAssinatura}" target="_blank" class="emp-btn emp-btn-secondary emp-btn-sm" style="text-decoration:none;">
                <i class="fa-solid fa-external-link-alt"></i> Abrir Termo
              </a>
              ${(t.status_termo === 'ativo' || t.status_termo === 'devolvido_parcial') && pendentesDevolucao > 0 ? `
                <button class="emp-btn emp-btn-success emp-btn-sm btn-abrir-devolucao" data-id="${t.id}">
                  <i class="fa-solid fa-rotate-left"></i> Registrar Devolução (${pendentesDevolucao})
                </button>
              ` : ''}
            </div>
          </div>
        `;
      }).join('');

      container.querySelectorAll('.btn-qr-termo').forEach(btn => {
        btn.addEventListener('click', () => {
          const termo = termos.find(x => x.id === btn.dataset.id);
          if (termo) abrirModalQrAssinatura(termo);
        });
      });

      container.querySelectorAll('.btn-reenviar-email').forEach(btn => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            const res = await api.reenviarEmailTermo(btn.dataset.id);
            mostrarMsg(res.enviado ? 'success' : 'error', res.enviado ? 'E-mail reenviado!' : 'E-mail não enviado', res.mensagem);
          } catch (err) {
            mostrarMsg('error', 'Erro ao reenviar', err.message);
          } finally {
            btn.disabled = false;
          }
        });
      });

      container.querySelectorAll('.btn-copiar-link').forEach(btn => {
        btn.addEventListener('click', async () => {
          await navigator.clipboard.writeText(btn.dataset.link);
          mostrarMsg('success', 'Link copiado!', 'Envie este link para o responsável assinar com o e-mail @prof ou @servidor.');
        });
      });

      container.querySelectorAll('.btn-abrir-devolucao').forEach(btn => {
        btn.addEventListener('click', () => abrirModalDevolucao(termos.find(x => x.id === btn.dataset.id)));
      });
    } catch (err) {
      container.innerHTML = `Erro ao carregar termos: ${err.message}`;
    }
  }

  function abrirModalDevolucao(termo) {
    if (!termo) return;
    termoDevolucaoAtual = termo;
    document.getElementById('devSubtitulo').textContent = `${termo.protocolo} • ${termo.responsavel_nome} (${termo.local_destino})`;
    const pendentes = termo.itens.filter(i => !i.devolvido);
    document.getElementById('devListaItens').innerHTML = pendentes.map(item => `
      <label style="display:flex; align-items:center; gap:8px; padding:8px; border:1px solid #e2e8f0; border-radius:8px; margin-bottom:6px; cursor:pointer;">
        <input type="checkbox" class="chk-dev-item" value="${item.equipamento_id}" checked>
        <span><strong>#${item.numero || '-'} • ${item.tipo}</strong> (<code>${item.sn}</code>)</span>
      </label>
    `).join('');
    document.getElementById('devObservacao').value = '';
    elDevModal.classList.add('open');
  }

  document.getElementById('btnConfirmarDev').addEventListener('click', async () => {
    if (!termoDevolucaoAtual) return;
    const ids = Array.from(document.querySelectorAll('.chk-dev-item:checked')).map(c => c.value);
    if (ids.length === 0) return alert('Selecione ao menos um item para devolver.');
    try {
      await api.devolverItensTermo(termoDevolucaoAtual.id, ids, document.getElementById('devObservacao').value);
      elDevModal.classList.remove('open');
      mostrarMsg('success', 'Devolução registrada', `${ids.length} equipamento(s) retornado(s) ao inventário.`);
      await carregarDisponiveis();
      await carregarTermos();
    } catch (err) {
      mostrarMsg('error', 'Erro na devolução', err.message);
    }
  });

  document.getElementById('formNovoTermo').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (selecionadosIds.size === 0) {
      return mostrarMsg('error', 'Sem equipamentos', 'Selecione ao menos um equipamento para emitir o termo.');
    }

    try {
      const termo = await api.criarTermo({
        finalidade: document.getElementById('termFinalidade').value,
        local_destino: document.getElementById('termDestino').value.trim(),
        responsavel_nome: document.getElementById('termRespNome').value.trim(),
        responsavel_email: document.getElementById('termRespEmail').value.trim(),
        data_retirada: document.getElementById('termDataRetirada').value,
        data_prevista_devolucao: document.getElementById('termDataDevolucao').value,
        descricao_uso: document.getElementById('termDescricao').value.trim(),
        equipamento_ids: Array.from(selecionadosIds)
      });

      selecionadosIds.clear();
      document.getElementById('empQtdSelecionados').textContent = '0';
      document.getElementById('formNovoTermo').reset();
      elFormCard.style.display = 'none';
      const msgEmail = termo.email_mensagem ? ` ${termo.email_mensagem}` : '';
      mostrarMsg('success', `Termo ${termo.protocolo} gerado!`, `Peça ao solicitante para ler o QR Code ou assinar pelo link enviado por e-mail.${msgEmail}`);
      await carregarTermos();
      await abrirModalQrAssinatura(termo);
    } catch (err) {
      mostrarMsg('error', 'Erro ao criar termo', err.message);
    }
  });

  // =========================================================================
  // MODAL QR CODE + POLLING DE ASSINATURA + REENVIO DE E-MAIL
  // =========================================================================
  let qrPollingTimer = null;
  let qrTermoAtual = null;
  const elQrModal = document.getElementById('qrAssinaturaModal');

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

  function fecharModalQrAssinatura() {
    if (qrPollingTimer) {
      clearInterval(qrPollingTimer);
      qrPollingTimer = null;
    }
    qrTermoAtual = null;
    if (elQrModal) elQrModal.classList.remove('open');
  }

  async function abrirModalQrAssinatura(termo) {
    if (!elQrModal || !termo) return;
    fecharModalQrAssinatura();
    qrTermoAtual = termo;

    const linkAssinatura = new URL(`termo_assinatura.html?token=${encodeURIComponent(termo.token_assinatura)}`, window.location.href).href;
    document.getElementById('qrSubtitulo').innerHTML = `<strong>${termo.protocolo}</strong> &bull; ${termo.responsavel_nome} (${termo.responsavel_email})`;
    document.getElementById('qrEmailStatus').innerHTML = termo.email_mensagem
      ? `<i class="fa-solid fa-envelope"></i> ${termo.email_mensagem}`
      : `<i class="fa-solid fa-envelope"></i> Destinatário institucional: <strong>${termo.responsavel_email}</strong>`;
    document.getElementById('btnQrAbrirTermo').href = linkAssinatura;

    const canvasBox = document.getElementById('qrTermoCanvas');
    canvasBox.innerHTML = '';
    try {
      await carregarLibQRCode();
      new window.QRCode(canvasBox, {
        text: linkAssinatura,
        width: 210,
        height: 210,
        colorDark: '#0f172a',
        colorLight: '#ffffff'
      });
    } catch (err) {
      canvasBox.innerHTML = `<span style="color:#dc2626; font-size:0.85rem;">${err.message}</span>`;
    }

    elQrModal.classList.add('open');

    // Polling leve para atualizar a tela assim que o solicitante assinar no celular
    qrPollingTimer = setInterval(async () => {
      try {
        const atualizado = await api.obterTermoPublico(termo.token_assinatura);
        if (atualizado && atualizado.status_termo !== 'aguardando_assinatura') {
          fecharModalQrAssinatura();
          mostrarMsg('success', `Termo ${atualizado.protocolo} assinado!`, `Assinado digitalmente por ${atualizado.assinatura_nome || atualizado.assinatura_email}.`);
          await carregarDisponiveis();
          await carregarTermos();
        }
      } catch {
        // ignora falhas momentâneas de rede durante polling
      }
    }, 4000);
  }

  document.getElementById('btnFecharQrModal').addEventListener('click', fecharModalQrAssinatura);
  document.getElementById('btnQrCopiarLink').addEventListener('click', async () => {
    if (!qrTermoAtual) return;
    const link = new URL(`termo_assinatura.html?token=${encodeURIComponent(qrTermoAtual.token_assinatura)}`, window.location.href).href;
    await navigator.clipboard.writeText(link);
    document.getElementById('qrEmailStatus').innerHTML = '<i class="fa-solid fa-check" style="color:#16a34a;"></i> Link copiado para a área de transferência!';
  });
  document.getElementById('btnQrReenviarEmail').addEventListener('click', async () => {
    if (!qrTermoAtual) return;
    const btn = document.getElementById('btnQrReenviarEmail');
    btn.disabled = true;
    try {
      const res = await api.reenviarEmailTermo(qrTermoAtual.id);
      document.getElementById('qrEmailStatus').innerHTML = res.enviado
        ? `<i class="fa-solid fa-circle-check" style="color:#16a34a;"></i> ${res.mensagem}`
        : `<i class="fa-solid fa-triangle-exclamation" style="color:#d97706;"></i> ${res.mensagem}`;
    } catch (err) {
      document.getElementById('qrEmailStatus').innerHTML = `<i class="fa-solid fa-circle-xmark" style="color:#dc2626;"></i> ${err.message}`;
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById('btnNovoTermoToggle').addEventListener('click', () => {
    const aberto = elFormCard.style.display === 'block';
    elFormCard.style.display = aberto ? 'none' : 'block';
    if (!aberto) {
      preencherDatasPadrao();
      carregarDisponiveis();
    }
  });

  document.getElementById('btnCancelarNovoTermo').addEventListener('click', () => {
    elFormCard.style.display = 'none';
  });

  elBuscaDisp.addEventListener('input', renderizarPicker);
  document.getElementById('btnFecharDevModal').addEventListener('click', () => elDevModal.classList.remove('open'));
  document.getElementById('btnCancelarDev').addEventListener('click', () => elDevModal.classList.remove('open'));

  carregarTermos();
})();
