/**
 * backup.js — Snapshots automáticos simples e confiáveis
 */
const Backup = {

    KEY: 'gop_backups',
    MAX: 500, // Increased from 50 to 500 for more cumulative history
    DATA_KEYS: [
        'gop_operadores','gop_ausencias','gop_ausencias_excluidas',
        'gop_ferramentas_proativas','gop_turnos','gop_hierarquias','gop_gerencias'
    ],
    HORARIOS: ['06:50','18:30'],
    _timer: null,

    // ── Helpers ─────────────────────────────────────────────────────────────
    _fmtDT(iso) {
        const d = new Date(iso), p = n => String(n).padStart(2,'0');
        return `${p(d.getDate())}/${p(d.getMonth()+1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
    },
    _readSnaps() {
        try { return JSON.parse(localStorage.getItem(this.KEY)) || []; }
        catch(e) { return []; }
    },
    _writeSnaps(arr) {
        try { localStorage.setItem(this.KEY, JSON.stringify(arr)); }
        catch(e) { console.error('[Backup] Erro ao salvar snapshot:', e); }
    },
    _capturar() {
        const d = {};
        this.DATA_KEYS.forEach(k => {
            try {
                let records = JSON.parse(localStorage.getItem(k)) || [];
                // Remove fotos base64 para não estourar o localStorage (pesam muito)
                if (k === 'gop_operadores') {
                    records = records.map(function(op) {
                        const o = Object.assign({}, op);
                        delete o.fotoColaborador;
                        delete o.fotoCNH;
                        return o;
                    });
                }
                d[k] = records;
            } catch(e) { d[k] = []; }
        });
        return d;
    },

    // ── Salvar snapshot ──────────────────────────────────────────────────────
    salvar(motivo) {
        motivo = motivo || 'manual';
        try {
            const dados = this._capturar();
            const nOps  = (dados['gop_operadores'] || []).length;
            const nAus  = (dados['gop_ausencias']  || []).length;
            const snap  = {
                id:        '_' + Date.now().toString(36),
                timestamp: new Date().toISOString(),
                motivo,
                resumo:    nOps + ' colaboradores · ' + nAus + ' ausências',
                dados,
            };
            const lista = this._readSnaps();
            lista.unshift(snap);
            if (lista.length > this.MAX) lista.splice(this.MAX);
            this._writeSnaps(lista);

            const badge = document.getElementById('backup-badge');
            if (badge) badge.textContent = lista.length;

            console.log('[Backup] Snapshot salvo:', this._fmtDT(snap.timestamp), '('+motivo+')');

            // Dispara evento para atualizar timestamp na sidebar
            window.dispatchEvent(new CustomEvent('gop:backup', { detail: { timestamp: snap.timestamp } }));

            // Se a aba estiver aberta, atualiza
            if (document.getElementById('backup-lista')) this.render();
        } catch(e) {
            console.error('[Backup] Erro em salvar():', e);
        }
    },

    // ── Render da aba ────────────────────────────────────────────────────────
    render() {
        const el = document.getElementById('backup-lista');
        if (!el) return;

        const lista = this._readSnaps();
        const badge = document.getElementById('backup-badge');
        if (badge) badge.textContent = lista.length || '';

        if (lista.length === 0) {
            el.innerHTML =
                '<div style="text-align:center;padding:40px;color:var(--text-muted)">' +
                '<i class="fas fa-database" style="font-size:36px;margin-bottom:12px;opacity:.3;display:block"></i>' +
                '<div style="font-size:14px">Nenhuma alteração registrada ainda.</div>' +
                '<div style="font-size:12px;margin-top:4px">Faça alterações nos dados — o sistema salvará automaticamente.</div>' +
                '</div>';
            return;
        }

        const ultimo = lista[0];
        const self   = this;

        const cor   = ultimo.motivo.startsWith('manual') ? '#2563EB'
                    : ultimo.motivo.indexOf('horário') >= 0 ? '#7C3AED' : '#059669';
        const icone = ultimo.motivo.startsWith('manual') ? 'fa-hand-pointer'
                    : ultimo.motivo.indexOf('horário') >= 0 ? 'fa-clock' : 'fa-bolt';
        const label = ultimo.motivo.startsWith('manual') ? 'Manual'
                    : ultimo.motivo.indexOf('horário') >= 0 ? 'Horário agendado' : 'Alteração detectada';

        el.innerHTML =
            '<div style="display:flex;flex-direction:column;gap:12px">' +

            /* card principal — última atualização */
            '<div style="display:flex;align-items:center;gap:16px;padding:16px 20px;border-radius:10px;background:var(--surface);border:1px solid var(--border)">' +
            '<div style="width:48px;height:48px;border-radius:50%;flex-shrink:0;background:' + cor + '18;border:2px solid ' + cor + '44;display:flex;align-items:center;justify-content:center">' +
            '<i class="fas ' + icone + '" style="font-size:20px;color:' + cor + '"></i></div>' +
            '<div style="flex:1;min-width:0">' +
            '<div style="font-size:11px;font-weight:600;color:var(--text-muted);text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px">Última atualização</div>' +
            '<div style="font-size:18px;font-weight:800;color:var(--text-primary);letter-spacing:.01em">' + self._fmtDT(ultimo.timestamp) + '</div>' +
            '<div style="display:flex;align-items:center;gap:8px;margin-top:5px;flex-wrap:wrap">' +
            '<span style="display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:600;color:' + cor + ';background:' + cor + '18;border:1px solid ' + cor + '33;border-radius:20px;padding:2px 10px"><i class="fas ' + icone + '" style="font-size:10px"></i>' + label + '</span>' +
            '<span style="font-size:11px;color:var(--text-muted)">' + ultimo.resumo + '</span>' +
            '</div></div></div>' +

            /* linha de totais */
            '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
            '<div style="flex:1;min-width:120px;padding:14px 16px;border-radius:8px;background:var(--surface);border:1px solid var(--border);text-align:center">' +
            '<div style="font-size:26px;font-weight:800;color:var(--primary)">' + lista.length + '</div>' +
            '<div style="font-size:11px;color:var(--text-muted);margin-top:2px">snapshots salvos</div></div>' +
            '<div style="flex:1;min-width:120px;padding:14px 16px;border-radius:8px;background:var(--surface);border:1px solid var(--border);text-align:center">' +
            '<div style="font-size:26px;font-weight:800;color:#059669">' + (lista[0].resumo.match(/^(\d+)/)?.[1] || '—') + '</div>' +
            '<div style="font-size:11px;color:var(--text-muted);margin-top:2px">colaboradores</div></div>' +
            '<div style="flex:1;min-width:120px;padding:14px 16px;border-radius:8px;background:var(--surface);border:1px solid var(--border);text-align:center">' +
            '<div style="font-size:26px;font-weight:800;color:#D97706">' + (lista[0].resumo.match(/(\d+) ausências/)?.[1] || '0') + '</div>' +
            '<div style="font-size:11px;color:var(--text-muted);margin-top:2px">ausências ativas</div></div>' +
            '</div>' +

            '</div>';
    },

    // ── Download Excel / Excluir ─────────────────────────────────────────────
    downloadSnapExcel(id) {
        const snap = this._readSnaps().find(function(s){ return s.id === id; });
        if (!snap) return;
        if (typeof XLSX === 'undefined') { alert('Biblioteca Excel não carregada.'); return; }

        const wb  = XLSX.utils.book_new();
        const dt  = this._fmtDT(snap.timestamp);
        const fmtD = function(iso) {
            if (!iso) return '';
            const d = new Date(iso);
            const p = function(n){ return String(n).padStart(2,'0'); };
            return p(d.getDate())+'/'+p(d.getMonth()+1)+'/'+d.getFullYear()+' '+p(d.getHours())+':'+p(d.getMinutes())+':'+p(d.getSeconds());
        };

        // Aba Colaboradores — TODAS as colunas do efetivo
        const ops = (snap.dados['gop_operadores'] || []);
        if (ops.length > 0) {
            const eqLabels = (typeof EQUIPAMENTOS_LISTA !== 'undefined' ? EQUIPAMENTOS_LISTA : []).map(function(e){ return e.label; });
            const eqKeys   = (typeof EQUIPAMENTOS_LISTA !== 'undefined' ? EQUIPAMENTOS_LISTA : []).map(function(e){ return e.key; });
            const colsOp = [
                'Ultima Atualização',
                'Matrícula','Nome','Cargo','Coordenador','Gerência','Turma',
                'Status Atividades','Status MDM','Natureza','Gênero',
                'Data Nascimento','Tempo de Casa','Venc. ASO','Venc. RAC','Venc. CNH',
                'Situação','Data Cadastro'
            ].concat(eqLabels);
            const rowsOp = [colsOp].concat(ops.map(function(o){
                const eqVals = eqKeys.map(function(k){ return (o.equipamentos && o.equipamentos[k]) ? o.equipamentos[k] : ''; });
                return [
                    fmtD(o.updatedAt),
                    o.matricula||'', o.nome||'', o.cargo||'', o.coordenador||'', o.gerencia||'', o.turma||'',
                    o.statusAtividades||'', o.statusMDM||'', o.natureza||'', o.genero||'',
                    o.dataNascimento||'', o.tempoDeCasa||'',
                    o.asoVencimento||'', o.racVencimento||'', o.cnhVencimento||'',
                    o.situacao||'ativo', fmtD(o.createdAt)
                ].concat(eqVals);
            }));
            XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rowsOp), 'Colaboradores');
        }

        // Aba Ausências — com Nome do colaborador e datas formatadas
        const aus = (snap.dados['gop_ausencias'] || []);
        if (aus.length > 0) {
            // Mapa id -> operador para resolver nome/matricula
            const empMap = {};
            ops.forEach(function(o){ empMap[o.id] = o; });
            const colsAus = ['Matrícula','Nome','Tipo','Data Início','Data Fim','Observação','Data Registro'];
            const rowsAus = [colsAus].concat(aus.map(function(a){
                const op = empMap[a.operadorId] || {};
                return [
                    op.matricula||'', op.nome||'',
                    a.tipo||'',
                    a.dataInicio||'', a.dataFim||'',
                    a.observacao||'',
                    fmtD(a.createdAt)
                ];
            }));
            XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rowsAus), 'Ausencias');
        }

        const nome = 'Backup_' + dt.replace(/[/:]/g,'-').replace(/ /,'_') + '.xlsx';
        const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        const blob  = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

        if ('showSaveFilePicker' in window) {
            window.showSaveFilePicker({ suggestedName: nome, types: [{ description: 'Excel', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] }}] })
                .then(function(h){ return h.createWritable().then(function(w){ return w.write(blob).then(function(){ return w.close(); }); }); })
                .then(function(){ if(typeof Toast!=='undefined') Toast.show('✅ Excel salvo!','success'); })
                .catch(function(e){ if(e.name!=='AbortError') { const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=nome; a.click(); URL.revokeObjectURL(url); } });
        } else {
            const url = URL.createObjectURL(blob);
            const a   = document.createElement('a');
            a.href = url; a.download = nome; a.click(); URL.revokeObjectURL(url);
        }
    },
    excluirSnap(id) {
        const lista = this._readSnaps().filter(function(s){ return s.id !== id; });
        this._writeSnaps(lista); this.render();
    },

    // ── Log Anual em Excel ───────────────────────────────────────────────────
    exportarLogAnual(ano) {
        ano = ano || new Date().getFullYear();
        if (typeof XLSX === 'undefined') { alert('Biblioteca Excel não carregada.'); return; }

        // Todos os snapshots ordenados do mais antigo ao mais recente,
        // filtrados para incluir apenas os do ano solicitado (ou o ano anterior
        // como "baseline" — o snapshot imediatamente anterior ao início do ano)
        const todosSnaps = this._readSnaps().sort(function(a, b) {
            return new Date(a.timestamp) - new Date(b.timestamp);
        });

        // Encontra o snapshot baseline: o mais recente ANTES do ano solicitado
        const inicioAno = new Date(ano, 0, 1); // 01 Jan do ano
        let baseline = null;
        todosSnaps.forEach(function(s) {
            if (new Date(s.timestamp) < inicioAno) baseline = s;
        });

        // Snapshots do ano + o baseline no início (para comparação de mudanças)
        const snapsDoAno = todosSnaps.filter(function(s) {
            const d = new Date(s.timestamp);
            return d.getFullYear() === ano;
        });

        // Se tiver baseline, insere no início da lista para comparação
        const allSnaps = baseline ? [baseline].concat(snapsDoAno) : snapsDoAno;

        if (allSnaps.length === 0) {
            alert('Nenhum snapshot encontrado para o ano ' + ano + '.');
            return;
        }

        // Injeta o estado ATUAL como último snapshot virtual para capturar
        // mudanças feitas após o último snapshot automático
        const dadosAtuais = this._capturar();
        const snapAtual = {
            id: '_atual',
            timestamp: new Date().toISOString(),
            motivo: 'estado-atual',
            dados: dadosAtuais
        };
        snapsDoAno.push(snapAtual);

        const wb = XLSX.utils.book_new();

        const fmtDT = function(iso) {
            if (!iso) return '';
            const d = new Date(iso), p = function(n){ return String(n).padStart(2,'0'); };
            return p(d.getDate())+'/'+p(d.getMonth()+1)+'/'+d.getFullYear()+' '+p(d.getHours())+':'+p(d.getMinutes())+':'+p(d.getSeconds());
        };

        // Informação de datas conforme o novo status (em uma linha só)
        const infoAdicional = function(o) {
            const st = (o.statusAtividades || '').toUpperCase();
            if (st === 'FÉRIAS' || st === 'FERIAS') {
                const ini  = o.feriasDe || o.feriasInicio || '';
                const fim  = o.feriasFim || '';
                const dias = o.feriasDias || '';
                if (ini || fim) return (ini||'?') + ' → ' + (fim||'?') + (dias ? ' (' + dias + ' dias)' : '');
            }
            if (st.startsWith('RESTRITO')) {
                return (o.restritoInicio || o.restricaoInicio) ? 'Início: ' + (o.restritoInicio || o.restricaoInicio) : '';
            }
            if (st.startsWith('LICENÇA') || st.startsWith('LICENCA')) {
                const ini = o.licencaInicio || '';
                const fim = o.licencaFim    || '';
                if (ini || fim) return (ini||'?') + ' → ' + (fim||'?');
            }
            if (st.startsWith('AFA')) {
                return (o.restritoInicio || o.restricaoInicio) ? 'Início: ' + (o.restritoInicio || o.restricaoInicio) : '';
            }
            return '';
        };

        // ════════════════════════════════════════════════════════════════════
        // ABA 1 — HISTÓRICO EFETIVO
        // Colunas: Data/Hora | Matrícula | Nome | Cargo | Turma | Coordenador |
        //          Gerência | Natureza | Gênero | Status MDM | Venc.ASO |
        //          Venc.RAC | Venc.CNH | Tempo de Casa | Novo Status | Data Início | Data Fim
        // ════════════════════════════════════════════════════════════════════
        const headerEfetivo = [
            'Data/Hora da Alteração',
            'Matrícula', 'Nome', 'Cargo', 'Turma', 'Coordenador', 'Gerência',
            'Natureza', 'Gênero', 'Status MDM',
            'Venc. ASO', 'Venc. RAC', 'Venc. CNH', 'Tempo de Casa',
            'Novo Status', 'Data Início', 'Data Fim'
        ];
        const rowsEfetivo = [headerEfetivo];

        // Extrai Data Início e Data Fim conforme o status
        const datesFromOp = function(o) {
            const st = (o.statusAtividades || '').toUpperCase();
            if (st === 'FÉRIAS' || st === 'FERIAS') {
                return [o.feriasDe || o.feriasInicio || '', o.feriasFim || ''];
            }
            if (st.startsWith('RESTRITO') || st.startsWith('AFA')) {
                return [o.restritoInicio || o.restricaoInicio || '', ''];
            }
            if (st.startsWith('LICENÇA') || st.startsWith('LICENCA')) {
                return [o.licencaInicio || '', o.licencaFim || ''];
            }
            return ['', ''];
        };

        const rowFromOp = function(dt, o, label) {
            const datas = datesFromOp(o);
            return [
                dt,
                o.matricula      || '',
                o.nome           || '',
                o.cargo          || '',
                o.turma          || '',
                o.coordenador    || '',
                o.gerencia       || '',
                o.natureza       || '',
                o.genero         || '',
                o.statusMDM      || '',
                o.asoVencimento  || '',
                o.racVencimento  || '',
                o.cnhVencimento  || '',
                o.tempoDeCasa    || '',
                label || o.statusAtividades || '',
                datas[0],
                datas[1]
            ];
        };

        // Inicializa prevOpsMap com o baseline (se existir) — sem gerar linhas no Excel
        let prevOpsMap = {};
        if (baseline) {
            (baseline.dados['gop_operadores'] || []).forEach(function(o) {
                prevOpsMap[o.id] = o;
            });
        }

        snapsDoAno.forEach(function(snap) {
            const dt         = fmtDT(snap.timestamp);
            const currOps    = snap.dados['gop_operadores'] || [];
            const currOpsMap = {};
            currOps.forEach(function(o){ currOpsMap[o.id] = o; });

            currOps.forEach(function(o) {
                const prev = prevOpsMap[o.id];
                if (!prev) {
                    // Novo colaborador (entrou no ano)
                    rowsEfetivo.push(rowFromOp(dt, o, o.statusAtividades || 'OPERANDO'));
                    return;
                }
                // Só registra se statusAtividades mudou
                const stAntes  = (prev.statusAtividades || '').trim();
                const stDepois = (o.statusAtividades    || '').trim();
                if (stAntes !== stDepois) {
                    rowsEfetivo.push(rowFromOp(dt, o, stDepois));
                }
            });

            prevOpsMap = currOpsMap;
        });

        if (rowsEfetivo.length === 1) {
            rowsEfetivo.push(new Array(headerEfetivo.length).fill('').map(function(_, i){ return i === 0 ? 'Nenhuma alteração detectada.' : ''; }));
        }

        const wsEfetivo = XLSX.utils.aoa_to_sheet(rowsEfetivo);
        wsEfetivo['!cols'] = [
            {wch:22},{wch:12},{wch:32},{wch:28},{wch:8},{wch:28},{wch:22},
            {wch:14},{wch:10},{wch:18},{wch:14},{wch:14},{wch:14},{wch:14},
            {wch:22},{wch:16},{wch:16}
        ];
        XLSX.utils.book_append_sheet(wb, wsEfetivo, 'Histórico Efetivo');

        // ════════════════════════════════════════════════════════════════════
        // ABA 2 — AVISO DE AUSÊNCIA
        // Espelha a aba "Aviso de Ausência" do site:
        // Contabiliza apenas os tipos: Atestado, Treinamento, Justificada,
        // N/ Justificada, Comp. Horas, Primeiros Socorros
        // Colunas: Data/Hora | Evento | Matrícula | Nome | Cargo | Turma |
        //          Coordenador | Gerência | Tipo | Data Início | Data Fim | Observação
        // ════════════════════════════════════════════════════════════════════

        // Tipos contabilizados (iguais aos filtros da aba do site)
        const TIPOS_AUSENCIA = [
            'ATESTADO','TREINAMENTO',
            'JUSTIFICADA','N/ JUSTIFICADA','NÃO JUSTIFICADA',
            'COMP. HORAS','COMP HORAS','COMPENSACAO',
            'PRIMEIROS SOCORROS',
            'RESTRITO','RESTRITO PARCIAL',
            'AFA >180','AFA <180','AFA',
            'SUSPENSO',
            'LICENÇA MATERNIDADE','LICENÇA PATERNIDADE','LICENÇA SEM VENCIMENTOS',
            'LICENCA MATERNIDADE','LICENCA PATERNIDADE',
            'NA VALE','TRANSFERIDO'
        ];
        const tipoValido = function(tipo) {
            if (!tipo) return false;
            const t = tipo.toUpperCase().trim();
            return TIPOS_AUSENCIA.some(function(a){ return t === a || t.startsWith(a); });
        };

        const headerAus = [
            'Data/Hora da Alteração', 'Evento',
            'Matrícula', 'Nome', 'Cargo', 'Turma', 'Coordenador', 'Gerência',
            'Tipo', 'Data Início', 'Data Fim', 'Observação'
        ];
        const rowsAus = [headerAus];

        let prevAusMap = {};  // key → ausência do snapshot anterior

        // Inicializa com ausências do baseline para não gerar "NOVA AUSÊNCIA" em registros já existentes
        if (baseline) {
            const baselineAus = (baseline.dados['gop_ausencias'] || []).filter(function(a){ return tipoValido(a.tipo); });
            baselineAus.forEach(function(a) {
                const key = a.id || (a.operadorId + '_' + a.dataInicio + '_' + a.tipo);
                prevAusMap[key] = a;
            });
        }

        snapsDoAno.forEach(function(snap) {
            const dt      = fmtDT(snap.timestamp);
            const currOps = snap.dados['gop_operadores'] || [];
            const currAus = (snap.dados['gop_ausencias'] || []).filter(function(a){ return tipoValido(a.tipo); });

            // Mapa id → operador para resolver nome/matrícula/cargo etc.
            const opMap = {};
            currOps.forEach(function(o){ opMap[o.id] = o; });

            const currAusMap = {};
            currAus.forEach(function(a){
                const key = a.id || (a.operadorId + '_' + a.dataInicio + '_' + a.tipo);
                currAusMap[key] = a;
            });

            // Ausências NOVAS
            currAus.forEach(function(a) {
                const key = a.id || (a.operadorId + '_' + a.dataInicio + '_' + a.tipo);
                if (!prevAusMap[key]) {
                    const op = opMap[a.operadorId] || {};
                    rowsAus.push([
                        dt, 'NOVA AUSÊNCIA',
                        op.matricula  || '', op.nome      || '',
                        op.cargo      || '', op.turma     || '',
                        op.coordenador|| '', op.gerencia  || '',
                        a.tipo        || '',
                        a.dataInicio  || '', a.dataFim    || '',
                        a.observacao  || ''
                    ]);
                }
            });

            // Ausências ENCERRADAS
            Object.keys(prevAusMap).forEach(function(key) {
                if (!currAusMap[key]) {
                    const a  = prevAusMap[key];
                    const op = opMap[a.operadorId] || {};
                    rowsAus.push([
                        dt, 'AUSÊNCIA ENCERRADA',
                        op.matricula  || '', op.nome      || '',
                        op.cargo      || '', op.turma     || '',
                        op.coordenador|| '', op.gerencia  || '',
                        a.tipo        || '',
                        a.dataInicio  || '', a.dataFim    || '',
                        a.observacao  || ''
                    ]);
                }
            });

            prevAusMap = currAusMap;
        });

        if (rowsAus.length === 1) {
            rowsAus.push(['Nenhuma alteração de ausência detectada.','','','','','','','','']);
        }

        const wsAus = XLSX.utils.aoa_to_sheet(rowsAus);
        wsAus['!cols'] = [
            {wch:22},{wch:22},{wch:12},{wch:32},{wch:28},
            {wch:8},{wch:28},{wch:22},
            {wch:22},{wch:14},{wch:14},{wch:36}
        ];
        XLSX.utils.book_append_sheet(wb, wsAus, 'Aviso de Ausência');

        // ── Gerar e baixar arquivo ───────────────────────────────────────────
        if (snapsDoAno.length === 0) {
            XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Nenhuma alteração registrada para o ano ' + ano + '.']]), 'Info');
        }

        const nome  = 'Historico_Alteracoes_PMO_' + ano + '.xlsx';
        const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        const blob  = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

        if ('showSaveFilePicker' in window) {
            window.showSaveFilePicker({ suggestedName: nome, types: [{ description: 'Excel', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] }}] })
                .then(function(h){ return h.createWritable().then(function(w){ return w.write(blob).then(function(){ return w.close(); }); }); })
                .then(function(){ if(typeof Toast!=='undefined') Toast.show('✅ Histórico exportado com sucesso!','success'); })
                .catch(function(e){ if(e.name!=='AbortError'){ const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=nome; a.click(); URL.revokeObjectURL(url); }});
        } else {
            const url = URL.createObjectURL(blob);
            const a   = document.createElement('a');
            a.href = url; a.download = nome; a.click(); URL.revokeObjectURL(url);
        }
    },

    // ── Init ─────────────────────────────────────────────────────────────────
    init() {
        // Escuta evento gop:write disparado pelo db.js
        const self = this;
        window.addEventListener('gop:write', function(e) {
            if (self.DATA_KEYS.indexOf(e.detail.key) >= 0) {
                clearTimeout(self._timer);
                console.log('[Backup] Alteração em: ' + e.detail.key);
                self._timer = setTimeout(function() {
                    self.salvar('automático — alteração detectada');
                }, 1000);
            }
        });

        console.log('[Backup] Sistema iniciado. Monitorando alterações via gop:write.');
    },

    get contagem() { return this._readSnaps().length; },
};
