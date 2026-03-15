/** ausencias.js — Controle de Ausências (sem Férias) */
const Ausencias = {
    editingId: null,
    filterTipos: new Set(),   // multi-seleção de tipos
    filterNome: '',
    filterTurma: '',
    filterMes: '',

    // Tipos que NÃO aparecem nesta aba (férias vai para a aba Férias)
    TIPOS_EXCLUIDOS: ['ferias', 'FÉRIAS', 'férias'],

    render() {
        this.editingId = null;
        this.renderTable();
        this._syncChips();
        this.renderTabelaExcluidas();
    },

    // ──────────────────────────────────────────────────────
    // FILTRO DE TIPO (multi-seleção via chips)
    // ──────────────────────────────────────────────────────
    toggleTipo(tipo) {
        if (tipo === 'TODOS') {
            this.filterTipos.clear();
        } else {
            if (this.filterTipos.has(tipo)) {
                this.filterTipos.delete(tipo);
            } else {
                this.filterTipos.add(tipo);
            }
        }
        this._syncChips();
        this.renderTable();
    },

    _syncChips() {
        const isTodos = this.filterTipos.size === 0;
        const todosBtn = document.getElementById('aus-chip-TODOS');
        if (todosBtn) {
            todosBtn.style.background = isTodos ? 'var(--primary)' : 'transparent';
            todosBtn.style.color = isTodos ? '#fff' : 'var(--text-secondary)';
            todosBtn.style.border = isTodos ? '1.5px solid var(--primary)' : '1.5px solid var(--border)';
        }
        const tipos = ['ATESTADO','TREINAMENTO','RESTRITO','RESTRITO PARCIAL','AFA >180','AFA <180','SUSPENSO','JUSTIFICADA','NÃO JUSTIFICADA','LICENÇA MATERNIDADE','LICENÇA PATERNIDADE','NA VALE','TRANSFERIDO','COMPENSACAO'];
        tipos.forEach(t => {
            const btn = document.getElementById('aus-chip-' + t);
            if (!btn) return;
            const ativo = this.filterTipos.has(t);
            btn.style.background = ativo ? 'var(--primary)' : 'transparent';
            btn.style.color = ativo ? '#fff' : 'var(--text-secondary)';
            btn.style.border = ativo ? '1.5px solid var(--primary)' : '1.5px solid var(--border)';
            btn.style.fontWeight = ativo ? '700' : '500';
        });
    },

    // ──────────────────────────────────────────────────────
    // FILTRO DE TURMA
    // ──────────────────────────────────────────────────────
    setFilterTurma(turma) {
        this.filterTurma = turma;
        // atualiza visual dos botões de turma
        ['todas','A','B','C','D','ADM'].forEach(t => {
            const id = 'aus-tf-' + (t === '' ? 'todas' : t);
            const btn = document.getElementById(id);
            if (!btn) return;
            const ativo = (turma === t) || (t === 'todas' && turma === '');
            btn.style.background = ativo ? 'var(--primary)' : 'transparent';
            btn.style.color = ativo ? '#fff' : 'var(--text-secondary)';
            btn.style.border = ativo ? '1.5px solid var(--primary)' : '1px solid var(--border)';
        });
        this.renderTable();
    },

    // ──────────────────────────────────────────────────────
    // RENDERIZAÇÃO DA TABELA
    // ──────────────────────────────────────────────────────
    renderTable() {
        let all = DB.Ausencias.getAll();

        // Excluir férias desta aba
        all = all.filter(a => !this.TIPOS_EXCLUIDOS.includes(a.tipo));

        // Buscar mapa de operadores
        const operadores = DB.Operadores.getAll();
        const opMap = {};
        operadores.forEach(o => { opMap[o.id] = o; });

        // Filtro por nome
        if (this.filterNome) {
            all = all.filter(a => {
                const op = opMap[a.operadorId];
                return op && op.nome.toUpperCase().includes(this.filterNome);
            });
        }

        // Filtro por turma
        if (this.filterTurma) {
            all = all.filter(a => {
                const op = opMap[a.operadorId];
                return op && (op.turma || '').toUpperCase() === this.filterTurma.toUpperCase();
            });
        }

        // Filtro por mês (YYYY-MM)
        if (this.filterMes) {
            all = all.filter(a => {
                return a.dataInicio && a.dataInicio.startsWith(this.filterMes);
            });
        }

        // Filtro por tipo(s) selecionados
        if (this.filterTipos.size > 0) {
            all = all.filter(a => {
                const t = (a.tipo || '').toUpperCase();
                return [...this.filterTipos].some(ft => ft.toUpperCase() === t);
            });
        }

        all.sort((a, b) => b.dataInicio.localeCompare(a.dataInicio));

        const today = DateUtils.hoje();
        const tbody = document.getElementById('aus-tbody');
        if (!tbody) return;

        tbody.innerHTML = all.map(a => {
            const op = opMap[a.operadorId];
            if (!op) return '';

            const statusBadgeMap = {
                'ferias':        { label: 'FÉRIAS',              cls: 'badge-ferias',     icon: 'fa-umbrella-beach' },
                'atestado':      { label: 'ATESTADO',            cls: 'badge-atestado',   icon: 'fa-file-medical' },
                'falta':         { label: 'FALTA',               cls: 'badge-falta',      icon: 'fa-user-times' },
                'treinamento':   { label: 'TREINAMENTO',         cls: 'badge-treinamento',icon: 'fa-graduation-cap' },
                'compensacao':   { label: 'COMP. HORAS',         cls: 'badge-compensacao',icon: 'fa-clock' },
                'afastamento':   { label: 'AFASTAMENTO',         cls: 'badge-afastamento',icon: 'fa-user-slash' },
                'OPERANDO':            { label: 'OPERANDO',           cls: 'badge-operando',   icon: 'fa-circle' },
                'FÉRIAS':              { label: 'FÉRIAS',             cls: 'badge-ferias',     icon: 'fa-umbrella-beach' },
                'ATESTADO':            { label: 'ATESTADO',           cls: 'badge-atestado',   icon: 'fa-file-medical' },
                'TREINAMENTO':         { label: 'TREINAMENTO',        cls: 'badge-treinamento',icon: 'fa-graduation-cap' },
                'AFA >180':            { label: 'AFA >180',           cls: 'badge-afastamento',icon: 'fa-user-slash' },
                'AFA <180':            { label: 'AFA <180',           cls: 'badge-afastamento',icon: 'fa-user-slash' },
                'RESTRITO':            { label: 'RESTRITO',           cls: 'badge-atestado',   icon: 'fa-ban' },
                'RESTRITO PARCIAL':    { label: 'RESTRITO PARCIAL',   cls: 'badge-atestado',   icon: 'fa-ban' },
                'SUSPENSO':            { label: 'SUSPENSO',           cls: 'badge-afastamento',icon: 'fa-pause-circle' },
                'TRANSFERIDO':         { label: 'TRANSFERIDO',        cls: 'badge-transferido', icon: 'fa-exchange-alt' },
                'PRIMEIRO SOCORROS':   { label: 'PRIMEIROS SOCORROS', cls: 'badge-atestado',   icon: 'fa-first-aid' },
                'LICENÇA MATERNIDADE': { label: 'LIC. MATERNIDADE',   cls: 'badge-ferias',     icon: 'fa-baby' },
                'LICENÇA PATERNIDADE': { label: 'LIC. PATERNIDADE',   cls: 'badge-ferias',     icon: 'fa-baby' },
                'LICENÇA SEM VENCIMENTOS': { label: 'LIC. S/ VENC.',  cls: 'badge-ferias',     icon: 'fa-calendar-minus' },
                'JUSTIFICADA':         { label: 'FALTA JUSTIF.',      cls: 'badge-falta',      icon: 'fa-user-times' },
                'NÃO JUSTIFICADA':     { label: 'FALTA N/ JUSTIF.',   cls: 'badge-falta',      icon: 'fa-user-times' },
                'NA VALE':             { label: 'NA VALE',            cls: 'badge-treinamento',icon: 'fa-building' },
                'TRANSFERIDO':         { label: 'TRANSFERIDO',        cls: 'badge-compensacao',icon: 'fa-exchange-alt' },
                'COMPENSACAO':         { label: 'COMP. HORAS',        cls: 'badge-compensacao',icon: 'fa-clock' },
            };
            const tipo = statusBadgeMap[a.tipo] || { label: a.tipo || '—', cls: 'badge-ferias', icon: 'fa-calendar' };
            const ativa = a.dataInicio <= today && a.dataFim >= today;
            const duracao = DateUtils.diffDays(a.dataInicio, a.dataFim) + 1;
            const inits = avatarInitials(op.nome);
            const turmaLabel = op.turma ? `<span class="chip" style="font-size:10px;padding:1px 7px">${op.turma}</span>` : '—';
            return `
        <tr>
          <td>
            <div style="display:flex;align-items:center;gap:10px">
              <div style="width:32px;height:32px;border-radius:50%;background:var(--blue-dim);color:var(--blue-light);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0">${inits}</div>
              <div>
                <div class="td-name">${op.nome}</div>
                <div class="td-mat">${op.matricula}</div>
              </div>
            </div>
          </td>
          <td>${turmaLabel}</td>
          <td><span class="badge ${tipo.cls}"><i class="fas ${tipo.icon}"></i> ${tipo.label}</span></td>
          <td><span style="font-size:13px">${DateUtils.formatShort(a.dataInicio)}</span></td>
          <td><span style="font-size:13px">${DateUtils.formatShort(a.dataFim)}</span></td>
          <td>
            <span class="chip">${duracao} dia${duracao !== 1 ? 's' : ''}</span>
          </td>
          <td>
            ${ativa ? '<span class="badge badge-operando" style="background:var(--green-dim);color:var(--green-light);border-color:rgba(16,185,129,0.3)"><i class="fas fa-circle" style="font-size:7px"></i> Vigente</span>'
                    : '<span class="text-muted">Encerrado</span>'}
          </td>
          <td><span style="font-size:11px;color:var(--text-muted)">${a.observacao || '—'}</span></td>
          <td>
            <div style="display:flex;gap:6px">
              <button class="btn btn-outline btn-sm btn-icon" data-edit-id="${a.id}" title="Editar"><i class="fas fa-edit"></i></button>
              <button class="btn btn-danger btn-sm btn-icon" data-delete-id="${a.id}" title="Remover"><i class="fas fa-trash"></i></button>
            </div>
          </td>
        </tr>
      `;
        }).join('');

        if (all.length === 0) {
            tbody.innerHTML = `<tr><td colspan="9"><div class="empty-state"><i class="fas fa-calendar-times"></i><p>Nenhuma ausência encontrada</p></div></td></tr>`;
        }

        document.getElementById('aus-count').textContent = `${all.length} registro${all.length !== 1 ? 's' : ''}`;

        tbody.onclick = (e) => {
            const editBtn = e.target.closest('[data-edit-id]');
            const delBtn  = e.target.closest('[data-delete-id]');
            if (editBtn) Ausencias.openEdit(editBtn.dataset.editId);
            if (delBtn)  Ausencias.confirmDelete(delBtn.dataset.deleteId);
        };
    },

    openNew() {
        this.editingId = null;
        document.getElementById('aus-modal-title').textContent = 'Registrar Ausência';
        document.getElementById('aus-form').reset();
        this._populateModalOps('');
        document.getElementById('aus-inicio').value = DateUtils.hoje();
        Modal.open('aus-modal');
    },

    openEdit(id) {
        const a = DB.Ausencias.getAll().find(x => x.id === id);
        if (!a) return;
        this.editingId = id;
        document.getElementById('aus-modal-title').textContent = 'Editar Ausência';
        this._populateModalOps(a.operadorId);
        document.getElementById('aus-operador').value = a.operadorId;
        document.getElementById('aus-tipo').value = a.tipo;
        document.getElementById('aus-inicio').value = a.dataInicio;
        document.getElementById('aus-fim').value = a.dataFim;
        document.getElementById('aus-obs').value = a.observacao || '';
        Modal.open('aus-modal');
    },

    openQuickAdd(operadorId) {
        this.editingId = null;
        document.getElementById('aus-modal-title').textContent = 'Registrar Ausência';
        document.getElementById('aus-form').reset();
        this._populateModalOps(operadorId);
        document.getElementById('aus-operador').value = operadorId;
        document.getElementById('aus-inicio').value = DateUtils.hoje();
        Modal.open('aus-modal');
    },

    _populateModalOps(selectedId) {
        const ops = DB.Operadores.getAll().filter(o => o.ativo).sort((a, b) => a.nome.localeCompare(b.nome));
        document.getElementById('aus-operador').innerHTML =
            `<option value="">Selecione o operador</option>` +
            ops.map(o => `<option value="${o.id}" ${o.id === selectedId ? 'selected' : ''}>${o.nome} (${o.matricula})</option>`).join('');
    },

    save() {
        const data = {
            operadorId: document.getElementById('aus-operador').value,
            tipo: document.getElementById('aus-tipo').value,
            dataInicio: document.getElementById('aus-inicio').value,
            dataFim:    document.getElementById('aus-fim').value,
            observacao: (document.getElementById('aus-obs').value || '').trim().toUpperCase(),
        };
        if (!data.operadorId) { Toast.show('⚠️ Selecione o colaborador', 'error'); return; }
        if (!data.tipo)       { Toast.show('⚠️ Selecione o tipo de ausência', 'error'); return; }
        if (!data.dataInicio) { Toast.show('⚠️ Data de Início é obrigatória', 'error'); document.getElementById('aus-inicio').focus(); return; }
        if (!data.dataFim)    { Toast.show('⚠️ Data Final é obrigatória', 'error'); document.getElementById('aus-fim').focus(); return; }
        if (data.dataFim < data.dataInicio) {
            Toast.show('DATA DE RETORNO DEVE SER APÓS A DATA DE INÍCIO', 'error'); return;
        }
        if (this.editingId) {
            DB.Ausencias.update(this.editingId, data);
            Toast.show('Ausência atualizada com sucesso!');
        } else {
            DB.Ausencias.create(data);
            Toast.show('Ausência registrada com sucesso!');
        }
        Modal.close('aus-modal');
        if (Router.currentView === 'ausencias') this.renderTable();
        if (Router.currentView === 'dashboard') Dashboard.render();
        if (Router.currentView === 'ferias') Ferias.render();
        try { Calendario.draw(); } catch(e) {}
    },

    confirmDelete(id) {
        // Preenche o modal de justificativa
        const el = document.getElementById('aus-excluir-justificativa');
        if (el) el.value = '';
        // Salva id para usar no botão de confirmar
        const modal = document.getElementById('aus-excluir-modal');
        if (modal) modal.dataset.ausId = id;
        Modal.open('aus-excluir-modal');
    },

    executarExclusao() {
        const modal = document.getElementById('aus-excluir-modal');
        const id = modal && modal.dataset.ausId;
        const justificativa = (document.getElementById('aus-excluir-justificativa').value || '').trim().toUpperCase();
        if (!justificativa) {
            Toast.show('INFORME O MOTIVO DA EXCLUSÃO', 'error'); return;
        }
        DB.Ausencias.excluirComJustificativa(id, justificativa);
        Modal.close('aus-excluir-modal');
        Toast.show('Ausência removida e registrada no histórico');
        this.renderTable();
        this.renderTabelaExcluidas();
        try { Calendario.draw(); } catch(e) {}
        try { if (Router.currentView === 'ferias') Ferias.render(); } catch(e) {}
        try { if (Router.currentView === 'dashboard') Dashboard.render(); } catch(e) {}
    },

    renderTabelaExcluidas() {
        const tbody = document.getElementById('aus-excluidas-tbody');
        const countEl = document.getElementById('aus-excluidas-count');
        if (!tbody) return;

        const excluidas = DB.Ausencias.getExcluidas();
        const operadores = DB.Operadores.getAll();
        const opMap = {};
        operadores.forEach(o => { opMap[o.id] = o; });

        // Ordenar por data de exclusão mais recente
        excluidas.sort((a, b) => (b.dataExclusao || '').localeCompare(a.dataExclusao || ''));

        if (excluidas.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><i class="fas fa-check-circle"></i><p>Nenhuma ausência excluída</p></div></td></tr>`;
            if (countEl) countEl.textContent = '0 registros';
            return;
        }

        const fmt = d => d ? DateUtils.formatShort(d) : '—';
        const fmtDt = iso => {
            if (!iso) return '—';
            const d = new Date(iso);
            return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
        };

        tbody.innerHTML = excluidas.map(a => {
            const op = opMap[a.operadorId];
            const nome = op ? op.nome : '—';
            const mat = op ? op.matricula : '—';
            const turma = op ? (op.turma || '—') : '—';
            return `
            <tr>
              <td><div style="font-size:12px;font-weight:600">${nome}</div><div style="font-size:11px;color:var(--text-muted)">${mat}</div></td>
              <td><span class="chip" style="font-size:10px">${turma}</span></td>
              <td><span style="font-size:12px">${a.tipo || '—'}</span></td>
              <td><span style="font-size:12px">${fmt(a.dataInicio)}</span></td>
              <td><span style="font-size:12px">${fmt(a.dataFim)}</span></td>
              <td><span style="font-size:11px;color:var(--text-muted)">${fmtDt(a.dataExclusao)}</span></td>
              <td><span style="font-size:11px;color:var(--danger);font-weight:600">${a.justificativaExclusao || '—'}</span></td>
            </tr>`;
        }).join('');

        if (countEl) countEl.textContent = `${excluidas.length} registro${excluidas.length !== 1 ? 's' : ''}`;
    },

    exportar() {
        // Pega os dados atualmente filtrados
        let all = DB.Ausencias.getAll();
        const EXCLUIDOS = ['ferias', 'FÉRIAS', 'férias'];
        all = all.filter(a => !EXCLUIDOS.includes(a.tipo));

        const operadores = DB.Operadores.getAll();
        const opMap = {};
        operadores.forEach(o => { opMap[o.id] = o; });

        // Aplica os mesmos filtros ativos
        if (this.filterNome) {
            all = all.filter(a => {
                const op = opMap[a.operadorId];
                return op && op.nome.toUpperCase().includes(this.filterNome);
            });
        }
        if (this.filterTurma) {
            all = all.filter(a => {
                const op = opMap[a.operadorId];
                return op && (op.turma || '').toUpperCase() === this.filterTurma.toUpperCase();
            });
        }
        if (this.filterMes) {
            all = all.filter(a => a.dataInicio && a.dataInicio.startsWith(this.filterMes));
        }
        if (this.filterTipos.size > 0) {
            all = all.filter(a => {
                const t = (a.tipo || '').toUpperCase();
                return [...this.filterTipos].some(ft => ft.toUpperCase() === t);
            });
        }
        all.sort((a, b) => b.dataInicio.localeCompare(a.dataInicio));

        // Monta CSV com BOM UTF-8
        const BOM = '\uFEFF';
        const headers = ['MATRÍCULA','NOME','TURMA','CARGO','COORDENADOR','TIPO','DATA INÍCIO','DATA FIM','DURAÇÃO (DIAS)','OBSERVAÇÃO'];

        const fmt = d => {
            if (!d) return '';
            const [y, m, dd] = d.split('-');
            return `${dd}/${m}/${y}`;
        };

        const rows = all.map(a => {
            const op = opMap[a.operadorId] || {};
            const duracao = (a.dataInicio && a.dataFim)
                ? DateUtils.diffDays(a.dataInicio, a.dataFim) + 1
                : '';
            return [
                op.matricula || '',
                op.nome || '',
                op.turma || '',
                op.cargo || '',
                op.coordenador || '',
                a.tipo || '',
                fmt(a.dataInicio),
                fmt(a.dataFim),
                duracao,
                a.observacao || ''
            ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(';');
        });

        const csv = BOM + [headers.join(';'), ...rows].join('\r\n');

        // Usa data:URI para garantir funcionamento em file://, localhost e qualquer contexto
        const b64 = btoa(unescape(encodeURIComponent(csv)));
        const dataUri = `data:text/csv;charset=utf-8;base64,${b64}`;

        // Nome: PMO - AUSÊNCIAS - DD-MM-AAAA
        const hoje = new Date();
        const dd   = String(hoje.getDate()).padStart(2, '0');
        const mm   = String(hoje.getMonth() + 1).padStart(2, '0');
        const aaaa = hoje.getFullYear();
        const nomeArquivo = `PMO - AUSENCIAS - ${dd}-${mm}-${aaaa}.csv`;

        const link = document.createElement('a');
        link.href = dataUri;
        link.download = nomeArquivo;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        Toast.show(`Exportado: ${nomeArquivo}`);
    }
};

