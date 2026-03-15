/** operadores.js — CRUD de Colaboradores (v3 — schema PMO completo) */

/** Calcula "Xa Ym" a partir de uma data de admissão (YYYY-MM-DD) */
function tempoDeCasaStr(dataAdmissao) {
    if (!dataAdmissao) return '—';
    const inicio = new Date(dataAdmissao + 'T00:00:00');
    const hoje = new Date();
    let anos = hoje.getFullYear() - inicio.getFullYear();
    let meses = hoje.getMonth() - inicio.getMonth();
    if (meses < 0) { anos--; meses += 12; }
    if (anos < 0) return '< 1m';
    const partes = [];
    if (anos > 0) partes.push(`${anos}a`);
    if (meses > 0) partes.push(`${meses}m`);
    return partes.length ? partes.join(' ') : '< 1m';
}


const Operadores = {
    editingId: null,
    filter: '',
    turmaFilter: [],    // array de turmas selecionadas (vazio = todas)
    naturezaFilter: [], // array de naturezas selecionadas (vazio = todas)
    colView: 'basico', // 'basico' | 'equipamentos' | 'rh'

    render() {
        this.editingId = null;
        this.renderTable();
    },

    renderTable() {
        const all = DB.Operadores.getAtivos();
        const q = this.filter.toLowerCase();
        const filtered = all.filter(o => {
            const matchQ = !q ||
                (o.nome || '').toLowerCase().includes(q) ||
                (o.matricula || '').includes(q) ||
                (o.cargo || '').toLowerCase().includes(q) ||
                (o.turma || '').toLowerCase().includes(q) ||
                (o.coordenador || '').toLowerCase().includes(q) ||
                (o.gerencia || '').toLowerCase().includes(q);
            const matchT = this.turmaFilter.length === 0 ||
                this.turmaFilter.includes((o.turma || '').toUpperCase());
            const matchN = this.naturezaFilter.length === 0 ||
                this.naturezaFilter.includes((o.natureza || '').toUpperCase());
            return matchQ && matchT && matchN;
        });

        const today = DateUtils.hoje();

        const tbody = document.getElementById('op-tbody');
        const thead = document.getElementById('op-thead');
        if (!tbody || !thead) return;

        const view = this.colView;

        // Define min-width da tabela conforme a visão ativa
        const tableEl = tbody.closest('table');
        if (tableEl) {
            if (view === 'equipamentos') {
                // Cada coluna de equipamento ~100px + colaborador 220px + ações 80px
                tableEl.style.minWidth = (EQUIPAMENTOS_LISTA.length * 100 + 300) + 'px';
            } else if (view === 'rh') {
                tableEl.style.minWidth = '1100px';
            } else {
                tableEl.style.minWidth = '960px';
            }
        }

        if (view === 'basico') {
            thead.innerHTML = `<tr>
        <th>Colaborador</th><th>Cargo</th><th>Coordenador</th>
        <th>Gerência</th><th>Turma</th>
        <th>Status</th><th>Natureza</th><th>Ações</th>
      </tr>`;
            tbody.innerHTML = filtered.map(op => {
                const stAtiv = op.statusAtividades || 'OPERANDO';
                const inits = avatarInitials(op.nome);
                const natColor = op.natureza === 'ADM' ? 'var(--gold)' : 'var(--blue-light)';
                const stColor = stAtiv === 'OPERANDO' ? '#10B981'
                              : stAtiv === 'FÉRIAS' ? '#2563EB'
                              : stAtiv === 'ATESTADO' ? '#F59E0B'
                              : (stAtiv === 'RESTRITO' || stAtiv === 'RESTRITO PARCIAL') ? '#EF4444'
                              : stAtiv === 'TREINAMENTO' ? '#8B5CF6'
                              : '#6B7280';
                const stBadge = `<span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;background:${stColor}22;color:${stColor};border:1px solid ${stColor}55;white-space:nowrap">${stAtiv}</span>`;
                return `<tr>
          <td><div style="display:flex;align-items:center;gap:10px">
            ${op.fotoColaborador
                    ? `<img src="${op.fotoColaborador}" style="width:34px;height:34px;border-radius:50%;object-fit:cover;flex-shrink:0">`
                    : `<div style="width:34px;height:34px;border-radius:50%;background:var(--green-dim);color:var(--green-light);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0">${inits}</div>`}
            <div><div class="td-name">${op.nome}</div><div class="td-mat">${op.matricula}</div></div>
          </div></td>
          <td><span style="font-size:12px;color:var(--text-secondary)">${op.cargo || '—'}</span></td>
          <td><span style="font-size:12px;color:var(--text-secondary)">${op.coordenador || '—'}</span></td>
          <td><span style="font-size:12px;font-weight:600;color:var(--gold)">${op.gerencia || '—'}</span></td>
          <td><span class="chip">${op.turma || '—'}</span></td>
          <td>${stBadge}</td>
          <td><span style="font-size:11px;font-weight:700;color:${natColor}">${op.natureza || '—'}</span></td>
          <td><div style="display:flex;gap:5px">
            <button class="btn btn-outline btn-sm btn-icon" onclick="Operadores.openEdit('${op.id}')" title="Editar"><i class="fas fa-edit"></i></button>
            <button class="btn btn-danger btn-sm btn-icon" onclick="Operadores.confirmDelete('${op.id}','${op.nome.replace(/'/g, "\\'")}')" title="Remover"><i class="fas fa-trash"></i></button>
          </div></td>
        </tr>`;
            }).join('');
        }

        else if (view === 'equipamentos') {
            const eqs = EQUIPAMENTOS_LISTA;
            thead.innerHTML = `<tr>
        <th>Colaborador</th>
        ${eqs.map(e => `<th style="font-size:10px;white-space:nowrap">${e.label}</th>`).join('')}
        <th>Ações</th>
      </tr>`;
            tbody.innerHTML = filtered.map(op => {
                const cells = eqs.map(e => {
                    const val = op.equipamentos?.[e.key] || '';
                    const color = val === 'HABILITADO' ? 'var(--green-light)' : val === 'EM TREINAMENTO' ? 'var(--orange-light)' : val === 'RESTRITO' ? 'var(--red-light)' : 'var(--text-muted)';
                    const icon = val === 'HABILITADO' ? 'fa-check-circle' : val === 'EM TREINAMENTO' ? 'fa-spinner' : val === 'RESTRITO' ? 'fa-ban' : 'fa-minus';
                    return `<td style="text-align:center"><i class="fas ${icon}" style="color:${color};font-size:14px" title="${val || 'Não habilitado'}"></i></td>`;
                }).join('');
                return `<tr>
          <td><div class="td-name">${op.nome}</div><div class="td-mat">${op.matricula}</div></td>
          ${cells}
          <td><button class="btn btn-outline btn-sm btn-icon" onclick="Operadores.openEdit('${op.id}')"><i class="fas fa-edit"></i></button></td>
        </tr>`;
            }).join('');
        }

        else if (view === 'rh') {
            thead.innerHTML = `<tr>
        <th>Colaborador</th><th>Tempo de Casa</th><th>Data Nascimento</th>
        <th>Gênero</th><th>Status MDM</th>
        <th>ASO</th><th>RAC</th><th>CNH</th><th>Ações</th>
      </tr>`;
            tbody.innerHTML = filtered.map(op => {
                const vencClass = (d) => {
                    if (!d) return 'color:var(--text-muted)';
                    const diff = Math.ceil((new Date(d + 'T00:00:00') - new Date()) / 86400000);
                    return diff < 0 ? 'color:var(--red-light);font-weight:700' : diff <= 30 ? 'color:var(--orange-light);font-weight:700' : 'color:var(--text-secondary)';
                };
                return `<tr>
          <td><div class="td-name">${op.nome}</div><div class="td-mat">${op.matricula}</div></td>
          <td><span class="chip">${tempoDeCasaStr(op.tempoDeCasa)}</span></td>
          <td><span style="font-size:12px;color:var(--text-secondary)">${DateUtils.formatShort(op.dataNascimento) || '—'}</span></td>
          <td><span class="badge ${op.genero === 'F' ? 'badge-ferias' : 'badge-operando'}" style="font-size:11px">${op.genero === 'F' ? '<i class="fas fa-venus"></i> Feminino' : '<i class="fas fa-mars"></i> Masculino'}</span></td>
          <td><span class="chip" style="${op.statusMDM === 'Permanent' ? 'color:var(--green-light)' : op.statusMDM === 'Trainee Operacional' ? 'color:var(--blue-light)' : 'color:var(--orange-light)'}">${op.statusMDM || '—'}</span></td>
          <td><span style="font-size:12px;${vencClass(op.asoVencimento)}">${DateUtils.formatShort(op.asoVencimento) || '—'}</span></td>
          <td><span style="font-size:12px;${vencClass(op.racVencimento)}">${DateUtils.formatShort(op.racVencimento) || '—'}</span></td>
          <td><span style="font-size:12px;${vencClass(op.cnhVencimento)}">${DateUtils.formatShort(op.cnhVencimento) || '—'}</span></td>
          <td><button class="btn btn-outline btn-sm btn-icon" onclick="Operadores.openEdit('${op.id}')"><i class="fas fa-edit"></i></button></td>
        </tr>`;
            }).join('');
        }

        if (filtered.length === 0) {
            const cols = view === 'basico' ? 8 : view === 'rh' ? 9 : EQUIPAMENTOS_LISTA.length + 2;
            tbody.innerHTML = `<tr><td colspan="${cols}"><div class="empty-state"><i class="fas fa-users"></i><p>${q ? 'Nenhum resultado' : 'Nenhum colaborador cadastrado'}</p></div></td></tr>`;
        }
        document.getElementById('op-count').textContent = `${filtered.length} colaborador${filtered.length !== 1 ? 'es' : ''}`;
        try { this.renderCharts(); } catch(e) {}
    },

    // ── Multi-Select Dropdown: Turma ────────────────────
    toggleTurma(val, checked) {
        if (checked) {
            if (!this.turmaFilter.includes(val)) this.turmaFilter.push(val);
        } else {
            this.turmaFilter = this.turmaFilter.filter(v => v !== val);
        }
        this._updateDropdownLabel('op-turma-dropdown-btn', 'op-turma-dropdown',
            this.turmaFilter, 'Turma');
        this.renderTable();
    },

    clearTurma() {
        this.turmaFilter = [];
        document.querySelectorAll('#op-turma-dropdown input[type=checkbox]')
            .forEach(cb => cb.checked = false);
        this._updateDropdownLabel('op-turma-dropdown-btn', 'op-turma-dropdown',
            this.turmaFilter, 'Turma');
        this.renderTable();
    },

    // ── Multi-Select Dropdown: Natureza ─────────────────
    toggleNatureza(val, checked) {
        if (checked) {
            if (!this.naturezaFilter.includes(val)) this.naturezaFilter.push(val);
        } else {
            this.naturezaFilter = this.naturezaFilter.filter(v => v !== val);
        }
        this._updateDropdownLabel('op-nat-dropdown-btn', 'op-nat-dropdown',
            this.naturezaFilter, 'Natureza');
        this.renderTable();
    },

    clearNatureza() {
        this.naturezaFilter = [];
        document.querySelectorAll('#op-nat-dropdown input[type=checkbox]')
            .forEach(cb => cb.checked = false);
        this._updateDropdownLabel('op-nat-dropdown-btn', 'op-nat-dropdown',
            this.naturezaFilter, 'Natureza');
        this.renderTable();
    },

    // ── Helper: atualiza label do botão do dropdown ──────
    _updateDropdownLabel(btnId, dropdownId, arr, label) {
        const btn = document.getElementById(btnId);
        if (!btn) return;
        const badge = document.getElementById(btnId + '-badge');
        if (arr.length === 0) {
            btn.querySelector('.op-dd-label').textContent = label;
            if (badge) badge.style.display = 'none';
            btn.classList.remove('has-selection');
        } else {
            btn.querySelector('.op-dd-label').textContent =
                arr.length === 1 ? arr[0] : arr.join(', ');
            if (badge) { badge.textContent = arr.length; badge.style.display = 'inline-flex'; }
            btn.classList.add('has-selection');
        }
    },

    // ── Abre/fecha dropdown (toggle) ─────────────────────
    _toggleDropdown(panelId, btnId) {
        const panel = document.getElementById(panelId);
        const btn   = document.getElementById(btnId);
        if (!panel || !btn) return;

        // Fecha todos os outros painéis abertos
        document.querySelectorAll('.op-multiselect-panel.open').forEach(p => {
            if (p.id !== panelId) {
                p.classList.remove('open');
                const b = p.previousElementSibling;
                if (b) b.classList.remove('open');
            }
        });

        const isOpen = panel.classList.contains('open');
        panel.classList.toggle('open', !isOpen);
        btn.classList.toggle('open', !isOpen);
    },

    setView(v) {
        this.colView = v;
        document.querySelectorAll('.view-tab').forEach(el => el.classList.remove('active'));
        document.getElementById(`vtab-${v}`)?.classList.add('active');
        this.renderTable();
    },

    openNew() {
        this.editingId = null;
        document.getElementById('op-modal-title').textContent = 'Novo Colaborador';
        document.getElementById('op-form').reset();
        // Reset photo previews
        this._resetPhotoPreview('foto-colaborador-preview', 'foto-colaborador-icon');
        this._resetPhotoPreview('foto-cnh-preview', 'foto-cnh-icon');
        // Reset licença
        this.onStatusChange('OPERANDO');
        // Default gerencia
        const gerEl = document.getElementById('op-gerencia');
        if (gerEl) gerEl.value = 'GER OP. MINA EIXO N4';
        this._buildCoordDropdown('');
        this._buildEquipamentos({});
        Modal.open('op-modal');
    },

    openEdit(id) {
        const op = DB.Operadores.getById(id);
        if (!op) return;
        this.editingId = id;
        document.getElementById('op-modal-title').textContent = 'Editar Colaborador';
        document.getElementById('op-matricula').value = op.matricula || '';
        document.getElementById('op-nome').value = op.nome || '';
        document.getElementById('op-cargo').value = op.cargo || '';
        document.getElementById('op-gerencia').value = op.gerencia || 'GER OP. MINA EIXO N4';
        document.getElementById('op-turma').value = op.turma || '';
        document.getElementById('op-natureza').value = op.natureza || '';
        document.getElementById('op-status-atividades').value = op.statusAtividades || 'OPERANDO';
        this.onStatusChange(op.statusAtividades || 'OPERANDO');
        // Férias
        if (document.getElementById('op-ferias-inicio')) document.getElementById('op-ferias-inicio').value = op.feriasInicio || '';
        if (document.getElementById('op-ferias-dias'))   document.getElementById('op-ferias-dias').value   = op.feriasDias   || '';
        if (document.getElementById('op-ferias-fim'))    document.getElementById('op-ferias-fim').value    = op.feriasFim    || '';
        if (document.getElementById('op-restrito-inicio')) document.getElementById('op-restrito-inicio').value = op.restritoInicio || '';
        document.getElementById('op-licenca-inicio').value = op.licencaInicio || '';
        document.getElementById('op-licenca-fim').value = op.licencaFim || '';
        document.getElementById('op-movimentacao-dt').value = op.dataMovimentacao || '';
        document.getElementById('op-obs').value = op.observacoes || '';
        document.getElementById('op-tempo-casa').value = op.tempoDeCasa || '';
        document.getElementById('op-nascimento').value = op.dataNascimento || '';
        document.getElementById('op-genero').value = op.genero || '';
        document.getElementById('op-mdm').value = op.statusMDM || '';
        document.getElementById('op-aso').value = op.asoVencimento || '';
        document.getElementById('op-rac').value = op.racVencimento || '';
        document.getElementById('op-cnh').value = op.cnhVencimento || '';
        this._buildCoordDropdown(op.coordenador || '');
        // Photo previews
        this._setPhotoPreview('foto-colaborador-preview', 'foto-colaborador-icon', op.fotoColaborador);
        this._setPhotoPreview('foto-cnh-preview', 'foto-cnh-icon', op.fotoCNH);
        this._buildEquipamentos(op.equipamentos || {});
        Modal.open('op-modal');
    },

    onStatusChange(val) {
        // Licença: mostra campos de início/fim
        const licencaStatuses = ['LICEN\u00c7A PATERNIDADE', 'LICEN\u00c7A MATERNIDADE'];
        const elLic = document.getElementById('op-licenca-datas');
        if (elLic) {
            if (licencaStatuses.includes(val)) {
                elLic.style.display = 'block';
            } else {
                elLic.style.display = 'none';
                document.getElementById('op-licenca-inicio').value = '';
                document.getElementById('op-licenca-fim').value = '';
            }
        }

        // Desligado / Transferido: mostra data da movimentação
        const movStatuses = ['DESLIGADO', 'TRANSFERIDO'];
        const elMov = document.getElementById('op-movimentacao-data');
        const lblMov = document.getElementById('op-movimentacao-label');
        if (elMov) {
            if (movStatuses.includes(val)) {
                elMov.style.display = 'block';
                if (lblMov) lblMov.textContent = val === 'DESLIGADO'
                    ? '\uD83D\uDCC5 Data do Desligamento'
                    : '\uD83D\uDCC5 Data da Transfer\u00eancia';
            } else {
                elMov.style.display = 'none';
                document.getElementById('op-movimentacao-dt').value = '';
            }
        }


        // Restrito / Restrito Parcial: mostra campo de data inicio
        const restritoStatuses = ['RESTRITO', 'RESTRITO PARCIAL'];
        const elRestrito = document.getElementById('op-restrito-data');
        if (elRestrito) {
            if (restritoStatuses.includes(val)) {
                elRestrito.style.display = 'block';
            } else {
                elRestrito.style.display = 'none';
                const ri = document.getElementById('op-restrito-inicio');
                if (ri) ri.value = '';
            }
        }

        // Ferias: mostra campos de início, dias e fim calculado
        const elFerias = document.getElementById('op-ferias-datas');
        if (elFerias) {
            if (val === 'F\u00c9RIAS') {
                elFerias.style.display = 'block';
            } else {
                elFerias.style.display = 'none';
                const fi = document.getElementById('op-ferias-inicio');
                const fd = document.getElementById('op-ferias-dias');
                const ff = document.getElementById('op-ferias-fim');
                if (fi) fi.value = '';
                if (fd) fd.value = '';
                if (ff) ff.value = '';
            }
        }
    },

    calcFeriasFim() {
        const inicio = document.getElementById('op-ferias-inicio')?.value;
        const dias   = parseInt(document.getElementById('op-ferias-dias')?.value || '0', 10);
        const fimEl  = document.getElementById('op-ferias-fim');
        if (!fimEl) return;
        if (!inicio || !dias || dias < 1) { fimEl.value = ''; return; }
        const d = new Date(inicio + 'T00:00:00');
        d.setDate(d.getDate() + dias - 1);
        fimEl.value = d.toISOString().split('T')[0];
    },

    _buildCoordDropdown(selected) {
        const sel = document.getElementById('op-coordenador');
        if (!sel) return;
        sel.innerHTML = '<option value="">Selecione o coordenador</option>' +
            COORDENADORES.map(c =>
                `<option value="${c}" ${c === selected ? 'selected' : ''}>${c}</option>`
            ).join('');
    },

    _buildEquipamentos(vals) {
        const container = document.getElementById('op-equipamentos-grid');
        container.innerHTML = EQUIPAMENTOS_LISTA.map(e => {
            const v = vals[e.key] || '';
            return `
        <div style="display:flex;flex-direction:column;gap:4px">
          <label class="form-label" style="font-size:10px">${e.label}</label>
          <select class="form-control" style="font-size:12px;padding:6px 8px" id="eq-${e.key}">
            <option value="" ${!v ? 'selected' : ''}>—</option>
            <option value="HABILITADO" ${v === 'HABILITADO' ? 'selected' : ''}>✅ Habilitado</option>
            <option value="EM TREINAMENTO" ${v === 'EM TREINAMENTO' ? 'selected' : ''}>🔄 Em Treinamento</option>
            <option value="RESTRITO" ${v === 'RESTRITO' || v === 'SUSPENSO' ? 'selected' : ''}>⚠️ Restrito</option>
          </select>
        </div>`;
        }).join('');
    },

    /** Preview de foto ao selecionar arquivo */
    previewFoto(input, previewId, iconId) {
        const file = input.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = e => {
            const img = document.getElementById(previewId);
            const icon = document.getElementById(iconId);
            if (img) { img.src = e.target.result; img.style.display = 'block'; }
            if (icon) icon.style.display = 'none';
        };
        reader.readAsDataURL(file);
    },

    _setPhotoPreview(previewId, iconId, src) {
        const img = document.getElementById(previewId);
        const icon = document.getElementById(iconId);
        if (img && src) { img.src = src; img.style.display = 'block'; if (icon) icon.style.display = 'none'; }
        else { if (img) { img.src = ''; img.style.display = 'none'; } if (icon) icon.style.display = ''; }
    },

    _resetPhotoPreview(previewId, iconId) {
        const img = document.getElementById(previewId);
        const icon = document.getElementById(iconId);
        if (img) { img.src = ''; img.style.display = 'none'; }
        if (icon) icon.style.display = '';
        // Reset the file input
        const inputMap = { 'foto-colaborador-preview': 'input-foto-colaborador', 'foto-cnh-preview': 'input-foto-cnh' };
        const inp = document.getElementById(inputMap[previewId]);
        if (inp) inp.value = '';
    },

    /** Lê base64 de um input[type=file] */
    _readFileAsBase64(inputId) {
        return new Promise(resolve => {
            const input = document.getElementById(inputId);
            if (!input || !input.files || !input.files[0]) return resolve('');
            const reader = new FileReader();
            reader.onload = e => resolve(e.target.result);
            reader.readAsDataURL(input.files[0]);
        });
    },

    async save() {
        const equipamentos = {};
        EQUIPAMENTOS_LISTA.forEach(e => {
            equipamentos[e.key] = document.getElementById(`eq-${e.key}`)?.value || '';
        });

        const matricula = document.getElementById('op-matricula').value.trim();
        const nome = document.getElementById('op-nome').value.trim();
        if (!matricula || !nome) { Toast.show('Matrícula e Nome são obrigatórios', 'error'); return; }

        // Validação: férias exige data início e quantidade de dias
        const statusAtv = document.getElementById('op-status-atividades').value;
        if (statusAtv === 'FÉRIAS') {
            const feriasInicio = document.getElementById('op-ferias-inicio')?.value;
            const feriasDias   = document.getElementById('op-ferias-dias')?.value;
            if (!feriasInicio) {
                Toast.show('⚠️ Data de Início das Férias é obrigatória', 'error');
                document.getElementById('op-ferias-inicio').focus();
                return;
            }
            if (!feriasDias || parseInt(feriasDias) < 1) {
                Toast.show('⚠️ Quantidade de Dias é obrigatória', 'error');
                document.getElementById('op-ferias-dias').focus();
                return;
            }
        }
        // Validação: restrito/restrito parcial exige data início
        if (statusAtv === 'RESTRITO' || statusAtv === 'RESTRITO PARCIAL') {
            const restritoInicio = document.getElementById('op-restrito-inicio')?.value;
            if (!restritoInicio) {
                Toast.show('⚠️ Data de Início do Restrito é obrigatória', 'error');
                document.getElementById('op-restrito-inicio').focus();
                return;
            }
        }

        // Validação de duplicidade de matrícula
        const existente = DB.Operadores.getByMatricula(matricula);
        if (existente && existente.id !== this.editingId) {
            Toast.show(`Matrícula ${matricula} já cadastrada para ${existente.nome}`, 'error');
            return;
        }

        // Validação de duplicidade de nome
        const nomeNorm = nome.toUpperCase().replace(/\s+/g, ' ').trim();
        const nomeDupl = DB.Operadores.getAll().find(o =>
            o.id !== this.editingId &&
            o.nome.toUpperCase().replace(/\s+/g, ' ').trim() === nomeNorm
        );
        if (nomeDupl) {
            Toast.show(`Nome "${nome}" já cadastrado (Matrícula: ${nomeDupl.matricula})`, 'error');
            return;
        }

        // Ler fotos (base64) — usa foto existente se não houver nova
        const novaFotoColab = await this._readFileAsBase64('input-foto-colaborador');
        const novaFotoCNH = await this._readFileAsBase64('input-foto-cnh');
        const anterior = this.editingId ? DB.Operadores.getById(this.editingId) : null;
        const fotoColaborador = novaFotoColab || (anterior?.fotoColaborador || '');
        const fotoCNH = novaFotoCNH || (anterior?.fotoCNH || '');

        const data = {
            matricula,
            nome,
            cargo: document.getElementById('op-cargo').value,
            coordenador: document.getElementById('op-coordenador').value,
            gerencia: document.getElementById('op-gerencia').value || 'GER OP. MINA EIXO N4',
            turma: document.getElementById('op-turma').value,
            natureza: document.getElementById('op-natureza').value,
            statusAtividades: document.getElementById('op-status-atividades').value,
            licencaInicio: document.getElementById('op-licenca-inicio')?.value || '',
            licencaFim: document.getElementById('op-licenca-fim')?.value || '',
            feriasInicio: document.getElementById('op-ferias-inicio')?.value || '',
            feriasDias:   document.getElementById('op-ferias-dias')?.value   || '',
            feriasFim:    document.getElementById('op-ferias-fim')?.value    || '',
            restritoInicio: document.getElementById('op-restrito-inicio')?.value || '',
            dataMovimentacao: document.getElementById('op-movimentacao-dt')?.value || '',
            observacoes: document.getElementById('op-obs').value.trim(),
            tempoDeCasa: document.getElementById('op-tempo-casa').value,
            dataNascimento: document.getElementById('op-nascimento').value,
            genero: document.getElementById('op-genero').value,
            statusMDM: document.getElementById('op-mdm').value,
            asoVencimento: document.getElementById('op-aso').value,
            racVencimento: document.getElementById('op-rac').value,
            cnhVencimento: document.getElementById('op-cnh').value,
            fotoColaborador,
            fotoCNH,
            equipamentos,
        };

        if (this.editingId) {
            DB.Operadores.update(this.editingId, data);
            // Atualiza situação conforme status
            const status = data.statusAtividades || '';
            if (status === 'TRANSFERIDO') {
                DB.Operadores.update(this.editingId, { situacao: 'transferido' });
                Toast.show('Colaborador movido para Transferidos!');
            } else if (status === 'DESLIGADO') {
                DB.Operadores.update(this.editingId, { situacao: 'desligado' });
                Toast.show('Colaborador movido para Desligados!');
            } else {
                DB.Operadores.update(this.editingId, { situacao: 'ativo', ativo: true });
                Toast.show('Colaborador atualizado com sucesso!');
            }

            // Se marcado como FÉRIAS com datas: cria/atualiza ausência automaticamente
            if (status === 'FÉRIAS' && data.feriasInicio) {
                const fimFerias = data.feriasFim || data.feriasInicio;
                // Remove ausências de férias ativas para este operador (evita duplicidade)
                const ausExist = DB.Ausencias.getAll().filter(a =>
                    a.operadorId === this.editingId &&
                    (a.tipo === 'FÉRIAS' || a.tipo === 'ferias') &&
                    a._autoFerias
                );
                ausExist.forEach(a => DB.Ausencias.delete(a.id));
                // Cria nova
                DB.Ausencias.create({
                    operadorId: this.editingId,
                    tipo: 'FÉRIAS',
                    dataInicio: data.feriasInicio,
                    dataFim: fimFerias,
                    observacao: `Férias registradas pelo Efetivo`,
                    _autoFerias: true
                });
            }
        } else {
            const novoOp = DB.Operadores.create(data);
            Toast.show('Colaborador cadastrado com sucesso!');
            // Se novo colaborador já começa em FÉRIAS com datas
            if (data.statusAtividades === 'FÉRIAS' && data.feriasInicio && novoOp) {
                DB.Ausencias.create({
                    operadorId: novoOp.id,
                    tipo: 'FÉRIAS',
                    dataInicio: data.feriasInicio,
                    dataFim: data.feriasFim || data.feriasInicio,
                    observacao: `Férias registradas pelo Efetivo`,
                    _autoFerias: true
                });
            }
        }
        Modal.close('op-modal');
        this.renderTable();
        // Sincroniza views que dependem do efetivo
        try { if (typeof Dashboard    !== 'undefined') Dashboard.render();    } catch(e) {}
        try { if (typeof Ferias       !== 'undefined') { Ferias.render(); if (typeof Calendario !== 'undefined') Calendario.render(); } } catch(e) {}
        try { if (typeof Vencimentos  !== 'undefined') Vencimentos.render();  } catch(e) {}
        try { if (typeof Aniversarios !== 'undefined') Aniversarios.render(); } catch(e) {}
        try { if (typeof Ferramentas  !== 'undefined') Ferramentas.render();  } catch(e) {}
    },

    download(id, field) {
        const op = id ? DB.Operadores.getById(id) : null;
        if (!op) { Toast.show('Salve o colaborador antes de baixar', 'info'); return; }
        const b64 = op[field];
        if (!b64) { Toast.show('Nenhuma imagem disponível', 'error'); return; }
        const a = document.createElement('a');
        a.href = b64;
        const ext = b64.split(';')[0].split('/')[1] || 'jpg';
        a.download = `${field}_${op.nome.replace(/\s+/g, '_')}.${ext}`;
        a.click();
    },

    confirmDelete(id, nome) {
        this._pendingDeleteId = id;
        document.getElementById('modal-excluir-msg').textContent = `Tem certeza que deseja excluir "${nome}"? Esta ação é registrada.`;
        document.getElementById('modal-excluir-motivo').value = '';
        Modal.open('modal-excluir');
    },

    _confirmarExclusao() {
        const motivo = document.getElementById('modal-excluir-motivo').value.trim().toUpperCase();
        if (!motivo) { Toast.show('Informe o motivo da exclusão', 'error'); return; }
        DB.Operadores.excluir(this._pendingDeleteId, motivo);
        Toast.show('Colaborador movido para Excluídos');
        Modal.close('modal-excluir');
        this._pendingDeleteId = null;
        this.renderTable();
        try { if (typeof Excluidos !== 'undefined') Excluidos.render(); } catch(e) {}
    },

    // (filterNatureza replaced by toggleNatureza above)

    _charts: {},

    renderCharts() {
        const all = DB.Operadores.getAtivos();
        const turmas = [...new Set(all.map(o => o.turma || 'S/T'))].sort();
        const colors = ['#3B82F6','#10B981','#F59E0B','#EF4444','#8B5CF6','#EC4899','#06B6D4'];

        const countBy = (arr, key, val, turma) =>
            arr.filter(o => o[key] === val && (turma === 'TOTAL' || (o.turma || 'S/T') === turma)).length;

        // Dados de Mulheres por turma
        const mulheresDados = turmas.map(t => countBy(all, 'genero', 'F', t));
        const mulheresTotal = all.filter(o => o.genero === 'F').length;

        // Dados de PCD por turma (statusMDM = 'PCD' ou 'PCD - Suspended')
        const pdcDados = turmas.map(t =>
            all.filter(o => (o.turma || 'S/T') === t && (o.statusMDM === 'PCD' || o.statusMDM === 'PCD - Suspended')).length
        );
        const pdcTotal = all.filter(o => o.statusMDM === 'PCD' || o.statusMDM === 'PCD - Suspended').length;

        this._renderChart('chart-mulheres', 'bar',
            turmas, mulheresDados, '#EC4899',
            `Mulheres por Turma — Total: ${mulheresTotal}`
        );
        this._renderChart('chart-pdc', 'bar',
            turmas, pdcDados, '#8B5CF6',
            `PCD por Turma — Total: ${pdcTotal}`
        );
    },

    _renderChart(canvasId, type, labels, data, color, label) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        if (this._charts[canvasId]) { this._charts[canvasId].destroy(); }

        // Plugin: rótulo de dados acima de cada barra
        const dataLabelsPlugin = {
            id: 'barLabelsOp_' + canvasId,
            afterDatasetsDraw(chart) {
                const { ctx: c, scales: { x, y } } = chart;
                chart.data.datasets.forEach((dataset, di) => {
                    chart.getDatasetMeta(di).data.forEach((bar, i) => {
                        const v = dataset.data[i];
                        if (!v) return;
                        c.save();
                        c.font = 'bold 12px Inter, sans-serif';
                        c.fillStyle = '#F1F5F9';
                        c.shadowColor = 'rgba(0,0,0,0.6)';
                        c.shadowBlur = 3;
                        c.textAlign = 'center';
                        c.textBaseline = 'bottom';
                        c.fillText(`${v}`, bar.x, bar.y - 4);
                        c.restore();
                    });
                });
            }
        };

        this._charts[canvasId] = new Chart(canvas, {
            type,
            data: {
                labels,
                datasets: [{
                    label,
                    data,
                    backgroundColor: color + 'BB',
                    borderColor: color,
                    borderWidth: 2,
                    borderRadius: 6,
                }]
            },
            plugins: [dataLabelsPlugin],
            options: {
                responsive: true, maintainAspectRatio: false,
                layout: { padding: { top: 24 } },
                plugins: {
                    legend: { display: true, labels: { color: '#94A3B8', font: { size: 11 } } },
                    tooltip: {
                        callbacks: {
                            label: ctx => ` ${ctx.parsed.y} colaborador${ctx.parsed.y !== 1 ? 'es' : ''}`
                        }
                    }
                },
                scales: {
                    x: { ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
                    y: { ticks: { color: '#94A3B8', stepSize: 1 }, grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true }
                }
            }
        });
    },

    search(q) { this.filter = q; this.renderTable(); }
};

// ── Fecha dropdowns ao clicar fora ────────────────────────
document.addEventListener('click', function(e) {
    if (!e.target.closest('.op-multiselect')) {
        document.querySelectorAll('.op-multiselect-panel.open').forEach(function(p) {
            p.classList.remove('open');
            const btn = p.previousElementSibling;
            if (btn) btn.classList.remove('open');
        });
    }
});
