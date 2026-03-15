/** dashboard.js — Dashboard Principal (v4 — Gráfico detalhado por Status de Atividades) */
const Dashboard = {
  chart: null,

  render() {
    // Aplica filtro global de natureza se toggle estiver ativo
    const todosOper = DB.Operadores.getAll().filter(o => o.ativo);
    const operadores = this._soOperacional
      ? todosOper.filter(o => (o.natureza || '').toUpperCase() === 'OPERACIONAL')
      : todosOper;

    const ausenciasHoje = DB.Ausencias.getAtivas();
    const stats = this._soOperacional
      ? DB.getDashboardStats(operadores)
      : DB.getDashboardStats();

    // Restaurar visual do toggle após re-render
    const chk = document.getElementById('dash-toggle-operacional');
    const track = document.getElementById('dash-toggle-track');
    const thumb = document.getElementById('dash-toggle-thumb');
    const lbl = document.getElementById('dash-toggle-label');
    if (chk) chk.checked = this._soOperacional;
    if (track) track.style.background = this._soOperacional ? 'var(--primary)' : 'var(--border)';
    if (thumb) thumb.style.transform = this._soOperacional ? 'translateX(22px)' : 'translateX(0)';
    if (lbl) lbl.style.color = this._soOperacional ? 'var(--primary)' : 'var(--text-muted)';

    // Cards de status individuais
    const el = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
    const sc = stats.statusCount || {};
    el('dash-sc-operando',    sc['OPERANDO']             || 0);
    el('dash-sc-ferias',      sc['FÉRIAS']               || 0);
    el('dash-sc-treinamento', sc['TREINAMENTO']          || 0);
    el('dash-sc-licpat',      sc['LICENÇA PATERNIDADE']  || 0);
    el('dash-sc-licmat',      sc['LICENÇA MATERNIDADE']  || 0);
    el('dash-sc-restrito',    sc['RESTRITO']             || 0);
    el('dash-sc-restpar',     sc['RESTRITO PARCIAL']     || 0);
    el('dash-sc-navale',      sc['NA VALE']              || 0);
    el('dash-sc-afa180',      sc['AFA <180']             || 0);
    el('dash-sc-afa180m',     sc['AFA >180']             || 0);
    el('dash-sc-suspenso',    sc['SUSPENSO']             || 0);

    // Tabela "Status da Equipe Hoje"
    this.renderHoje(operadores, ausenciasHoje);

    // Status por Turma
    this.renderTurmas(operadores);

    // Tabela de Ausências (espelha Aviso de Ausências)
    this.renderAusenciasPanel();
    this.renderAusenciasPorTurma();

    // Painel: Férias do Mês por Nome
    this.renderAusenciasMes();


    // Gráficos de demografia
    this.renderDemografiaCharts();
  },

  _hojeData: [],
  _filtrosHoje: new Set(),
  _soOperacional: false,
  _ausChart: null,

  // ── GRÁFICO DE AUSÊNCIAS POR TIPO ──────────────────────────
  renderAusenciasPanel() {
    const canvas = document.getElementById('dash-aus-chart');
    const countEl = document.getElementById('dash-aus-count');
    if (!canvas) return;

    const today = DateUtils.hoje();
    const opMap = {};
    DB.Operadores.getAll().forEach(o => { opMap[o.id] = o; });

    // Respeita toggle Todos/Operacional — filtra operadores igual aos outros painéis
    let ausencias = DB.Ausencias.getAll();
    if (this._soOperacional) {
      ausencias = ausencias.filter(a => {
        const op = opMap[a.operadorId];
        return op && (op.natureza || '').toUpperCase() === 'OPERACIONAL';
      });
    }

    if (countEl) countEl.textContent = `${ausencias.length} registro${ausencias.length !== 1 ? 's' : ''}`;

    // Paleta amarelo pastel
    const paleta = [
      '#F6D860','#F5C842','#F4BC30','#F9E07A','#F3B520',
      '#FAE99A','#E8C832','#FDF0B0','#D4AF37','#FBE87A',
      '#EDD440','#F7E070','#C9A830','#F0D050','#E6C840',
    ];

    // Mesmos tipos e exclusões da aba Aviso de Ausências
    const TIPOS_EXCLUIDOS = new Set(['ferias', 'férias', 'FÉRIAS', 'FERIAS']);
    const NORMALIZAR = {
      'COMPENSACAO': 'COMP. HORAS',
      'COMPENSAÇÃO DE HORAS': 'COMP. HORAS',
      'LICENÇA MATERNIDADE': 'LIC. MATERNIDADE',
      'LICENÇA PATERNIDADE': 'LIC. PATERNIDADE',
      'NÃO JUSTIFICADA': 'N. JUSTIFICADA',
      'PRIMEIRO SOCORROS': 'PRIM. SOCORROS',
      'RESTRITO PARCIAL': 'REST. PARCIAL',
    };

    // Conta todos os tipos dinamicamente excluindo férias
    const contagemDin = {};
    const nomesDin    = {};
    let totalSemFerias = 0;
    ausencias.forEach(a => {
      const tipoRaw = (a.tipo || 'SEM TIPO').trim();
      if (TIPOS_EXCLUIDOS.has(tipoRaw) || TIPOS_EXCLUIDOS.has(tipoRaw.toUpperCase())) return;
      totalSemFerias++;
      const tipo = (NORMALIZAR[tipoRaw.toUpperCase()] || tipoRaw.toUpperCase());
      const op = opMap[a.operadorId];
      contagemDin[tipo] = (contagemDin[tipo] || 0) + 1;
      if (!nomesDin[tipo]) nomesDin[tipo] = [];
      if (op) nomesDin[tipo].push(op.nome);
    });

    if (countEl) countEl.textContent = `${totalSemFerias} registro${totalSemFerias !== 1 ? 's' : ''}`;

    // Ordena por quantidade decrescente
    const dados = Object.entries(contagemDin)
      .sort((a, b) => b[1] - a[1])
      .map(([key, val], i) => ({ key, val, cor: paleta[i % paleta.length] }));

    const labels = dados.map(d => d.key.length > 20 ? d.key.substring(0, 19) + '…' : d.key);
    const values = dados.map(d => d.val);
    const cores  = dados.map(d => d.cor);
    const nomes  = dados.map(d => nomesDin[d.key] || []);

    // Plugin de rótulos
    const ausLabels = {
      id: 'ausLabels',
      afterDatasetsDraw(chart) {
        const { ctx: c, scales: { x } } = chart;
        chart.data.datasets.forEach((dataset, di) => {
          chart.getDatasetMeta(di).data.forEach((bar, i) => {
            const v = dataset.data[i];
            if (!v) return;
            const posX = x.getPixelForValue(v) + 6;
            c.save();
            c.font = 'bold 12px Inter, sans-serif';
            c.fillStyle = '#374151';
            c.shadowColor = 'rgba(255,255,255,.9)';
            c.shadowBlur = 3;
            c.textAlign = 'left';
            c.textBaseline = 'middle';
            c.fillText(`${v}`, posX, bar.y);
            c.restore();
          });
        });
      }
    };

    if (this._ausChart) { this._ausChart.destroy(); this._ausChart = null; }

    if (dados.length === 0) {
      const parent = canvas.parentElement;
      if (parent) parent.innerHTML = `<div class="empty-state"><i class="fas fa-calendar-check"></i><p>SEM AUSÊNCIAS REGISTRADAS</p></div>`;
      return;
    }

    this._ausChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Ausências',
          data: values,
          backgroundColor: cores.map(c => c + 'CC'),
          borderColor: cores,
          borderWidth: 2,
          borderRadius: 6,
          borderSkipped: false,
        }]
      },
      plugins: [ausLabels],
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { right: 36 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#fff',
            borderColor: '#E3E8F0',
            borderWidth: 1,
            titleColor: '#111827',
            bodyColor: '#4B5563',
            padding: 10,
            callbacks: {
              title: items => {
                const i = items[0].dataIndex;
                return `${labels[i]} — ${values[i]} ausência${values[i] !== 1 ? 's' : ''}`;
              },
              label: item => {
                const lista = nomes[item.dataIndex];
                if (!lista || lista.length === 0) return '  Nenhum colaborador';
                return lista.map(n => `  • ${n}`);
              }
            }
          }
        },
        scales: {
          x: { beginAtZero: true, ticks: { stepSize: 1, color: '#9CA3AF', font: { size: 10 }, precision: 0 }, grid: { color: '#F3F4F6' } },
          y: { ticks: { color: '#374151', font: { size: 11, weight: '600' } }, grid: { display: false } }
        }
      }
    });
  },

  // ── GRÁFICO: AUSÊNCIAS POR TURMA ─────────────────────────
  _ausTurmaChart: null,

  renderAusenciasPorTurma() {
    const canvas = document.getElementById('dash-aus-turma-chart');
    const countEl = document.getElementById('dash-aus-turma-count');
    if (!canvas) return;

    const opMap = {};
    DB.Operadores.getAll().forEach(o => { opMap[o.id] = o; });

    const TIPOS_EXCLUIDOS = new Set(['ferias', 'férias', 'FÉRIAS', 'FERIAS']);

    let ausencias = DB.Ausencias.getAll().filter(a => {
      const t = (a.tipo || '').trim();
      return !TIPOS_EXCLUIDOS.has(t) && !TIPOS_EXCLUIDOS.has(t.toUpperCase());
    });

    if (this._soOperacional) {
      ausencias = ausencias.filter(a => {
        const op = opMap[a.operadorId];
        return op && (op.natureza || '').toUpperCase() === 'OPERACIONAL';
      });
    }

    if (countEl) countEl.textContent = `${ausencias.length} registro${ausencias.length !== 1 ? 's' : ''}`;

    const turmas = ['A', 'B', 'C', 'D'];
    const coresTurma = ['#F6D860','#F5C842','#F4BC30','#F9E07A'];
    const nomesPorTurma = { A: [], B: [], C: [], D: [], 'S/T': [] };

    const counts = {};
    turmas.forEach(t => { counts[t] = 0; });
    counts['S/T'] = 0;

    ausencias.forEach(a => {
      const op = opMap[a.operadorId];
      const turma = op ? (op.turma || 'S/T').toUpperCase() : 'S/T';
      const key = turmas.includes(turma) ? turma : 'S/T';
      counts[key]++;
      if (!nomesPorTurma[key]) nomesPorTurma[key] = [];
      if (op) nomesPorTurma[key].push(op.nome);
    });

    // Inclui S/T apenas se houver
    const exibir = [...turmas, ...(counts['S/T'] > 0 ? ['S/T'] : [])];
    const labels = exibir;
    const values = exibir.map(t => counts[t] || 0);
    const cores  = exibir.map((_, i) => (coresTurma[i] || '#94A3B8'));
    const nomes  = exibir.map(t => nomesPorTurma[t] || []);

    // Plugin rótulos
    const turmaLabels = {
      id: 'turmaLabels',
      afterDatasetsDraw(chart) {
        const { ctx: c } = chart;
        chart.data.datasets.forEach((dataset, di) => {
          chart.getDatasetMeta(di).data.forEach((bar, i) => {
            const v = dataset.data[i];
            if (!v) return;
            c.save();
            c.font = 'bold 12px Inter, sans-serif';
            c.fillStyle = '#1E293B';
            c.shadowColor = 'rgba(255,255,255,.9)';
            c.shadowBlur = 3;
            c.textAlign = 'center';
            c.textBaseline = 'bottom';
            c.fillText(`${v}`, bar.x, bar.y - 4);
            c.restore();
          });
        });
      }
    };

    if (this._ausTurmaChart) { this._ausTurmaChart.destroy(); this._ausTurmaChart = null; }

    this._ausTurmaChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Ausências',
          data: values,
          backgroundColor: cores.map(c => c + 'CC'),
          borderColor: cores,
          borderWidth: 2,
          borderRadius: 6,
          borderSkipped: false,
        }]
      },
      plugins: [turmaLabels],
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { top: 20 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#fff',
            borderColor: '#E3E8F0',
            borderWidth: 1,
            titleColor: '#111827',
            bodyColor: '#4B5563',
            padding: 10,
            callbacks: {
              title: items => `Turma ${labels[items[0].dataIndex]} — ${values[items[0].dataIndex]} ausência${values[items[0].dataIndex] !== 1 ? 's' : ''}`,
              label: item => {
                const lista = nomes[item.dataIndex];
                if (!lista || lista.length === 0) return '  Nenhum';
                return lista.map(n => `  • ${n}`);
              }
            }
          }
        },
        scales: {
          x: { ticks: { color: '#374151', font: { size: 12, weight: '700' } }, grid: { display: false } },
          y: { beginAtZero: true, ticks: { stepSize: 1, color: '#9CA3AF', font: { size: 10 }, precision: 0 }, grid: { color: '#F3F4F6' } }
        }
      }
    });
  },

  toggleOperacional(on) {
    this._soOperacional = on;
    // Visual do toggle
    const track = document.getElementById('dash-toggle-track');
    const thumb = document.getElementById('dash-toggle-thumb');
    const label = document.getElementById('dash-toggle-label');
    if (track) track.style.background = on ? 'var(--primary)' : 'var(--border)';
    if (thumb) thumb.style.transform = on ? 'translateX(22px)' : 'translateX(0)';
    if (label) label.style.color = on ? 'var(--primary)' : 'var(--text-muted)';
    // Re-renderiza todo o Dashboard com o filtro aplicado
    this.render();
  },

  renderHoje(operadores, ausenciasHoje) {
    const today = DateUtils.hoje();
    const tbody = document.getElementById('dash-hoje-tbody');
    if (!tbody) return;

    const ausMap = {};
    ausenciasHoje.forEach(a => { ausMap[a.operadorId] = a; });

    const sorted = [...operadores].sort((a, b) => {
      const aAus = !!ausMap[a.id], bAus = !!ausMap[b.id];
      if (aAus && !bAus) return -1;
      if (!aAus && bAus) return 1;
      return a.nome.localeCompare(b.nome);
    });

    this._hojeData = sorted.map(op => {
      let aus = ausMap[op.id];
      // Fallback: datas de férias salvas diretamente no cadastro do operador
      if (!aus && op.feriasInicio) {
        const fim = op.feriasFim || (op.feriasDias
          ? (() => { const d = new Date(op.feriasInicio + 'T00:00:00'); d.setDate(d.getDate() + parseInt(op.feriasDias,10) - 1); return d.toISOString().split('T')[0]; })()
          : op.feriasInicio);
        aus = { dataInicio: op.feriasInicio, dataFim: fim, _fromOp: true };
      }
      return { op, aus, status: DB.getStatusOperador(op, today) };
    });

    // Reseta filtros e visual
    this._filtrosHoje = new Set();
    this._atualizarBotoesHoje();
    this._renderHojeRows(this._hojeData);
  },

  toggleFiltroHoje(valor) {
    if (valor === 'TODOS') {
      this._filtrosHoje.clear();
    } else {
      if (this._filtrosHoje.has(valor)) {
        this._filtrosHoje.delete(valor);
      } else {
        this._filtrosHoje.add(valor);
      }
    }
    this._atualizarBotoesHoje();
    let dados = this._filtrosHoje.size === 0
      ? this._hojeData
      : this._hojeData.filter(d => this._filtrosHoje.has((d.status || '').toUpperCase()));
    if (this._soOperacional) dados = dados.filter(d => (d.op.natureza || '').toUpperCase() === 'OPERACIONAL');
    this._renderHojeRows(dados);
  },

  _atualizarBotoesHoje() {
    const nenhum = this._filtrosHoje.size === 0;
    const todos = document.getElementById('dfh-TODOS');
    if (todos) {
      todos.style.background = nenhum ? 'var(--primary)' : 'transparent';
      todos.style.color = nenhum ? '#fff' : 'var(--text-secondary)';
      todos.style.borderColor = nenhum ? 'var(--primary)' : 'var(--border)';
    }
    const allKeys = ['OPERANDO', 'FÉRIAS', 'ATESTADO', 'TREINAMENTO', 'AFA >180', 'AFA <180', 'RESTRITO', 'RESTRITO PARCIAL', 'SUSPENSO', 'NA VALE', 'LICENÇA MATERNIDADE', 'LICENÇA PATERNIDADE', 'JUSTIFICADA', 'NÃO JUSTIFICADA', 'PERIÓDICO', 'TRANSFERIDO'];
    allKeys.forEach(k => {
      const btn = document.getElementById(`dfh-${k}`);
      if (!btn) return;
      const ativo = this._filtrosHoje.has(k);
      btn.style.background = ativo ? 'var(--primary)' : 'transparent';
      btn.style.color = ativo ? '#fff' : 'var(--text-secondary)';
      btn.style.borderColor = ativo ? 'var(--primary)' : 'var(--border)';
      btn.style.fontWeight = ativo ? '700' : '500';
    });
  },

  _renderHojeRows(dados) {
    const tbody = document.getElementById('dash-hoje-tbody');
    if (!tbody) return;

    const countEl = document.getElementById('dash-hoje-count');
    if (countEl) countEl.textContent = `${dados.length} colaborador${dados.length !== 1 ? 'es' : ''}`;

    if (dados.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><i class="fas fa-users"></i><p>NENHUM COLABORADOR ENCONTRADO</p></div></td></tr>`;
      return;
    }

    tbody.innerHTML = dados.map(({ op, aus, status }) => {
      const inits = avatarInitials(op.nome);
      const obs = (op.observacoes || op.obs || '').trim();
      return `
        <tr>
          <td>
            <div style="display:flex;align-items:center;gap:10px">
              ${op.fotoColaborador
          ? `<img src="${op.fotoColaborador}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;flex-shrink:0">`
          : `<div style="width:32px;height:32px;border-radius:50%;background:var(--primary-dim);color:var(--primary);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0">${inits}</div>`}
              <div>
                <div class="td-name">${op.nome.toUpperCase()}</div>
                <div class="td-mat">${op.matricula}</div>
              </div>
            </div>
          </td>
          <td><span style="font-size:12px;color:var(--text-secondary)">${(op.cargo || '—').toUpperCase()}</span></td>
          <td>${badgeStatus(status)}</td>
          <td>${aus ? `<span style="font-size:11px;color:var(--text-muted)">${DateUtils.formatShort(aus.dataInicio)} – ${DateUtils.formatShort(aus.dataFim)}</span>` : '<span class="text-muted">—</span>'}</td>
          <td><span style="font-size:11px;color:var(--text-secondary)">${obs || '—'}</span></td>
        </tr>
      `;
    }).join('');
  },

  renderTurmas(operadores) {
    const el = document.getElementById('dash-turma-grid');
    if (!el) return;

    const turmas = ['A', 'B', 'C', 'D'];
    const turmaColors = {
      'A': { bg: '#EFF6FF', border: '#2563EB', accent: '#2563EB', text: '#1E40AF' },
      'B': { bg: '#F0FDF4', border: '#16A34A', accent: '#16A34A', text: '#15803D' },
      'C': { bg: '#FFF7ED', border: '#EA580C', accent: '#EA580C', text: '#C2410C' },
      'D': { bg: '#FAF5FF', border: '#7C3AED', accent: '#7C3AED', text: '#6D28D9' },
    };
    const statusConfig = [
      { key: 'OPERANDO',             label: 'Operando',           cor: '#16A34A', bg: '#F0FDF4' },
      { key: 'FÉRIAS',               label: 'Férias',             cor: '#2563EB', bg: '#EFF6FF' },
      { key: 'TREINAMENTO',          label: 'Treinamento',        cor: '#7C3AED', bg: '#FAF5FF' },
      { key: 'LICENÇA PATERNIDADE',  label: 'Lic. Paternidade',   cor: '#0891B2', bg: '#ECFEFF' },
      { key: 'LICENÇA MATERNIDADE',  label: 'Lic. Maternidade',   cor: '#BE185D', bg: '#FDF2F8' },
      { key: 'RESTRITO',             label: 'Restrito',           cor: '#B45309', bg: '#FEF3C7' },
      { key: 'RESTRITO PARCIAL',     label: 'Restrito Parcial',   cor: '#92400E', bg: '#FEF9C3' },
      { key: 'NA VALE',              label: 'Na Vale',            cor: '#059669', bg: '#D1FAE5' },
      { key: 'AFA <180',             label: 'AFA <180',           cor: '#D97706', bg: '#FFFBEB' },
      { key: 'AFA >180',             label: 'AFA >180',           cor: '#DC2626', bg: '#FEF2F2' },
      { key: 'SUSPENSO',             label: 'Suspenso',           cor: '#6B7280', bg: '#F3F4F6' },
    ];

    el.innerHTML = turmas.map(turma => {
      const membros = operadores.filter(o => (o.turma || '').toUpperCase() === turma);
      const cl = turmaColors[turma];

      // Conta direto por statusAtividades
      const counts = {};
      membros.forEach(o => {
        const s = (o.statusAtividades || 'OPERANDO').toUpperCase().trim();
        counts[s] = (counts[s] || 0) + 1;
      });

      const linhas = statusConfig.map(sc => {
        const v = counts[sc.key] || 0;
        return `<div style="display:flex;align-items:center;justify-content:space-between;padding:4px 8px;border-radius:6px;background:${sc.bg};margin-bottom:3px">
          <span style="font-size:11px;font-weight:600;color:#374151">${sc.label}</span>
          <span style="font-size:13px;font-weight:800;color:${sc.cor}">${v}</span>
        </div>`;
      }).join('');

      return `
        <div style="background:${cl.bg};border:1.5px solid ${cl.border};border-radius:12px;padding:14px;position:relative;overflow:hidden">
          <div style="margin-bottom:10px">
            <div style="font-size:14px;font-weight:800;color:${cl.text};letter-spacing:.04em">TURMA ${turma}</div>
            <div style="font-size:10px;color:${cl.text};opacity:.6">${membros.length} colaborador${membros.length !== 1 ? 'es' : ''}</div>
          </div>
          ${linhas}
        </div>
      `;
    }).join('');
  },

  renderAusenciasMes() {
    const el = document.getElementById('dash-ausencias-mes');
    if (!el) return;

    const hoje = DateUtils.hoje();
    const [ano, mes] = hoje.split('-');
    const primeiro = `${ano}-${mes}-01`;
    const ultimo = `${ano}-${mes}-${new Date(+ano, +mes, 0).getDate()}`;

    const todasAus = DB.Ausencias.getByPeriodo(primeiro, ultimo);
    const ausFerias = todasAus.filter(a =>
      a.tipo === 'ferias' || a.tipo === 'FÉRIAS' ||
      (a.tipo || '').toUpperCase() === 'FÉRIAS'
    );

    const opMap = {};
    DB.Operadores.getAll().forEach(o => { opMap[o.id] = o; });

    const opFerias = DB.Operadores.getAll().filter(o =>
      o.ativo && (o.statusAtividades || '').toUpperCase() === 'FÉRIAS'
    );

    if (ausFerias.length === 0 && opFerias.length === 0) {
      el.innerHTML = `<div class="empty-state"><i class="fas fa-umbrella-beach"></i><p>SEM COLABORADORES EM FÉRIAS ESTE MÊS</p></div>`;
      return;
    }

    const vistoIds = new Set();
    const items = [];
    ausFerias.forEach(a => {
      if (vistoIds.has(a.operadorId)) return;
      vistoIds.add(a.operadorId);
      const op = opMap[a.operadorId];
      if (op) items.push({ op, inicio: a.dataInicio, fim: a.dataFim });
    });
    opFerias.forEach(op => {
      if (vistoIds.has(op.id)) return;
      vistoIds.add(op.id);
      // Tenta pegar datas salvas no cadastro
      let inicio = op.feriasInicio || null;
      let fim    = op.feriasFim || null;
      if (inicio && !fim && op.feriasDias) {
        const d = new Date(inicio + 'T00:00:00');
        d.setDate(d.getDate() + parseInt(op.feriasDias, 10) - 1);
        fim = d.toISOString().split('T')[0];
      }
      items.push({ op, inicio, fim });
    });

    el.innerHTML = items.map(({ op, inicio, fim }) => {
      const inits = avatarInitials(op.nome);
      const dias = (inicio && fim) ? DateUtils.diffDays(inicio, fim) + 1 : '?';
      const restam = fim ? Math.max(0, DateUtils.diffDays(hoje, fim)) : '?';
      return `
        <div class="retorno-item">
          ${op.fotoColaborador
          ? `<img src="${op.fotoColaborador}" style="width:34px;height:34px;border-radius:50%;object-fit:cover;flex-shrink:0">`
          : `<div class="retorno-avatar" style="background:var(--blue-dim);color:var(--blue)">${inits}</div>`}
          <div class="retorno-info">
            <div class="retorno-name">${op.nome.toUpperCase()}</div>
            <div class="retorno-date">
              ${inicio ? `${DateUtils.formatShort(inicio)} → ${DateUtils.formatShort(fim)}` : 'DATAS NÃO REGISTRADAS'}
              ${typeof dias === 'number' ? ` · <strong>${dias} DIA${dias !== 1 ? 'S' : ''}</strong>` : ''}
            </div>
          </div>
          <span class="badge badge-ferias" style="font-size:10px">
            ${typeof restam === 'number' && restam === 0 ? 'RETORNA HOJE' : restam !== '?' ? `${restam}d restantes` : 'FÉRIAS'}
          </span>
        </div>`;
    }).join('');
  },

  renderChart(stats) {
    const ctx = document.getElementById('chart-status');
    if (!ctx) return;
    if (this.chart) { this.chart.destroy(); this.chart = null; }

    const statusCount = stats.statusCount || {};

    // Configuração de cada status: label, cor
    const config = [
      { key: 'OPERANDO',            label: 'Operando',             cor: '#16A34A' },
      { key: 'FÉRIAS',              label: 'Férias',               cor: '#2563EB' },
      { key: 'ATESTADO',            label: 'Atestado Médico',      cor: '#DC2626' },
      { key: 'TREINAMENTO',         label: 'Treinamento',          cor: '#7C3AED' },
      { key: 'AFA >180',            label: 'Afa > 180 dias',       cor: '#B45309' },
      { key: 'AFA <180',            label: 'Afa < 180 dias',       cor: '#D97706' },
      { key: 'RESTRITO',            label: 'Restrito',             cor: '#EA580C' },
      { key: 'RESTRITO PARCIAL',    label: 'Restrito Parcial',     cor: '#F97316' },
      { key: 'SUSPENSO',            label: 'Suspenso',             cor: '#991B1B' },
      { key: 'NA VALE',             label: 'Na Vale',              cor: '#0284C7' },
      { key: 'LICENÇA MATERNIDADE', label: 'Lic. Maternidade',     cor: '#BE185D' },
      { key: 'LICENÇA PATERNIDADE', label: 'Lic. Paternidade',     cor: '#1D4ED8' },
      { key: 'JUSTIFICADA',         label: 'Falta Justificada',    cor: '#6B7280' },
      { key: 'NÃO JUSTIFICADA',     label: 'Falta Não Justif.',    cor: '#374151' },
      { key: 'PERIÓDICO',           label: 'Periódico',            cor: '#0891B2' },
      { key: 'PRIMEIRO SOCORROS',   label: 'Primeiros Socorros',   cor: '#059669' },
      { key: 'TRANSFERIDO',         label: 'Transferido',          cor: '#6D28D9' },
    ];

    // Filtra apenas os que têm count > 0 para não poluir o gráfico
    const ativos = config.filter(c => (statusCount[c.key] || 0) > 0);
    const dados = ativos.length > 0 ? ativos : config.slice(0, 6);

    // Monta mapa: statusKey → lista de nomes
    const operadores = DB.Operadores.getAll().filter(o => o.ativo);
    const nomesPorStatus = {};
    config.forEach(c => { nomesPorStatus[c.key] = []; });
    operadores.forEach(op => {
      const s = (op.statusAtividades || 'OPERANDO').toUpperCase().trim();
      if (nomesPorStatus[s]) nomesPorStatus[s].push(op.nome);
      else nomesPorStatus[s] = [op.nome];
    });

    const labels = dados.map(c => c.label);
    const values = dados.map(c => statusCount[c.key] || 0);
    const cores  = dados.map(c => c.cor);
    const nomes  = dados.map(c => nomesPorStatus[c.key] || []);

    // Plugin para desenhar o número à direita de cada barra horizontal
    const labelsPlugin = {
      id: 'barLabels',
      afterDatasetsDraw(chart) {
        const { ctx: c, scales: { x } } = chart;
        chart.data.datasets.forEach((dataset, di) => {
          chart.getDatasetMeta(di).data.forEach((bar, i) => {
            const v = dataset.data[i];
            if (!v) return;
            const posX = x.getPixelForValue(v) + 6;
            const posY = bar.y;
            c.save();
            c.font = 'bold 12px Inter, sans-serif';
            c.fillStyle = '#1E293B';
            c.shadowColor = 'rgba(255,255,255,0.9)';
            c.shadowBlur = 4;
            c.textAlign = 'left';
            c.textBaseline = 'middle';
            c.fillText(`${v}`, posX, posY);
            c.restore();
          });
        });
      }
    };

    this.chart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Colaboradores',
          data: values,
          backgroundColor: cores.map(c => c + 'CC'),
          borderColor: cores,
          borderWidth: 2,
          borderRadius: 6,
          borderSkipped: false,
        }]
      },
      plugins: [labelsPlugin],
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { right: 40 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#fff',
            borderColor: '#E3E8F0',
            borderWidth: 1,
            titleColor: '#111827',
            bodyColor: '#4B5563',
            padding: 12,
            callbacks: {
              title: (items) => {
                const i = items[0].dataIndex;
                const v = values[i];
                return `${labels[i]}  —  ${v} colaborador${v !== 1 ? 'es' : ''}`;
              },
              label: (item) => {
                const lista = nomes[item.dataIndex];
                if (!lista || lista.length === 0) return '  Nenhum colaborador';
                return lista.map(n => `  • ${n}`);
              }
            }
          },
          datalabels: { display: false }
        },
        scales: {
          x: {
            beginAtZero: true,
            ticks: {
              stepSize: 1,
              color: '#9CA3AF',
              font: { size: 11 },
              precision: 0,
            },
            grid: { color: '#F3F4F6' },
            border: { color: '#E3E8F0' },
          },
          y: {
            ticks: {
              color: '#374151',
              font: { size: 11, weight: '600' },
              padding: 4,
            },
            grid: { display: false },
            border: { display: false },
          }
        },
        animation: { duration: 500 },
      }
    });
  },

  // Colaboradores operacionalmente ativos = excluindo AFA, SUSPENSO, RESTRITO, LICENÇAS
  _getAtivosOperacionais() {
    const excluidos = new Set([
      'AFA >180', 'AFA <180', 'SUSPENSO', 'RESTRITO', 'RESTRITO PARCIAL',
      'NA VALE', 'LICENÇA MATERNIDADE', 'LICENÇA PATERNIDADE',
      'TRANSFERIDO', 'DESLIGADO'
    ]);
    return DB.Operadores.getAtivos().filter(o => !excluidos.has(o.statusAtividades || ''));
  },

  _chartsDemo: {},

  renderDemografiaCharts() {
    // Respeita o toggle Todos/Operacional
    const baseAtivos = this._soOperacional
      ? DB.Operadores.getAtivos().filter(o => (o.natureza || '').toUpperCase() === 'OPERACIONAL')
      : DB.Operadores.getAtivos();

    // Mulheres: exclui AFA >/<180, SUSPENSO etc.
    const excluirMulheres = new Set(['AFA >180', 'AFA <180', 'SUSPENSO', 'TRANSFERIDO', 'DESLIGADO']);
    const allMulheres = baseAtivos.filter(o => !excluirMulheres.has(o.statusAtividades || ''));
    const turmasMulheres = [...new Set(allMulheres.map(o => o.turma || 'S/T'))].sort();
    const mulheresDados = turmasMulheres.map(t => allMulheres.filter(o => (o.turma || 'S/T') === t && o.genero === 'F').length);
    const mulheresTotal = allMulheres.filter(o => o.genero === 'F').length;

    // PDC: filtro mais restrito
    const excluirPdc = new Set(['AFA >180', 'AFA <180', 'SUSPENSO', 'RESTRITO', 'RESTRITO PARCIAL',
      'NA VALE', 'LICENÇA MATERNIDADE', 'LICENÇA PATERNIDADE', 'TRANSFERIDO', 'DESLIGADO']);
    const allPdc = baseAtivos.filter(o => !excluirPdc.has(o.statusAtividades || ''));
    const turmasPdc = [...new Set(allPdc.map(o => o.turma || 'S/T'))].sort();
    const pdcDados = turmasPdc.map(t => allPdc.filter(o => (o.turma || 'S/T') === t && o.statusMDM === 'PCD').length);
    const pdcTotal = allPdc.filter(o => o.statusMDM === 'PCD').length;

    const filtroLabel = this._soOperacional ? ' (Operacional)' : '';
    this._renderDemoChart('dash-chart-mulheres', turmasMulheres, mulheresDados, '#EC4899', `Mulheres por Turma${filtroLabel} — Total: ${mulheresTotal}`);
    this._renderDemoChart('dash-chart-pdc', turmasPdc, pdcDados, '#8B5CF6', `PCD por Turma${filtroLabel} — Total: ${pdcTotal}`);
  },

  _renderDemoChart(canvasId, labels, data, color, label) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    if (this._chartsDemo[canvasId]) { this._chartsDemo[canvasId].destroy(); }

    // Plugin: rótulo acima de cada barra
    const demoLabels = {
      id: 'demoLabels_' + canvasId,
      afterDatasetsDraw(chart) {
        const { ctx: c } = chart;
        chart.data.datasets.forEach((dataset, di) => {
          chart.getDatasetMeta(di).data.forEach((bar, i) => {
            const v = dataset.data[i];
            if (!v) return;
            c.save();
            c.font = 'bold 12px Inter, sans-serif';
            c.fillStyle = '#111827';
            c.shadowColor = 'rgba(255,255,255,0.9)';
            c.shadowBlur = 3;
            c.textAlign = 'center';
            c.textBaseline = 'bottom';
            c.fillText(`${v}`, bar.x, bar.y - 4);
            c.restore();
          });
        });
      }
    };

    this._chartsDemo[canvasId] = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [{ label, data,
          backgroundColor: color + 'BB', borderColor: color,
          borderWidth: 2, borderRadius: 6
        }]
      },
      plugins: [demoLabels],
      options: {
        responsive: true, maintainAspectRatio: false,
        layout: { padding: { top: 24 } },
        plugins: {
          legend: { display: true, position: 'bottom', labels: { color: '#6B7280', font: { size: 11 }, boxWidth: 12, padding: 12 } },
          tooltip: { callbacks: { label: ctx => ` ${ctx.parsed.y} pessoa${ctx.parsed.y !== 1 ? 's' : ''}` } }
        },
        scales: {
          x: { ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { ticks: { color: '#94A3B8', stepSize: 1 }, grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true }
        }
      }
    });
  }

};
