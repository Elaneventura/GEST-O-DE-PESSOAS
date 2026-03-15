/** ferramentas.js — Ferramentas Proativas */
const Ferramentas = {

    TURMAS: ['A', 'B', 'C', 'D', 'ADM'],

    TOOLS: [
        { key: 'kaizen',         label: 'Kaizen',         icon: 'fa-recycle',    color: '#16A34A' },
        { key: 'behavior_share', label: 'Behavior Share', icon: 'fa-handshake',  color: '#2563EB' },
        { key: 'safety_share',   label: 'Safety Share',   icon: 'fa-shield-alt', color: '#7C3AED' },
        { key: 'gol_de_placa',   label: 'Gol de Placa',  icon: 'fa-trophy',     color: '#D97706' },
        { key: 'n3',             label: 'N3',             icon: 'fa-layer-group',color: '#DC2626' },
    ],

    MEDALS: ['🥇', '🥈', '🥉'],

    render() {
        this._renderTotaisFerramentas();
        this._renderTabelaTurmas();
        this._renderRankingTurma();
        this._renderPodio();
        this._popularSelectOperador();
    },

    // ── Carrega operadores no select do modal ────────────────
    _popularSelectOperador() {
        const sel = document.getElementById('fp-reg-operador');
        if (!sel) return;
        const ops = DB.Operadores.getAtivos().sort((a,b) => (a.nome||'').localeCompare(b.nome||''));
        sel.innerHTML = `<option value="">Selecione (opcional)...</option>` +
            ops.map(o => `<option value="${o.id}">${o.nome} — Turma ${o.turma || '—'}</option>`).join('');
    },

    // ── Totais por ferramenta (cards) ────────────────────────
    _renderTotaisFerramentas() {
        const registros = DB.FerramntasProativas.getAll();
        this.TOOLS.forEach(t => {
            const el = document.getElementById(`fp-tool-total-${t.key}`);
            if (el) el.textContent = registros.filter(r => r.tipo === t.key).length;
        });
    },

    // ── Tabela Turma × Ferramenta ───────────────────────────
    _renderTabelaTurmas() {
        const tbody = document.getElementById('fp-turma-tbody');
        if (!tbody) return;
        const registros = DB.FerramntasProativas.getAll();
        const linhas    = [...this.TURMAS];

        tbody.innerHTML = linhas.map(turma => {
            const sub = turma === 'TOTAL' ? registros : registros.filter(r => r.turma === turma);
            const cells = this.TOOLS.map(t => {
                const cnt = sub.filter(r => r.tipo === t.key).length;
                return `<td style="text-align:center;font-weight:${turma==='TOTAL'?'800':'500'};color:${cnt>0?t.color:'var(--text-muted)'}">${cnt}</td>`;
            }).join('');
            return `<tr style="${turma==='TOTAL'?'background:var(--bg-secondary);':''}">`
                + `<td style="font-weight:${turma==='TOTAL'?'800':'600'}">${turma}</td>${cells}`
                + `<td style="text-align:center;font-weight:${turma==='TOTAL'?'800':'600'}">${sub.length}</td></tr>`;
        }).join('');
    },

    // ── Ranking: líder de turma por ferramenta ───────────────
    _renderRankingTurma() {
        const el = document.getElementById('fp-ranking-turma');
        if (!el) return;
        const registros = DB.FerramntasProativas.getAll();
        const CIRCLED = ['①','②','③','④','⑤','⑥','⑦','⑧','⑨','⑩'];
        const CIRCLED_COLORS = ['#D97706','#94A3B8','#A16207','#2563EB','#7C3AED','#059669','#DC2626','#0891B2','#9333EA','#EA580C'];

        el.innerHTML = this.TOOLS.map(t => {
            const contagem = {};
            this.TURMAS.forEach(tm => { contagem[tm] = 0; });
            registros.filter(r => r.tipo === t.key).forEach(r => {
                if (this.TURMAS.includes(r.turma)) contagem[r.turma]++;
            });

            const sorted = Object.entries(contagem).sort(([,a],[,b]) => b - a);

            const rows = sorted.map(([tm, cnt], i) => {
                const hasPts  = cnt > 0;
                const cc      = CIRCLED_COLORS[i] || '#888';
                const symbol  = i < 3 && hasPts
                    ? this.MEDALS[i]
                    : `<span style="font-size:14px;font-weight:900;color:${cc}">${CIRCLED[i]}</span>`;
                const bg      = i === 0 && hasPts ? `background:${t.color}11;border-left:3px solid ${t.color}` : '';
                return `<div style="display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:6px;${bg}">
                  <span style="font-size:15px;width:24px;text-align:center">${symbol}</span>
                  <span style="flex:1;font-size:13px;font-weight:${i===0&&hasPts?700:500}">${tm}</span>
                  <span style="font-size:13px;font-weight:700;color:${hasPts?t.color:'var(--text-muted)'}">${cnt}</span>
                </div>`;
            }).join('');

            return `<div style="background:var(--bg-secondary);border-radius:10px;padding:12px;border-top:3px solid ${t.color}">
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">
                <i class="fas ${t.icon}" style="color:${t.color}"></i>
                <span style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.05em">${t.label}</span>
              </div>
              ${rows}
            </div>`;
        }).join('');
    },

    // ── Pódio Top 10 colaboradores ───────────────────────────
    _renderPodio() {
        const el      = document.getElementById('fp-podio');
        const totalEl = document.getElementById('fp-podio-total');
        if (!el) return;

        const CIRCLED = ['①','②','③','④','⑤','⑥','⑦','⑧','⑨','⑩'];
        const CIRCLED_COLORS = ['#D97706','#94A3B8','#A16207','#2563EB','#7C3AED','#059669','#DC2626','#0891B2','#9333EA','#EA580C'];

        const registros  = DB.FerramntasProativas.getAll();
        const operadores = DB.Operadores.getAll();
        const opMap      = {};
        operadores.forEach(o => { opMap[o.id] = o; });

        // Conta por operadorId
        const contagem = {};
        registros.forEach(r => {
            if (!r.operadorId) return;
            if (!contagem[r.operadorId]) contagem[r.operadorId] = { total: 0 };
            contagem[r.operadorId].total++;
            contagem[r.operadorId][r.tipo] = (contagem[r.operadorId][r.tipo] || 0) + 1;
        });

        const total = Object.keys(contagem).length;
        if (totalEl) totalEl.textContent = `${registros.length} registros`;

        const sorted = Object.entries(contagem)
            .sort(([,a],[,b]) => b.total - a.total)
            .slice(0, 10);

        if (sorted.length === 0) {
            el.innerHTML = `<div class="empty-state"><i class="fas fa-users"></i><p>Registre ferramentas selecionando o colaborador para montar o pódio</p></div>`;
            return;
        }

        const medalColors = ['#D97706','#94A3B8','#A16207'];

        el.innerHTML = sorted.map(([opId, data], i) => {
            const op     = opMap[opId];
            const nome   = op ? op.nome : 'Desconhecido';
            const turma  = op ? (op.turma || '—') : '—';
            const inits  = op ? avatarInitials(op.nome) : '??';
            const medal  = i < 3 ? this.MEDALS[i] : null;
            const mc     = medalColors[i] || 'var(--text-muted)';
            const rankBg = i === 0 ? 'background:linear-gradient(90deg,#FEF3C722,transparent)' :
                           i === 1 ? 'background:linear-gradient(90deg,#F1F5F922,transparent)' :
                           i === 2 ? 'background:linear-gradient(90deg,#FEF9EE22,transparent)' : '';

            // Número circulado colorido para todos
            const cc         = CIRCLED_COLORS[i] || '#888';
            const rankSymbol = medal
                ? `<span style="font-size:22px">${medal}</span>`
                : `<span style="font-size:20px;font-weight:900;color:${cc}">${CIRCLED[i]}</span>`;

            // Pills de ferramenta
            const pills = this.TOOLS.map(t => {
                const cnt = data[t.key] || 0;
                if (!cnt) return '';
                return `<span style="font-size:10px;padding:2px 7px;border-radius:12px;background:${t.color}22;color:${t.color};font-weight:700"><i class="fas ${t.icon}"></i> ${cnt}</span>`;
            }).join('');

            return `<div style="display:flex;align-items:center;gap:12px;padding:10px 14px;border-radius:10px;${rankBg}border:1px solid var(--border)">
              <div style="width:30px;text-align:center;flex-shrink:0">${rankSymbol}</div>
              <div style="width:36px;height:36px;border-radius:50%;background:var(--blue-dim);color:var(--blue-light);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex-shrink:0;border:2px solid ${i<3?mc:'transparent'}">${inits}</div>
              <div style="flex:1;min-width:0">
                <div style="font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${nome}</div>
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:4px">
                  <span class="chip" style="font-size:10px">${turma}</span>
                  ${pills}
                </div>
              </div>
              <div style="font-size:26px;font-weight:900;color:${i<3?mc:'var(--text-secondary)'};min-width:36px;text-align:right">${data.total}</div>
            </div>`;
        }).join('');
    },

    // ── Modal: abrir ────────────────────────────────────────
    openRegistrar() {
        const form = document.getElementById('fp-reg-form');
        if (form) form.reset();
        const dataEl = document.getElementById('fp-reg-data');
        if (dataEl) dataEl.value = DateUtils.hoje();
        this._popularSelectOperador();
        Modal.open('fp-reg-modal');
    },

    // ── Modal: salvar ───────────────────────────────────────
    salvarRegistro() {
        const tipo       = document.getElementById('fp-reg-tipo').value;
        const turma      = document.getElementById('fp-reg-turma').value;
        const data       = document.getElementById('fp-reg-data').value;
        const desc       = (document.getElementById('fp-reg-desc').value || '').trim().toUpperCase();
        const operadorId = document.getElementById('fp-reg-operador')?.value || '';

        if (!tipo || !turma || !data) {
            Toast.show('Preencha: Ferramenta, Turma e Data', 'error'); return;
        }

        DB.FerramntasProativas.create({ tipo, turma, data, descricao: desc, operadorId });
        Modal.close('fp-reg-modal');
        Toast.show('Registro salvo com sucesso!');
        this._renderTotaisFerramentas();
        this._renderTabelaTurmas();
        this._renderRankingTurma();
        this._renderPodio();
    },

    excluirRegistro(id) {
        if (!confirm('Excluir este registro?')) return;
        DB.FerramntasProativas.delete(id);
        Toast.show('Registro removido');
        this._renderTotaisFerramentas();
        this._renderTabelaTurmas();
        this._renderRankingTurma();
        this._renderPodio();
    },
};
