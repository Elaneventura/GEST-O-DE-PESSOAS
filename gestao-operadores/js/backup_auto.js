/**
 * Backup.js — Sistema de Snapshots Automáticos
 *
 * • Salva um snapshot a cada alteração nos dados (debounce 3s)
 * • Salva automaticamente às 06:50 e 18:30
 * • Mantém até 50 snapshots no localStorage
 * • Aba de histórico: lista data/hora, permite download e restauração
 */
const Backup = (() => {

  const KEY_SNAPS   = 'gop_backups';
  const MAX_SNAPS   = 50;
  const DATA_KEYS   = [
    'gop_operadores', 'gop_ausencias', 'gop_ausencias_excluidas',
    'gop_ferramentas_proativas', 'gop_turnos', 'gop_hierarquias', 'gop_gerencias',
  ];
  const HORARIOS_AUTO = ['06:50', '18:30'];

  let _debounceTimer = null;
  let _ultimoSnap    = null;

  // ── Helpers ──────────────────────────────────────────────────────────────
  const fmtDT = (iso) => {
    const d = new Date(iso);
    const pad = n => String(n).padStart(2,'0');
    return `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };

  const readSnaps = () => {
    try { return JSON.parse(localStorage.getItem(KEY_SNAPS)) || []; }
    catch { return []; }
  };

  const writeSnaps = (arr) => localStorage.setItem(KEY_SNAPS, JSON.stringify(arr));

  const capturarDados = () => {
    const snap = {};
    DATA_KEYS.forEach(k => {
      try { snap[k] = JSON.parse(localStorage.getItem(k)) || []; }
      catch { snap[k] = []; }
    });
    return snap;
  };

  const dadosMudaram = (snap) => {
    // Compara sumário rápido (quantidade de registros por chave)
    const resumo = obj => DATA_KEYS.map(k => (obj[k]||[]).length).join(',');
    return !_ultimoSnap || resumo(snap) !== resumo(_ultimoSnap);
  };

  // ── Salvar snapshot ───────────────────────────────────────────────────────
  const salvar = (motivo = 'manual') => {
    const dados  = capturarDados();
    const agora  = new Date().toISOString();
    const usuarioRaw = (() => {
      try { return localStorage.getItem('gop_usuario_logado') || 'Sistema'; } catch { return 'Sistema'; }
    })();

    // Conta totais
    const nOps = (dados['gop_operadores'] || []).length;
    const nAus = (dados['gop_ausencias']  || []).length;

    const snap = {
      id:        '_' + Date.now().toString(36),
      timestamp: agora,
      motivo,
      usuario:   usuarioRaw,
      resumo:    `${nOps} colaboradores · ${nAus} ausências`,
      dados,
    };

    const lista = readSnaps();
    lista.unshift(snap); // mais recente primeiro
    if (lista.length > MAX_SNAPS) lista.splice(MAX_SNAPS);
    writeSnaps(lista);
    _ultimoSnap = dados;

    // Atualiza a aba se estiver aberta
    if (document.getElementById('view-backups')?.style.display !== 'none') {
      Backup.render();
    }
    console.log(`[Backup] Snapshot salvo — ${fmtDT(agora)} (${motivo})`);
  };

  // ── Monitorar alterações (debounce 3s) ────────────────────────────────────
  const monitorar = () => {
    clearTimeout(_debounceTimer);
    _debounceTimer = setTimeout(() => {
      const dados = capturarDados();
      if (dadosMudaram(dados)) salvar('automático — alteração detectada');
    }, 3000);
  };

  // ── Agendamento por horário ───────────────────────────────────────────────
  const iniciarAgendamento = () => {
    setInterval(() => {
      const agora = new Date();
      const hm = `${String(agora.getHours()).padStart(2,'0')}:${String(agora.getMinutes()).padStart(2,'0')}`;
      if (HORARIOS_AUTO.includes(hm) && agora.getSeconds() < 10) {
        salvar(`automático — horário ${hm}`);
      }
    }, 10000); // verifica a cada 10s
  };

  // ── Interceptar writes do localStorage ───────────────────────────────────
  const interceptarStorage = () => {
    const origSet = localStorage.setItem.bind(localStorage);
    localStorage.setItem = (key, value) => {
      origSet(key, value);
      if (DATA_KEYS.includes(key)) monitorar();
    };
  };

  // ── Download de snapshot ──────────────────────────────────────────────────
  const downloadSnap = (id) => {
    const lista = readSnaps();
    const snap  = lista.find(s => s.id === id);
    if (!snap) return;
    const blob = new Blob([JSON.stringify(snap.dados, null, 2)], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `backup_gestao_${fmtDT(snap.timestamp).replace(/[/:]/g,'-').replace(/ /,'_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── Restaurar snapshot ────────────────────────────────────────────────────
  const restaurarSnap = (id) => {
    if (!confirm('Tem certeza? Os dados atuais serão substituídos pelo snapshot selecionado.')) return;
    const lista = readSnaps();
    const snap  = lista.find(s => s.id === id);
    if (!snap) return;
    DATA_KEYS.forEach(k => {
      if (snap.dados[k]) localStorage.setItem(k, JSON.stringify(snap.dados[k]));
    });
    alert('Snapshot restaurado! A página será recarregada.');
    location.reload();
  };

  // ── Excluir snapshot ──────────────────────────────────────────────────────
  const excluirSnap = (id) => {
    let lista = readSnaps().filter(s => s.id !== id);
    writeSnaps(lista);
    Backup.render();
  };

  // ── Render da aba ─────────────────────────────────────────────────────────
  const render = () => {
    const el = document.getElementById('backup-lista');
    if (!el) return;

    const lista = readSnaps();
    if (lista.length === 0) {
      el.innerHTML = `<div style="text-align:center;padding:40px;color:var(--text-muted)">
        <i class="fas fa-database" style="font-size:40px;margin-bottom:12px;opacity:.3"></i>
        <div style="font-size:14px">Nenhum snapshot salvo ainda.</div>
        <div style="font-size:12px;margin-top:4px">As alterações serão registradas automaticamente.</div>
      </div>`;
      return;
    }

    el.innerHTML = lista.map(s => {
      const cor = s.motivo.startsWith('manual') ? '#2563EB'
                : s.motivo.includes('horário')  ? '#7C3AED'
                :                                  '#059669';
      const icone = s.motivo.startsWith('manual') ? 'fa-hand-pointer'
                  : s.motivo.includes('horário')   ? 'fa-clock'
                  :                                   'fa-bolt';
      return `<div style="display:flex;align-items:center;gap:12px;padding:10px 14px;border:1px solid var(--border);border-radius:8px;margin-bottom:6px;background:var(--surface)">
        <div style="width:32px;height:32px;border-radius:50%;background:${cor}22;border:1px solid ${cor}44;display:flex;align-items:center;justify-content:center;flex-shrink:0">
          <i class="fas ${icone}" style="font-size:13px;color:${cor}"></i>
        </div>
        <div style="flex:1;min-width:0">
          <div style="font-size:12px;font-weight:700;color:var(--text-primary)">${fmtDT(s.timestamp)}</div>
          <div style="font-size:10px;color:var(--text-muted);margin-top:1px">${s.motivo}</div>
          <div style="font-size:10px;color:var(--text-muted)">${s.resumo}</div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0">
          <button onclick="Backup.downloadSnap('${s.id}')" title="Baixar JSON"
            style="background:#F0FDF4;border:1px solid #86EFAC;color:#059669;border-radius:6px;padding:4px 8px;font-size:11px;cursor:pointer">
            <i class="fas fa-download"></i>
          </button>
          <button onclick="Backup.restaurarSnap('${s.id}')" title="Restaurar"
            style="background:#EFF6FF;border:1px solid #93C5FD;color:#2563EB;border-radius:6px;padding:4px 8px;font-size:11px;cursor:pointer">
            <i class="fas fa-undo"></i>
          </button>
          <button onclick="Backup.excluirSnap('${s.id}')" title="Excluir"
            style="background:#FEF2F2;border:1px solid #FECACA;color:#DC2626;border-radius:6px;padding:4px 8px;font-size:11px;cursor:pointer">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </div>`;
    }).join('');
  };

  // ── Init ──────────────────────────────────────────────────────────────────
  const init = () => {
    interceptarStorage();
    iniciarAgendamento();
    _ultimoSnap = capturarDados(); // baseline
    console.log('[Backup] Sistema iniciado — monitorando alterações + agendamento', HORARIOS_AUTO);
  };

  return {
    init,
    salvar,
    render,
    downloadSnap,
    restaurarSnap,
    excluirSnap,
    get contagem() { return readSnaps().length; },
  };

})();
