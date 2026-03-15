/** relatorios.js — Relatórios, Exportação e Importação de Planilha PMO */

// ── IMPORTAÇÃO DE PLANILHA PMO ─────────────────────────────────────────
const Importacao = {
    dadosPreview: [],

    render() {
        this.dadosPreview = [];
        document.getElementById('imp-results').style.display = 'none';
        const fi = document.getElementById('imp-file');
        if (fi) fi.value = '';
    },

    handleFile(input) {
        const file = input.files[0];
        if (!file) return;
        if (!file.name.match(/\.(xlsx|xls|csv)$/i)) {
            Toast.show('Formato inválido. Use .xlsx, .xls ou .csv', 'error'); return;
        }
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const wb = XLSX.read(data, { type: 'array', cellDates: true });
                const ws = wb.Sheets[wb.SheetNames[0]];
                const json = XLSX.utils.sheet_to_json(ws, { defval: '', raw: false });
                this.processRows(json);
            } catch (err) {
                Toast.show('Erro ao ler planilha: ' + err.message, 'error');
            }
        };
        reader.readAsArrayBuffer(file);
    },

    // Mapeamento exato das colunas do PMO
    _colMap: {
        // Identificação
        matricula: ['Matricula', 'Matrícula', 'MAT', 'mat', 'Matricula\t'],
        nome: ['Nome', 'NOME', 'name'],
        cargo: ['Cargo', 'CARGO', 'Função', 'Funcao'],
        supervisor: ['Supervisor', 'SUPERVISOR'],
        gerencia: ['Gerência', 'Gerencia', 'GERÊNCIA', 'GERENCIA'],
        turma: ['Turma', 'TURMA'],
        natureza: ['Natureza \n(ADM OU OPERACIONAL)', 'Natureza (ADM OU OPERACIONAL)', 'Natureza', 'NATUREZA'],
        // Status / Atividades
        statusAtividades: ['Status de Atividades', 'STATUS DE ATIVIDADES', 'Status'],
        observacoes: ['Observações', 'Observacoes', 'Obs', 'OBSERVAÇÕES'],
        diasAtestado: ['n° dias de atestado', 'n° Dias de Atestado', 'Dias Atestado', 'dias atestado'],
        dataInicioFerias: ['Data Inicio(Férias)', 'Data Inicio(Ferias)', 'Data Início (Férias)', 'Inicio Ferias'],
        dataRetornoFerias: ['Data Retorno (Férias)', 'Data Retorno (Ferias)', 'Data Retorno Ferias', 'Retorno Ferias'],
        // RH
        tempoDeCasa: ['Tempo de casa', 'Tempo de Casa', 'TEMPO DE CASA'],
        dataNascimento: ['Data Nascimento', 'Data de Nascimento', 'DATA NASCIMENTO', 'Nascimento'],
        genero: ['GÊNERO', 'Gênero', 'Genero', 'GENERO', 'Sexo'],
        statusMDM: ['Status MDM', 'STATUS MDM', 'MDM'],
        // Equipamentos (chave PMO → chave interna)
        eq_793CD: ['793CD'],
        eq_794AC: ['794AC'],
        eq_797F: ['797F'],
        eq_930E: ['930E'],
        eq_830ACDC: ['830AC/DC', '830AC_DC'],
        eq_ESC_BUC_495: ['ESC BUCYRUS 495HR'],
        eq_ESC_CAT: ['ESC CAT 7495'],
        eq_ESC_BUC_495_2: ['ESC BUCYRUS 495HR²', 'ESC BUCYRUS 495HR2'],
        eq_ESC_BUC_395: ['ESC BUCYRUS 395HR'],
        eq_PC8000: ['PC 8000 KP'],
        eq_PC2000: ['PC 2000'],
        eq_PA: ['PÁ CARR LETOUR', 'PA CARR LETOUR'],
        eq_MEGA: ['MEGA TANK 785D'],
        eq_CAT777: [' CAT 777 F/G', 'CAT 777 F/G'],
        eq_HITACHI: ['ESC HITACHI 2600-7'],
        eq_XCMG: ['ES  XCMG XE 2000', 'ES XCMG XE 2000'],
        eq_reserva: ['Coluna reserva 4'],
    },

    _findVal(row, alternatives) {
        for (const key of alternatives) {
            if (row[key] !== undefined && row[key] !== '') return String(row[key]).trim();
        }
        return '';
    },

    processRows(rows) {
        if (rows.length === 0) { Toast.show('Planilha vazia', 'error'); return; }

        const m = this._colMap;
        this.dadosPreview = rows.slice(0, 500).map((row, i) => {
            const r = {
                _linha: i + 2,
                matricula: this._findVal(row, m.matricula),
                nome: this._findVal(row, m.nome),
                cargo: this._findVal(row, m.cargo),
                supervisor: this._findVal(row, m.supervisor),
                gerencia: this._findVal(row, m.gerencia),
                turma: this._findVal(row, m.turma),
                natureza: this._findVal(row, m.natureza),
                statusAtividades: this._findVal(row, m.statusAtividades) || 'OPERANDO',

                observacoes: this._findVal(row, m.observacoes),
                diasAtestado: parseInt(this._findVal(row, m.diasAtestado)) || 0,
                dataInicioFerias: this._findVal(row, m.dataInicioFerias),
                dataRetornoFerias: this._findVal(row, m.dataRetornoFerias),
                tempoDeCasa: this._findVal(row, m.tempoDeCasa),
                dataNascimento: this._findVal(row, m.dataNascimento),
                genero: this._findVal(row, m.genero),
                statusMDM: this._findVal(row, m.statusMDM),
                equipamentos: {
                    '793CD': this._findVal(row, m.eq_793CD),
                    '794AC': this._findVal(row, m.eq_794AC),
                    '797F': this._findVal(row, m.eq_797F),
                    '930E': this._findVal(row, m.eq_930E),
                    '830AC_DC': this._findVal(row, m.eq_830ACDC),
                    'ESC_BUCYRUS_495HR': this._findVal(row, m.eq_ESC_BUC_495),
                    'ESC_CAT_7495': this._findVal(row, m.eq_ESC_CAT),
                    'ESC_BUCYRUS_495HR2': this._findVal(row, m.eq_ESC_BUC_495_2),
                    'ESC_BUCYRUS_395HR': this._findVal(row, m.eq_ESC_BUC_395),
                    'PC_8000_KP': this._findVal(row, m.eq_PC8000),
                    'PC_2000': this._findVal(row, m.eq_PC2000),
                    'PA_CARR_LETOUR': this._findVal(row, m.eq_PA),
                    'MEGA_TANK_785D': this._findVal(row, m.eq_MEGA),
                    'CAT_777_FG': this._findVal(row, m.eq_CAT777),
                    'ESC_HITACHI_2600_7': this._findVal(row, m.eq_HITACHI),
                    'ES_XCMG_XE_2000': this._findVal(row, m.eq_XCMG),
                    'RESERVA4': this._findVal(row, m.eq_reserva),
                }
            };
            return r;
        }).filter(r => r.nome || r.matricula);

        this.renderPreview();
    },

    renderPreview() {
        const el = document.getElementById('imp-results');
        const tbody = document.getElementById('imp-tbody');
        const info = document.getElementById('imp-info');
        if (!el || !tbody) return;

        const total = this.dadosPreview.length;
        const comEq = this.dadosPreview.filter(r => Object.values(r.equipamentos).some(v => v)).length;

        info.innerHTML = `
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px">
        <span class="chip"><i class="fas fa-table"></i> ${total} operadores detectados</span>
        <span class="chip" style="color:var(--green-light)"><i class="fas fa-cog"></i> ${comEq} com dados de equipamentos</span>
        <span class="chip" style="color:var(--gold)"><i class="fas fa-info-circle"></i> Duplicatas (mesma matrícula) serão atualizadas</span>
      </div>`;

        tbody.innerHTML = this.dadosPreview.slice(0, 10).map(r => {
            const eqCount = Object.values(r.equipamentos).filter(v => v && v !== '').length;
            return `<tr>
        <td class="td-mat">${r.matricula || '—'}</td>
        <td class="td-name">${r.nome || '—'}</td>
        <td style="font-size:12px;color:var(--text-secondary)">${r.cargo || '—'}</td>
        <td><span class="chip">${r.supervisor || '—'}</span></td>
        <td><span class="chip">${r.gerencia || '—'}</span></td>
        <td>${badgeStatus(r.statusAtividades === 'Operando' ? 'operando' : r.statusAtividades === 'Férias' ? 'ferias' : r.statusAtividades === 'Atestado Médico' ? 'atestado' : r.statusAtividades === 'Em Treinamento' ? 'treinamento' : 'afastamento')}</td>
        <td style="text-align:center"><span class="chip">${eqCount} eq.</span></td>
      </tr>`;
        }).join('');
        if (total > 10) tbody.innerHTML += `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);font-size:12px;padding:10px">... e mais ${total - 10} linhas</td></tr>`;

        el.style.display = 'block';
        document.getElementById('imp-thead').innerHTML = `<tr><th>Matrícula</th><th>Nome</th><th>Cargo</th><th>Supervisor</th><th>Gerência</th><th>Status</th><th>Equipamentos</th></tr>`;
    },

    confirmarImportacao() {
        if (!this.dadosPreview.length) { Toast.show('Nenhum dado para importar', 'error'); return; }
        const novos = DB.Operadores.importBulk(this.dadosPreview);
        Toast.show(`Importação concluída! ${novos} novos e ${this.dadosPreview.length - novos} atualizados.`);
        document.getElementById('imp-results').style.display = 'none';
        this.dadosPreview = [];
        document.getElementById('imp-file').value = '';
    }
};

/** relatorios.js — Relatórios */
const Relatorios = {
    render() {
        this._setDefaultDates();
    },

    _setDefaultDates() {
        const hoje = DateUtils.hoje();
        const primeiroDia = hoje.substring(0, 7) + '-01';
        const el1 = document.getElementById('rel-inicio');
        const el2 = document.getElementById('rel-fim');
        if (el1 && !el1.value) el1.value = primeiroDia;
        if (el2 && !el2.value) el2.value = hoje;
    },

    gerarRelatorio() {
        const inicio = document.getElementById('rel-inicio').value;
        const fim = document.getElementById('rel-fim').value;
        const tipo = document.getElementById('rel-tipo').value;
        if (!inicio || !fim) { Toast.show('Defina o período', 'error'); return; }
        if (fim < inicio) { Toast.show('Data fim deve ser após data início', 'error'); return; }

        let ausencias = DB.Ausencias.getByPeriodo(inicio, fim);
        if (tipo) ausencias = ausencias.filter(a => a.tipo === tipo);

        const operadores = DB.Operadores.getAll();
        const opMap = {};
        operadores.forEach(o => { opMap[o.id] = o; });

        const turnos = DB.Turnos.getAll();
        const turnoMap = {};
        turnos.forEach(t => { turnoMap[t.id] = t; });

        const rows = ausencias.map(a => {
            const op = opMap[a.operadorId];
            if (!op) return null;
            const tipo = TipoAusencia[a.tipo] || { label: a.tipo };
            const turno = turnoMap[op.turnoId];
            const dias = DateUtils.diffDays(a.dataInicio, a.dataFim) + 1;
            return { op, a, tipo, turno, dias };
        }).filter(Boolean).sort((a, b) => a.a.dataInicio.localeCompare(b.a.dataInicio));

        const tbody = document.getElementById('rel-tbody');
        if (!tbody) return;

        tbody.innerHTML = rows.map(({ op, a, tipo, turno, dias }) => `
      <tr>
        <td><div class="td-name">${op.nome}</div><div class="td-mat">${op.matricula}</div></td>
        <td>${op.cargo || '—'}</td>
        <td>${turno?.nome || '—'}</td>
        <td><span class="badge ${tipo.cls || 'badge-ferias'}">${tipo.label}</span></td>
        <td>${DateUtils.formatShort(a.dataInicio)}</td>
        <td>${DateUtils.formatShort(a.dataFim)}</td>
        <td><span class="chip">${dias}d</span></td>
        <td style="font-size:12px;color:var(--text-muted)">${a.observacao || '—'}</td>
      </tr>
    `).join('');

        if (rows.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><i class="fas fa-search"></i><p>Nenhum resultado para o período selecionado</p></div></td></tr>`;
        }

        // Resumo
        const totalDias = rows.reduce((sum, r) => sum + r.dias, 0);
        document.getElementById('rel-summary').innerHTML = `
      <span class="chip"><i class="fas fa-list"></i> ${rows.length} registro${rows.length !== 1 ? 's' : ''}</span>
      <span class="chip"><i class="fas fa-calendar"></i> ${totalDias} dias de ausência</span>
      <span class="chip"><i class="fas fa-users"></i> ${new Set(rows.map(r => r.op.id)).size} operador${new Set(rows.map(r => r.op.id)).size !== 1 ? 'es' : ''} distintos</span>
    `;
        document.getElementById('rel-results').style.display = 'block';
    },

    exportarPDF() {
        window.print();
    },

    exportarCSV() {
        const inicio = document.getElementById('rel-inicio').value;
        const fim = document.getElementById('rel-fim').value;
        const tipo = document.getElementById('rel-tipo').value;
        let ausencias = DB.Ausencias.getByPeriodo(inicio || '2000-01-01', fim || '2099-12-31');
        if (tipo) ausencias = ausencias.filter(a => a.tipo === tipo);

        const operadores = DB.Operadores.getAll();
        const opMap = {};
        operadores.forEach(o => { opMap[o.id] = o; });

        const header = ['Matrícula', 'Nome', 'Cargo', 'Tipo', 'Data Início', 'Data Fim', 'Dias', 'Observação'];
        const rows = ausencias.map(a => {
            const op = opMap[a.operadorId];
            if (!op) return null;
            const tipo = TipoAusencia[a.tipo]?.label || a.tipo;
            const dias = DateUtils.diffDays(a.dataInicio, a.dataFim) + 1;
            return [op.matricula, op.nome, op.cargo || '', tipo,
            DateUtils.formatShort(a.dataInicio), DateUtils.formatShort(a.dataFim),
                dias, a.observacao || ''].map(v => `"${String(v).replace(/"/g, '""')}"`).join(',');
        }).filter(Boolean);

        const csv = [header.join(','), ...rows].join('\n');
        const b64 = btoa(unescape(encodeURIComponent('\uFEFF' + csv)));
        const link = document.createElement('a');
        link.href = `data:text/csv;charset=utf-8;base64,${b64}`;
        link.download = `relatorio_ausencias_${inicio}_${fim}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        Toast.show('CSV exportado com sucesso!');
    },

    /** Exporta o Efetivo completo em Excel no formato PMO com cabeçalho */
    async exportarEfetivoExcel() {
        if (typeof XLSX === 'undefined') {
            Toast.show('Biblioteca Excel não carregada. Recarregue a página.', 'error');
            return;
        }

        const operadores = DB.Operadores.getAll().filter(o => o.ativo)
            .sort((a, b) => a.nome.localeCompare(b.nome));

        const hoje = new Date();
        const dataGeracao = hoje.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const horaGeracao = hoje.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

        // ── Linha 1: Título PMO ──────────────────────────────────────
        const tituloRow = [`PMO — GER OP. MINA EIXO N4 | RELATÓRIO DE EFETIVO | Gerado em: ${dataGeracao} às ${horaGeracao}`];

        // ── Linha 2: Cabeçalho das colunas ──────────────────────────
        const eqHeaders = EQUIPAMENTOS_LISTA.map(e => e.label);
        const headerRow = [
            'Matrícula', 'Nome', 'Cargo', 'Coordenador', 'Gerência',
            'Status de Atividades', 'Observações',
            'Natureza\n(ADM OU OPERACIONAL)', 'Turma', 'Tempo de Casa',
            'Data Nascimento', 'Gênero', 'Status MDM',
            'CNH (Vencimento)', 'ASO (Vencimento)', 'RAC (Vencimento)',
            ...eqHeaders
        ];

        // ── Linhas de dados ──────────────────────────────────────────
        const dataRows = operadores.map(op => {
            // Formata datas
            const fmtDate = (d) => {
                if (!d) return '';
                // Se vier no formato YYYY-MM-DD converte para DD/MM/YYYY
                if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
                    const [y, m, dia] = d.split('-');
                    return `${dia}/${m}/${y}`;
                }
                return d;
            };

            const eqVals = EQUIPAMENTOS_LISTA.map(e => {
                const v = op.equipamentos?.[e.key] || '';
                return v === 'HABILITADO' ? 'SIM' : v === 'EM TREINAMENTO' ? 'TREINAMENTO' : v === 'RESTRITO' ? 'RESTRITO' : 'NÃO';
            });

            return [
                op.matricula || '',
                op.nome || '',
                op.cargo || '',
                op.coordenador || '',
                op.gerencia || 'GER OP. MINA EIXO N4',
                op.statusAtividades || 'OPERANDO',
                op.observacoes || '',
                op.natureza || '',
                op.turma || '',
                fmtDate(op.tempoDeCasa),
                fmtDate(op.dataNascimento),
                op.genero === 'M' ? 'MASCULINO' : op.genero === 'F' ? 'FEMININO' : op.genero || '',
                op.statusMDM || '',
                fmtDate(op.cnhVencimento),
                fmtDate(op.asoVencimento),
                fmtDate(op.racVencimento),
                ...eqVals
            ];
        });

        if (typeof XLSX === 'undefined') {
            // Fallback: exporta CSV quando XLSX não disponível
            Toast.show('Exportando em CSV (Excel não disponível)...', 'info');
            const csvHeader = headerRow.join(';');
            const csvRows = dataRows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(';'));
            const csvContent = [tituloRow[0], csvHeader, ...csvRows].join('\r\n');
            const b64 = btoa(unescape(encodeURIComponent('\uFEFF' + csvContent)));
            const link = document.createElement('a');
            link.href = `data:text/csv;charset=utf-8;base64,${b64}`;
            link.download = `PMO_Efetivo_${dataGeracao.replace(/\//g,'-')}.csv`;
            document.body.appendChild(link); link.click(); document.body.removeChild(link);
            return;
        }

        // ── Monta worksheet ──────────────────────────────────────────
        const wsData = [tituloRow, headerRow, ...dataRows];
        const ws = XLSX.utils.aoa_to_sheet(wsData);

        // Estilo: mescla a linha de título em todas as colunas
        const totalCols = headerRow.length;
        const colLetter = (n) => {
            let s = '';
            while (n >= 0) { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; }
            return s;
        };
        ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: totalCols - 1 } }];

        // Largura das colunas
        ws['!cols'] = [
            { wch: 12 }, { wch: 35 }, { wch: 30 }, { wch: 25 }, { wch: 22 },
            { wch: 18 }, { wch: 30 }, { wch: 20 }, { wch: 8 }, { wch: 14 },
            { wch: 14 }, { wch: 12 }, { wch: 20 }, { wch: 14 }, { wch: 14 }, { wch: 14 },
            ...EQUIPAMENTOS_LISTA.map(() => ({ wch: 18 }))
        ];

        // ── Cria workbook e faz download via Blob ────────────────────
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'EFETIVO');

        const nomeArquivo = `PMO_Efetivo_${dataGeracao.replace(/\//g, '-')}.xlsx`;

        // Gera ArrayBuffer do Excel
        const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        const blob  = new Blob([wbout], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        });

        // Tenta File System Access API (funciona no Chrome mesmo com file://)
        if ('showSaveFilePicker' in window) {
            try {
                const handle = await window.showSaveFilePicker({
                    suggestedName: nomeArquivo,
                    types: [{ description: 'Excel', accept: {
                        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx']
                    }}]
                });
                const writable = await handle.createWritable();
                await writable.write(blob);
                await writable.close();
                Toast.show(`✅ Excel salvo: ${nomeArquivo} (${operadores.length} colaboradores)`, 'success');
                return;
            } catch (e) {
                if (e.name === 'AbortError') return; // usuário cancelou
            }
        }

        // Fallback: Blob URL (Firefox / Edge funcionam mesmo de file://)
        const url  = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href     = url;
        link.download = nomeArquivo;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        Toast.show(`✅ Excel exportado: ${nomeArquivo} (${operadores.length} colaboradores)`, 'success');
    }
};



