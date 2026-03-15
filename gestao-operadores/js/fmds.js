/** fmds.js — FMDS: Calendários de Férias e Absenteísmo por Turma (A|B|C|D)
 *
 * Escala 3×3: C/D ref. 09/03/2026 (ON). A/B: ciclo oposto.
 * Férias: DB.Ausencias tipo FÉRIAS (histórico persistente). Meta: 8%.
 * Absenteísmo: DB.Ausencias tipo ≠ FÉRIAS, RESTRITO (atestados, AFA...). Meta: 6,60%.
 */
const FMDS = {

    META_FERIAS: 8.00,
    META_ABSENTISMO: 6.60,
    META_RESTRITO: 0.00,
    META_RESTRITO_PARCIAL: 0.00,
    CD_REF: '2026-03-09',

    _mes: null,
    _ano: null,
    _usandoSnapshot: false,
    _snapInfo: null,
    _importedData: null,

    render() {
        const hoje = new Date();
        if (!this._mes) this._mes = hoje.getMonth() + 1;
        if (!this._ano) this._ano = hoje.getFullYear();
        this._updatePeriodo();
        this._renderTodos();
    },

    navMes(delta) {
        this._mes += delta;
        if (this._mes > 12) { this._mes = 1; this._ano++; }
        if (this._mes < 1) { this._mes = 12; this._ano--; }
        this.render();
    },

    _updatePeriodo() {
        const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
            'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
        const el = document.getElementById('fmds-periodo');
        if (el) el.textContent = `${meses[this._mes - 1]} / ${this._ano}`;
    },

    // ── DADOS HISTÓRICOS (Snapshot para meses passados) ──────────────────────
    _getDadosMes(ano, mes) {
        const hoje = new Date();
        const anoAtual = hoje.getFullYear();
        const mesAtual = hoje.getMonth() + 1;

        // Mês atual → dados ao vivo
        if (ano === anoAtual && mes === mesAtual) {
            this._usandoSnapshot = false;
            this._snapInfo = null;
            return {
                operadores: DB.Operadores.getAll(),
                ausencias: DB.Ausencias.getAll()
            };
        }

        // Mês passado → busca snapshot mais próximo ao ÚLTIMO DIA do mês
        const ultimoDia = new Date(ano, mes, 0);
        ultimoDia.setHours(23, 59, 59, 999);

        let snaps = [];
        try { snaps = JSON.parse(localStorage.getItem('gop_backups')) || []; } catch (e) { snaps = []; }

        const candidatos = snaps
            .filter(s => new Date(s.timestamp) <= ultimoDia)
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

        if (candidatos.length === 0) {
            this._usandoSnapshot = false;
            this._snapInfo = null;
            return {
                operadores: DB.Operadores.getAll(),
                ausencias: DB.Ausencias.getAll()
            };
        }

        const snap = candidatos[0];
        this._usandoSnapshot = true;
        this._snapInfo = snap;
        return {
            operadores: snap.dados['gop_operadores'] || [],
            ausencias: snap.dados['gop_ausencias'] || []
        };
    },

    // ── MAPA DE SNAPSHOTS POR DIA (baseado nos Backups) ──────────────────────
    _buildDaySnapMap(ano, mes) {
        const hoje = new Date().toISOString().split('T')[0];

        let allSnaps = [];
        try { allSnaps = JSON.parse(localStorage.getItem('gop_backups')) || []; } catch (e) { }
        if (allSnaps.length === 0) return {};

        const snapsByDay = {};
        allSnaps.forEach(function (snap) {
            const dt = snap.timestamp ? snap.timestamp.split('T')[0] : '';
            if (!dt) return;
            if (!snapsByDay[dt]) snapsByDay[dt] = [];
            snapsByDay[dt].push(snap);
        });

        const totalDias = new Date(ano, mes, 0).getDate();
        const map = {};

        for (let d = 1; d <= totalDias; d++) {
            const str = `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            if (str >= hoje) continue;

            const snapsNoDia = snapsByDay[str];

            if (snapsNoDia && snapsNoDia.length > 0) {
                const opsMerged = {};
                const ausMerged = {};

                snapsNoDia.forEach(function (snap) {
                    var ops = (snap.dados && snap.dados['gop_operadores']) || [];
                    var aus = (snap.dados && snap.dados['gop_ausencias']) || [];

                    ops.forEach(function (op) {
                        var prev = opsMerged[op.id];
                        if (!prev) {
                            opsMerged[op.id] = {
                                id: op.id, turma: op.turma, ativo: op.ativo,
                                natureza: op.natureza, nome: op.nome,
                                statusAtividades: op.statusAtividades,
                                feriasInicio: op.feriasInicio, feriasDe: op.feriasDe,
                                feriasFim: op.feriasFim, restritoInicio: op.restritoInicio || op.restricaoInicio
                            };
                            return;
                        }

                        var stPrev = (prev.statusAtividades || 'OPERANDO').toUpperCase();
                        var stAtual = (op.statusAtividades || 'OPERANDO').toUpperCase();

                        if (stAtual === 'OPERANDO' && stPrev !== 'OPERANDO') {
                            return;
                        }
                        opsMerged[op.id] = {
                            id: op.id, turma: op.turma, ativo: op.ativo,
                            natureza: op.natureza, nome: op.nome,
                            statusAtividades: op.statusAtividades,
                            feriasInicio: op.feriasInicio, feriasDe: op.feriasDe,
                            feriasFim: op.feriasFim, restricaoInicio: op.restricaoInicio
                        };
                    });

                    aus.forEach(function (a) {
                        var key = a.id || (a.operadorId + '_' + a.dataInicio + '_' + a.tipo);
                        ausMerged[key] = a;
                    });
                });

                var opsArr = [];
                Object.keys(opsMerged).forEach(function (k) { opsArr.push(opsMerged[k]); });
                var ausArr = [];
                Object.keys(ausMerged).forEach(function (k) { ausArr.push(ausMerged[k]); });

                map[str] = { operadores: opsArr, ausencias: ausArr };

            } else {
                var dayEnd = new Date(str + 'T23:59:59.999');
                var candidatos = allSnaps
                    .filter(function (s) { return new Date(s.timestamp) <= dayEnd; })
                    .sort(function (a, b) { return new Date(b.timestamp) - new Date(a.timestamp); });

                if (candidatos.length > 0) {
                    var snap = candidatos[0];
                    var ops = (snap.dados && snap.dados['gop_operadores']) || [];
                    var opsClean = ops.map(function (op) {
                        return {
                            id: op.id, turma: op.turma, ativo: op.ativo,
                            natureza: op.natureza, nome: op.nome,
                            statusAtividades: op.statusAtividades,
                            feriasInicio: op.feriasInicio, feriasDe: op.feriasDe,
                            feriasFim: op.feriasFim, restricaoInicio: op.restricaoInicio
                        };
                    });
                    map[str] = {
                        operadores: opsClean,
                        ausencias: (snap.dados && snap.dados['gop_ausencias']) || []
                    };
                }
            }
        }
        return map;
    },

    // ── ESCALA 3×3 ──────────────────────────────────────────────────────────
    _turmaON(turma, dataStr) {
        const ref = new Date(this.CD_REF + 'T00:00:00');
        const d = new Date(dataStr + 'T00:00:00');
        const diff = Math.round((d - ref) / 86400000);
        const ciclo = ((diff % 6) + 6) % 6;
        const t = (turma || '').toUpperCase();
        return (t === 'C' || t === 'D') ? ciclo < 3 : ciclo >= 3;
    },

    // ── CLASSIFICAÇÕES ──────────────────────────────────────────────────────
    _normTipo(s) {
        return (s || '').normalize('NFD').toUpperCase().replace(/[\u0300-\u036f]/g, '');
    },
    _isFerias(tipo) {
        return this._normTipo(tipo) === 'FERIAS';
    },
    _isAbsente(tipo) {
        const n = this._normTipo(tipo);
        const contar = [
            'ATESTADO',
            'JUSTIFICADA',
            'N/ JUSTIFICADA',
            'NAO JUSTIFICADA',
            'AUSENCIA JUSTIFICADA',
            'AUSENCIA NAO JUSTIFICADA',
            'COMP. HORAS', 'COMP HORAS', 'COMPENSACAO DE HORAS',
            'PRIMEIROS SOCORROS',
            'TREINAMENTO',
        ];
        return contar.some(c => n === c || n.startsWith(c));
    },
    _isRestrito(tipo) {
        return this._normTipo(tipo) === 'RESTRITO';
    },
    _isRestritoParcial(tipo) {
        return this._normTipo(tipo) === 'RESTRITO PARCIAL';
    },

    // ── RENDER PRINCIPAL ────────────────────────────────────────────────────
    _renderTodos() {
        const container = document.getElementById('fmds-container');
        if (!container) return;

        const ano = this._ano, mes = this._mes;
        const COR = { A: '#2563EB', B: '#16A34A', C: '#EA580C', D: '#7C3AED' };
        const TURMAS = ['A', 'B', 'C', 'D'];
        const self = this;

        // ── Fonte de dados: importação ou banco ao vivo ──────────────────
        let todosOps, ausAll, fonteLabel, corBadge, iconeBadge;

        if (this._importedData) {
            todosOps   = this._importedData.operadores.filter(function(op){ return op.nome; });
            ausAll     = this._importedData.ausencias;
            fonteLabel = 'Dados importados';
            corBadge   = '#059669';
            iconeBadge = 'check-circle';
        } else {
            const dados = this._getDadosMes(ano, mes);
            todosOps   = dados.operadores.filter(function(op){ return op.nome; });
            ausAll     = dados.ausencias;
            if (this._usandoSnapshot && this._snapInfo) {
                fonteLabel = 'Snapshot: ' + this._fmtSnapDate(this._snapInfo.timestamp);
                corBadge   = '#7C3AED';
                iconeBadge = 'history';
            } else {
                fonteLabel = 'Dados ao vivo';
                corBadge   = '#2563EB';
                iconeBadge = 'circle';
            }
        }

        // Badge de fonte de dados (oculto)
        const elBadge = document.getElementById('fmds-snap-badge');
        if (elBadge) {
            elBadge.style.display = 'none';
        }

        var secTitle = function(icon, txt, meta) {
            return '<div style="display:flex;align-items:center;gap:8px;margin:20px 0 10px">' +
               '<i class="fas fa-' + icon + '" style="color:var(--primary)"></i>' +
               '<span style="font-size:14px;font-weight:700;color:var(--text-primary)">' + txt + '</span>' +
               '<span style="font-size:11px;color:var(--text-muted);background:var(--bg-tertiary);border:1px solid var(--border);border-radius:20px;padding:2px 10px">Meta: ' + meta + '%</span>' +
             '</div>';
        };

        // Quando dados são ao vivo (mês atual), usa estado atual para TODOS os dias do mês.
        // Isso permite que atualizações retroativas (ex: RESTRITO PARCIAL desde 13/02) apareçam
        // corretamente nos dias passados do mês — o banco atual é a fonte de verdade.
        // Quando é snapshot de mês passado OU dados importados → usa daySnapMap por dia.
        const usarDaySnap = this._importedData || this._usandoSnapshot;
        const daySnapMap = usarDaySnap ? this._buildDaySnapMap(ano, mes) : {};

        const gridFerias   = '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;align-items:start">' + TURMAS.map(function(t){ return self._renderCal(t, COR[t], todosOps, ausAll, ano, mes, 'ferias', daySnapMap); }).join('') + '</div>';
        const gridAbs      = '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;align-items:start">' + TURMAS.map(function(t){ return self._renderCal(t, COR[t], todosOps, ausAll, ano, mes, 'absentismo', daySnapMap); }).join('') + '</div>';
        const gridRes      = '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;align-items:start">' + TURMAS.map(function(t){ return self._renderCal(t, COR[t], todosOps, ausAll, ano, mes, 'restrito', daySnapMap); }).join('') + '</div>';
        const gridResPar   = '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;align-items:start">' + TURMAS.map(function(t){ return self._renderCal(t, COR[t], todosOps, ausAll, ano, mes, 'restrito_parcial', daySnapMap); }).join('') + '</div>';

        container.innerHTML =
            secTitle('umbrella-beach', 'CALENDÁRIO DE FÉRIAS', this.META_FERIAS) + gridFerias +
            secTitle('user-clock', 'CALENDÁRIO DE ABSENTEÍSMO', this.META_ABSENTISMO) + gridAbs +
            secTitle('user-injured', 'CALENDÁRIO DE RESTRITOS', this.META_RESTRITO) + gridRes +
            secTitle('user-injured', 'CALENDÁRIO DE RESTRITO PARCIAL', this.META_RESTRITO_PARCIAL) + gridResPar;
    },

    _fmtSnapDate(iso) {
        if (!iso) return '';
        const d = new Date(iso);
        const p = function(n){ return String(n).padStart(2,'0'); };
        return p(d.getDate())+'/'+p(d.getMonth()+1)+'/'+d.getFullYear()+' '+p(d.getHours())+':'+p(d.getMinutes());
    },

    // ── CALENDÁRIO GENÉRICO ─────────────────────────────────────────────────
    _renderCal(turma, cor, todosOps, ausAll, ano, mes, modo, daySnapMap) {
        const totalDias = new Date(ano, mes, 0).getDate();
        const primDia = new Date(ano, mes - 1, 1).getDay();
        const hoje = new Date().toISOString().split('T')[0];
        const sem = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
        const isFer = modo === 'ferias';
        const isRes = modo === 'restrito';
        const isResPar = modo === 'restrito_parcial';
        const meta = isFer ? this.META_FERIAS
            : isRes ? this.META_RESTRITO
                : isResPar ? this.META_RESTRITO_PARCIAL
                    : this.META_ABSENTISMO;

        const opsT = todosOps.filter(op =>
            (op.turma || '').toUpperCase() === turma &&
            op.ativo !== false &&
            (op.natureza || '').toUpperCase() === 'OPERACIONAL'
        );
        const total = opsT.length;
        const opsTMap = {};
        opsT.forEach(op => { opsTMap[op.id] = op; });

        let somFer = 0, somDH = 0;
        let cel = '';
        for (let i = 0; i < primDia; i++) cel += `<div></div>`;

        for (let d = 1; d <= totalDias; d++) {
            const str = `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const eON = this._turmaON(turma, str);
            const isHj = str === hoje;
            const isPast = str < hoje;

            let ausParaDia = ausAll;
            let opsTDia = opsT;
            let opsTMapDia = opsTMap;
            let totalDia = total;

            if (isPast && daySnapMap && daySnapMap[str]) {
                const snapDia = daySnapMap[str];
                const snapOps = (snapDia.operadores || []).filter(op =>
                    (op.turma || '').toUpperCase() === turma &&
                    op.ativo !== false &&
                    (op.natureza || '').toUpperCase() === 'OPERACIONAL'
                );
                ausParaDia = snapDia.ausencias || [];
                opsTDia = snapOps;
                opsTMapDia = {};
                snapOps.forEach(op => { opsTMapDia[op.id] = op; });
                totalDia = snapOps.length;
            }

            let nomes = [];
            if (eON) {
                ausParaDia.forEach(a => {
                    const ini = a.dataInicio || '';
                    const fim = a.dataFim || a.dataInicio || '';
                    if (!ini) return;
                    if (ini > str || fim < str) return;

                    const classifica = isFer ? this._isFerias(a.tipo)
                        : isRes ? this._isRestrito(a.tipo)
                            : isResPar ? this._isRestritoParcial(a.tipo)
                                : this._isAbsente(a.tipo);
                    if (!classifica) return;

                    const op = opsTMapDia[a.operadorId];
                    if (op && !nomes.includes(op.nome))
                        nomes.push(op.nome);
                });
                if (isFer) {
                    opsTDia.forEach(op => {
                        const ini = op.feriasInicio || op.feriasDe || '';
                        const fim = op.feriasFim || '';
                        if (!ini) return;
                        const fimEfetivo = fim || ini;
                        if (!nomes.includes(op.nome) && ini <= str && fimEfetivo >= str)
                            nomes.push(op.nome);
                    });
                }
                if (isRes) {
                    opsTDia.forEach(op => {
                        const st = this._normTipo(op.statusAtividades);
                        const ini = op.restritoInicio || op.restricaoInicio || '';
                        if (st !== 'RESTRITO') return;
                        if (ini && ini > str) return;
                        if (!nomes.includes(op.nome))
                            nomes.push(op.nome);
                    });
                }
                if (isResPar) {
                    opsTDia.forEach(op => {
                        const st = this._normTipo(op.statusAtividades);
                        const ini = op.restritoInicio || op.restricaoInicio || '';
                        if (st !== 'RESTRITO PARCIAL') return;
                        if (ini && ini > str) return;
                        if (!nomes.includes(op.nome))
                            nomes.push(op.nome);
                    });
                }
                if (!isFer && !isRes && !isResPar) {
                    opsTDia.forEach(op => {
                        const st = this._normTipo(op.statusAtividades);
                        if (!this._isAbsente(st)) return;
                        if (!nomes.includes(op.nome))
                            nomes.push(op.nome);
                    });
                }
                somFer += nomes.length;
                somDH += totalDia;
            }

            const nCount = nomes.length;
            const pct = totalDia > 0 ? (nCount / totalDia) * 100 : 0;

            const bg = !eON ? '#F3F4F6' : '#BBF7D0';
            const brd = isHj
                ? `2px solid ${cor}`
                : eON ? '1px solid #86EFAC' : '1px solid #E5E7EB';

            const badge = (eON && nCount > 0)
                ? `<div title="${nomes.join('\n')}"
                       style="font-size:7px;font-weight:800;text-align:center;cursor:help;
                              color:${pct >= meta ? '#b91c1c' : '#166534'};line-height:1.2">
                    ${nCount}<br>${Math.round(pct)}%
                   </div>`
                : '';

            cel += `<div style="min-height:36px;background:${bg};border:${brd};border-radius:5px;
                                padding:2px;display:flex;flex-direction:column;gap:1px;align-items:center">
              <span style="font-size:9px;font-weight:700;color:var(--text-primary)">${d}</span>
              ${badge}
            </div>`;
        }

        const pctG = somDH > 0 ? ((somFer / somDH) * 100).toFixed(1) : '0.0';
        const metaOk = parseFloat(pctG) <= meta;
        const mCor = metaOk ? '#059669' : '#DC2626';
        const mBg = metaOk ? '#ECFDF5' : '#FEF2F2';
        const mBrd = metaOk ? '#6EE7B7' : '#FECACA';

        const cab = sem.map(s =>
            `<div style="text-align:center;font-size:8px;font-weight:700;color:var(--text-muted)">${s}</div>`
        ).join('');

        return `<div class="panel" style="margin:0;border-top:3px solid ${cor}">
          <div style="padding:8px 10px 4px">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
              <div style="display:flex;align-items:center;gap:6px">
                <div style="width:26px;height:26px;border-radius:50%;background:${cor};color:#fff;
                            display:flex;align-items:center;justify-content:center;
                            font-size:13px;font-weight:800">${turma}</div>
                <div style="font-size:10px;color:var(--text-muted)">${total}</div>
              </div>
              <div style="background:${mBg};border:1px solid ${mBrd};border-radius:8px;
                          padding:2px 8px;text-align:center">
                <div style="font-size:8px;font-weight:700;color:${mCor}">${isFer ? 'FÉRIAS' : isRes ? 'RESTRITO' : isResPar ? 'REST. PARCIAL' : 'ABSENTEÍSMO'}</div>
                <div style="font-size:15px;font-weight:800;color:${mCor};line-height:1.1">${pctG}%</div>
                <div style="font-size:7px;color:${mCor}">${metaOk ? '▼' : '▲'} meta ${meta}%</div>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px">
              ${cab}${cel}
            </div>
          </div>
        </div>`;
    },

    // ── IMPORTAR DADOS ─────────────────────────────────────────────────────
    importarDados() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.xlsx,.xls';
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (file) this._processImport(file);
        };
        input.click();
    },

    // ── PROCESSAR IMPORTAÇÃO ────────────────────────────────────────────────
    _processImport(file) {
        if (!file) return;
        const self = this;
        const reader = new FileReader();

        reader.onload = function (e) {
            try {
                const data = new Uint8Array(e.target.result);
                const wb = XLSX.read(data, { type: 'array' });

                console.log('[FMDS Import] Abas no Excel:', wb.SheetNames);

                // Helper: busca aba por múltiplos nomes possíveis
                var findSheet = function (wb, nomes, fallbackIdx) {
                    for (var i = 0; i < nomes.length; i++) {
                        if (wb.Sheets[nomes[i]]) {
                            console.log('[FMDS Import] Aba encontrada: "' + nomes[i] + '"');
                            return { sheet: wb.Sheets[nomes[i]], name: nomes[i] };
                        }
                    }
                    if (typeof fallbackIdx === 'number' && wb.SheetNames[fallbackIdx]) {
                        console.log('[FMDS Import] Usando aba por índice [' + fallbackIdx + ']: "' + wb.SheetNames[fallbackIdx] + '"');
                        return { sheet: wb.Sheets[wb.SheetNames[fallbackIdx]], name: wb.SheetNames[fallbackIdx] };
                    }
                    return null;
                };

                // Helper: busca valor por nome de coluna
                var getCol = function (row, nomes) {
                    for (var n = 0; n < nomes.length; n++) {
                        if (row[nomes[n]] !== undefined && row[nomes[n]] !== '') return String(row[nomes[n]]);
                    }
                    return '';
                };

                // Helper: converte datas do Excel (DD/MM/YYYY ou DD/MM/YYYY HH:MM:SS) → YYYY-MM-DD
                var toISODate = function (v) {
                    if (!v) return '';
                    var s = String(v).trim();
                    // Já no formato YYYY-MM-DD
                    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.substring(0, 10);
                    // Formato DD/MM/YYYY ou DD/MM/YYYY HH:MM:SS
                    var m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
                    if (m) return m[3] + '-' + m[2] + '-' + m[1];
                    // Número serial do Excel (dias desde 1900-01-01)
                    if (/^\d+(\.\d+)?$/.test(s)) {
                        var serial = parseFloat(s);
                        var dt = new Date(Math.round((serial - 25569) * 86400 * 1000));
                        if (!isNaN(dt)) {
                            var yy = dt.getUTCFullYear(), mm2 = String(dt.getUTCMonth()+1).padStart(2,'0'), dd2 = String(dt.getUTCDate()).padStart(2,'0');
                            return yy + '-' + mm2 + '-' + dd2;
                        }
                    }
                    return s;
                };

                // Helper: busca matrícula (accent-insensitive)
                var getMatricula = function (row) {
                    var keys = Object.keys(row);
                    for (var k = 0; k < keys.length; k++) {
                        var kn = keys[k].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                        if (kn === 'matricula' || kn.indexOf('matricula') >= 0) {
                            return String(row[keys[k]] || '').trim();
                        }
                    }
                    return '';
                };

                var operadores = [];
                var ausencias = [];

                // ── ABA 1 — COLABORADORES / HISTÓRICO EFETIVO ──────────────
                var resOps = findSheet(wb, [
                    'Colaboradores', 'colaboradores', 'COLABORADORES',
                    'Operadores', 'operadores', 'OPERADORES',
                    'Efetivo', 'efetivo', 'EFETIVO',
                    'Histórico Efetivo', 'Historico Efetivo',
                    'Plan1', 'Planilha1', 'Sheet1'
                ], 0);

                if (resOps) {
                    var rows = XLSX.utils.sheet_to_json(resOps.sheet, { defval: '' });
                    console.log('[FMDS Import] Aba "' + resOps.name + '": ' + rows.length + ' linhas');
                    if (rows.length > 0) {
                        console.log('[FMDS Import] Colunas:', Object.keys(rows[0]));
                        console.log('[FMDS Import] Linha 1:', JSON.stringify(rows[0]).substring(0, 500));
                    }

                    var isHistorico = rows.length > 0 && (
                        rows[0].hasOwnProperty('Novo Status') ||
                        rows[0].hasOwnProperty('Data/Hora da Alteração')
                    );
                    console.log('[FMDS Import] Formato detectado:', isHistorico ? 'Histórico (Log Anual)' : 'Snapshot');

                    var opMap = {};

                    rows.forEach(function (row) {
                        var matricula = getMatricula(row);
                        if (!matricula) return;

                        var status = getCol(row, ['Novo Status', 'Status Atividades', 'Status', 'status']).trim().toUpperCase() || 'OPERANDO';
                        var dataIni = toISODate(getCol(row, ['Data Início', 'Data Inicio']).trim());
                        var dataFim = toISODate(getCol(row, ['Data Fim']).trim());

                        var op = {
                            id: '_imp_' + matricula,
                            matricula: matricula,
                            nome: getCol(row, ['Nome', 'nome', 'NOME']).trim(),
                            cargo: getCol(row, ['Cargo', 'cargo', 'CARGO']).trim(),
                            coordenador: getCol(row, ['Coordenador', 'coordenador', 'COORDENADOR']).trim(),
                            gerencia: getCol(row, ['Gerência', 'Gerencia', 'gerencia', 'GERENCIA']).trim(),
                            turma: getCol(row, ['Turma', 'turma', 'TURMA']).trim().toUpperCase(),
                            statusAtividades: status,
                            statusMDM: getCol(row, ['Status MDM', 'StatusMDM']).trim(),
                            natureza: getCol(row, ['Natureza', 'natureza', 'NATUREZA']).trim().toUpperCase() || 'OPERACIONAL',
                            genero: getCol(row, ['Gênero', 'Genero', 'genero', 'GENERO']).trim(),
                            dataNascimento: getCol(row, ['Data Nascimento', 'DataNascimento']).trim(),
                            tempoDeCasa: getCol(row, ['Tempo de Casa', 'TempoDeCasa']).trim(),
                            asoVencimento: getCol(row, ['Venc. ASO', 'Venc ASO', 'ASO']).trim(),
                            racVencimento: getCol(row, ['Venc. RAC', 'Venc RAC', 'RAC']).trim(),
                            cnhVencimento: getCol(row, ['Venc. CNH', 'Venc CNH', 'CNH']).trim(),
                            situacao: getCol(row, ['Situação', 'Situacao', 'situacao']).trim().toLowerCase() || 'ativo',
                            ativo: true,
                        };

                        if (status === 'FÉRIAS' || status === 'FERIAS') {
                            if (dataIni) op.feriasInicio = dataIni;
                            if (dataIni) op.feriasDe = dataIni;
                            if (dataFim) op.feriasFim = dataFim;
                        } else if (status.indexOf('RESTRITO') >= 0 || status.indexOf('AFA') >= 0) {
                            if (dataIni) op.restritoInicio = dataIni;
                        }

                        opMap[matricula] = op;
                    });

                    Object.keys(opMap).forEach(function (mat) {
                        operadores.push(opMap[mat]);
                    });
                    console.log('[FMDS Import] Operadores únicos: ' + operadores.length);
                }

                // ── ABA 2 — AUSÊNCIAS / AVISO DE AUSÊNCIA ──────────────────
                var resAus = findSheet(wb, [
                    'Ausencias', 'ausencias', 'AUSENCIAS',
                    'Ausências', 'ausências', 'AUSÊNCIAS',
                    'Aviso de Ausência', 'Aviso de Ausencia',
                    'Plan2', 'Planilha2', 'Sheet2'
                ], 1);

                if (resAus) {
                    var rowsAus = XLSX.utils.sheet_to_json(resAus.sheet, { defval: '' });
                    console.log('[FMDS Import] Aba "' + resAus.name + '": ' + rowsAus.length + ' linhas');
                    if (rowsAus.length > 0) {
                        console.log('[FMDS Import] Colunas Aus:', Object.keys(rowsAus[0]));
                    }

                    var matMap = {};
                    operadores.forEach(function (op) {
                        if (op.matricula) matMap[op.matricula] = op.id;
                    });
                    var nomeMap = {};
                    operadores.forEach(function (op) {
                        if (op.nome) nomeMap[op.nome.toUpperCase().trim()] = op.id;
                    });

                    var isAviso = rowsAus.length > 0 && rowsAus[0].hasOwnProperty('Evento');

                    rowsAus.forEach(function (row) {
                        if (isAviso) {
                            var evento = (row['Evento'] || '').trim().toUpperCase();
                            if (evento.indexOf('NOVA') < 0) return;
                        }

                        var mat = getMatricula(row);
                        var nome = getCol(row, ['Nome', 'nome', 'NOME']).trim().toUpperCase();
                        var tipo = getCol(row, ['Tipo', 'tipo', 'TIPO']).trim().toUpperCase();
                        var ini = toISODate(getCol(row, ['Data Início', 'Data Inicio']).trim());

                        if (!tipo || !ini) return;

                        var opId = matMap[mat] || nomeMap[nome];
                        if (!opId) return;

                        ausencias.push({
                            id: '_aus_' + ausencias.length,
                            operadorId: opId,
                            tipo: tipo,
                            dataInicio: ini,
                            dataFim: toISODate(getCol(row, ['Data Fim']).trim()) || ini,
                            observacao: getCol(row, ['Observação', 'Observacao', 'observacao']).trim(),
                        });
                    });
                    console.log('[FMDS Import] Ausências importadas: ' + ausencias.length);
                }

                if (!resOps && !resAus) {
                    Toast.show('Nenhuma aba de dados encontrada no Excel.', 'warning');
                    return;
                }

                self._importedData = {
                    operadores: operadores,
                    ausencias: ausencias
                };

                Toast.show('✅ Importação concluída: ' + operadores.length + ' colaboradores · ' + ausencias.length + ' ausências', 'success', 5000);
                console.log('[FMDS Import] ✅ Dados armazenados. Renderizando...');
                self.render();

            } catch (err) {
                console.error('[FMDS] Erro na importação:', err);
                Toast.show('Erro ao importar: ' + err.message, 'error', 5000);
            }
        };

        reader.readAsArrayBuffer(file);
    },

    // ── SALVAR NO SISTEMA (persiste importação no DB e gera snapshot) ────────
    salvarNoSistema() {
        if (!this._importedData) {
            Toast.show('Nenhum dado importado para salvar.', 'warning');
            return;
        }

        if (!confirm('Isso vai atualizar os dados do sistema (Efetivo e Ausências) com os dados importados do Excel e registrar no Log 2026. Confirmar?')) return;

        try {
            const ops = this._importedData.operadores || [];
            const aus = this._importedData.ausencias || [];

            // Salva operadores via importBulk (cria novos / atualiza por matrícula)
            if (ops.length > 0 && typeof DB !== 'undefined') {
                DB.Operadores.importBulk(ops);
            }

            // Salva ausências novas (evita duplicatas pelo ID)
            let ausNovas = 0;
            if (aus.length > 0 && typeof DB !== 'undefined') {
                const existentes = DB.Ausencias.getAll();
                const existIds = new Set(existentes.map(function(a) { return a.id; }));
                aus.forEach(function(a) {
                    if (!existIds.has(a.id)) {
                        DB.Ausencias.create({
                            operadorId: a.operadorId,
                            tipo: a.tipo,
                            dataInicio: a.dataInicio,
                            dataFim: a.dataFim,
                            observacao: a.observacao || '',
                        });
                        ausNovas++;
                    }
                });
            }

            // Força snapshot imediatamente para garantir que o Log 2026 seja atualizado
            if (typeof Backup !== 'undefined') {
                Backup.salvar('FMDS — importação de dados');
            }

            // Atualiza timestamp na sidebar
            if (typeof updateLastUpdateTimestamp === 'function') updateLastUpdateTimestamp();

            Toast.show(
                '✅ Salvo! ' + ops.length + ' colaboradores · ' + ausNovas + ' ausências novas · Snapshot registrado no Log 2026.',
                'success', 6000
            );
            console.log('[FMDS] Dados salvos no sistema. Ausências novas:', ausNovas);

        } catch (err) {
            console.error('[FMDS] Erro ao salvar no sistema:', err);
            Toast.show('Erro ao salvar: ' + err.message, 'error', 5000);
        }
    },

    // ── HISTÓRICO ANUAL ──────────────────────────────────────────────────────

    abrirHistoricoAnual() {
        const modal = document.getElementById('fmds-historico-modal');
        if (!modal) return;

        // Popula o seletor de anos (ano atual ± 3)
        const anoAtual = new Date().getFullYear();
        const sel = document.getElementById('fmds-hist-ano');
        if (sel) {
            sel.innerHTML = '';
            for (let a = anoAtual + 1; a >= anoAtual - 3; a--) {
                const opt = document.createElement('option');
                opt.value = a;
                opt.textContent = a;
                if (a === anoAtual) opt.selected = true;
                sel.appendChild(opt);
            }
        }

        modal.style.display = 'flex';
        this._renderHistoricoAnual(anoAtual);
    },

    // Calcula resumo percentual dos 4 indicadores para todas as turmas num dado mês.
    // Retorna: { A: { ferias, abs, restrito, restPar }, B: {...}, C: {...}, D: {...} }
    _calcularResumoMes(ano, mes) {
        const TURMAS = ['A', 'B', 'C', 'D'];
        const self = this;
        const hoje = new Date().toISOString().split('T')[0];
        const totalDias = new Date(ano, mes, 0).getDate();

        // Para meses passados usa o daySnapMap; para o mês atual usa dados ao vivo
        const anoAtual = new Date().getFullYear();
        const mesAtual = new Date().getMonth() + 1;
        const eMesAtual = (ano === anoAtual && mes === mesAtual);
        const eFuturo   = (ano > anoAtual) || (ano === anoAtual && mes > mesAtual);

        if (eFuturo) return null; // mês futuro → sem dados

        let dados, daySnapMap;
        if (eMesAtual) {
            dados       = { operadores: DB.Operadores.getAll(), ausencias: DB.Ausencias.getAll() };
            daySnapMap  = {};
        } else {
            dados       = this._getDadosMes(ano, mes);
            daySnapMap  = this._buildDaySnapMap(ano, mes);
        }

        const todosOps = dados.operadores.filter(function(op){ return op.nome; });
        const ausAll   = dados.ausencias;

        const resultado = {};

        TURMAS.forEach(function(turma) {
            var somFer = 0, somAbs = 0, somRes = 0, somResPar = 0, somDH = 0;

            for (var d = 1; d <= totalDias; d++) {
                var str = ano + '-' + String(mes).padStart(2,'0') + '-' + String(d).padStart(2,'0');
                if (str > hoje) break; // dias futuros não contam

                var eON = self._turmaON(turma, str);
                if (!eON) continue;

                // Resolve ops e ausências do dia
                var opsTDia, ausParaDia, totalDia;
                var snapDia = daySnapMap && daySnapMap[str];

                if (!eMesAtual && snapDia) {
                    var snapOps = (snapDia.operadores || []).filter(function(op){
                        return (op.turma||'').toUpperCase() === turma &&
                               op.ativo !== false &&
                               (op.natureza||'').toUpperCase() === 'OPERACIONAL';
                    });
                    opsTDia    = snapOps;
                    ausParaDia = snapDia.ausencias || [];
                    totalDia   = snapOps.length;
                } else {
                    opsTDia    = todosOps.filter(function(op){
                        return (op.turma||'').toUpperCase() === turma &&
                               op.ativo !== false &&
                               (op.natureza||'').toUpperCase() === 'OPERACIONAL';
                    });
                    ausParaDia = ausAll;
                    totalDia   = opsTDia.length;
                }

                if (totalDia === 0) continue;

                var opsTMapDia = {};
                opsTDia.forEach(function(op){ opsTMapDia[op.id] = op; });

                var nFer = 0, nAbs = 0, nRes = 0, nResPar = 0;
                var nomesSet = {};

                ausParaDia.forEach(function(a) {
                    var ini = a.dataInicio || '';
                    var fim = a.dataFim || a.dataInicio || '';
                    if (!ini || ini > str || fim < str) return;
                    var op = opsTMapDia[a.operadorId];
                    if (!op) return;
                    if (self._isFerias(a.tipo) && !nomesSet['f_'+op.id])  { nFer++;    nomesSet['f_'+op.id]  = true; }
                    if (self._isAbsente(a.tipo) && !nomesSet['a_'+op.id]) { nAbs++;    nomesSet['a_'+op.id]  = true; }
                    if (self._isRestrito(a.tipo) && !nomesSet['r_'+op.id]){ nRes++;    nomesSet['r_'+op.id]  = true; }
                    if (self._isRestritoParcial(a.tipo) && !nomesSet['rp_'+op.id]){ nResPar++; nomesSet['rp_'+op.id] = true; }
                });

                // Férias e restritos via statusAtividades do operador
                opsTDia.forEach(function(op) {
                    var st = self._normTipo(op.statusAtividades);
                    var ini = op.feriasInicio || op.feriasDe || '';
                    var fim = op.feriasFim || '';
                    if (st === 'FERIAS' || st === 'FÉRIAS') {
                        var fimEf = fim || ini;
                        if (ini && ini <= str && fimEf >= str && !nomesSet['f_'+op.id]) { nFer++; nomesSet['f_'+op.id] = true; }
                    }
                    var iniRes = op.restritoInicio || op.restricaoInicio || '';
                    if (st === 'RESTRITO' && (!iniRes || iniRes <= str) && !nomesSet['r_'+op.id])   { nRes++;    nomesSet['r_'+op.id]  = true; }
                    if (st === 'RESTRITO PARCIAL' && (!iniRes || iniRes <= str) && !nomesSet['rp_'+op.id]) { nResPar++; nomesSet['rp_'+op.id] = true; }
                    if (self._isAbsente(st) && !nomesSet['a_'+op.id]) { nAbs++; nomesSet['a_'+op.id] = true; }
                });

                somFer    += nFer;
                somAbs    += nAbs;
                somRes    += nRes;
                somResPar += nResPar;
                somDH     += totalDia;
            }

            resultado[turma] = somDH > 0 ? {
                ferias:   parseFloat(((somFer    / somDH) * 100).toFixed(1)),
                abs:      parseFloat(((somAbs    / somDH) * 100).toFixed(1)),
                restrito: parseFloat(((somRes    / somDH) * 100).toFixed(1)),
                restPar:  parseFloat(((somResPar / somDH) * 100).toFixed(1)),
                temDados: true
            } : { ferias: null, abs: null, restrito: null, restPar: null, temDados: false };
        });

        return resultado;
    },

    _renderHistoricoAnual(ano) {
        const body = document.getElementById('fmds-historico-body');
        if (!body) return;

        body.innerHTML = '<div style="text-align:center;padding:30px;color:var(--text-muted)"><i class="fas fa-spinner fa-spin" style="font-size:24px;margin-bottom:8px;display:block"></i>Calculando...</div>';

        // Renderização assíncrona para não travar a UI
        const self = this;
        setTimeout(function() {
            const meses = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
            const TURMAS = ['A','B','C','D'];
            const COR_T = { A:'#2563EB', B:'#16A34A', C:'#EA580C', D:'#7C3AED' };
            const METAS = { ferias: 8, abs: 6.60, restrito: 0, restPar: 0 };
            const LABELS = { ferias: 'Férias', abs: 'Absenteísmo', restrito: 'Restrito', restPar: 'Rest. Parcial' };
            const INDICADORES = ['ferias','abs','restrito','restPar'];

            // Calcula todos os meses
            var dadosPorMes = [];
            for (var m = 1; m <= 12; m++) {
                dadosPorMes.push(self._calcularResumoMes(ano, m));
            }

            // Função para formatar célula
            var celula = function(val, meta, largura) {
                largura = largura || '70px';
                if (val === null || val === undefined) {
                    return '<td style="text-align:center;width:' + largura + ';font-size:11px;color:#9CA3AF;padding:5px 4px">—</td>';
                }
                var ok   = val <= meta;
                var bg   = ok ? '#F0FDF4' : '#FEF2F2';
                var brd  = ok ? '#BBF7D0' : '#FECACA';
                var clr  = ok ? '#15803D' : '#B91C1C';
                return '<td style="text-align:center;width:' + largura + ';background:' + bg + ';border:1px solid ' + brd + ';color:' + clr + ';font-size:11px;font-weight:700;padding:5px 4px;border-radius:4px">' + val.toFixed(1) + '%</td>';
            };

            var html = '<div style="overflow-x:auto">';
            html += '<table style="border-collapse:separate;border-spacing:3px;min-width:900px;width:100%">';

            // Cabeçalho
            html += '<thead><tr>';
            html += '<th style="text-align:left;padding:8px 10px;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:.06em;white-space:nowrap;min-width:140px">Indicador / Turma</th>';
            meses.forEach(function(m) {
                html += '<th style="text-align:center;padding:6px 4px;font-size:11px;font-weight:700;color:var(--text-secondary);white-space:nowrap;width:70px">' + m.toUpperCase() + '</th>';
            });
            html += '<th style="text-align:center;padding:6px 4px;font-size:11px;font-weight:700;color:var(--text-secondary);white-space:nowrap;width:70px">MÉDIA</th>';
            html += '</tr></thead>';

            html += '<tbody>';

            INDICADORES.forEach(function(ind) {
                var meta  = METAS[ind];
                var label = LABELS[ind];
                var icone = ind === 'ferias' ? 'umbrella-beach' : ind === 'abs' ? 'user-clock' : 'user-injured';
                var clrInd = ind === 'ferias' ? '#2563EB' : ind === 'abs' ? '#D97706' : ind === 'restrito' ? '#B45309' : '#92400E';

                // Linha de separador de indicador
                html += '<tr><td colspan="' + (13 + 1) + '" style="padding:10px 4px 4px;font-size:12px;font-weight:800;color:' + clrInd + ';text-transform:uppercase;letter-spacing:.05em">'
                    + '<i class="fas fa-' + icone + '" style="margin-right:5px"></i>' + label
                    + '<span style="font-size:10px;font-weight:600;color:var(--text-muted);margin-left:8px">meta ≤ ' + (meta === 0 ? '0' : meta) + '%</span>'
                    + '</td></tr>';

                TURMAS.forEach(function(turma) {
                    html += '<tr>';
                    html += '<td style="padding:4px 10px;font-size:12px;font-weight:700;white-space:nowrap">'
                        + '<span style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:' + COR_T[turma] + ';color:#fff;font-size:11px;font-weight:800;margin-right:6px">' + turma + '</span>'
                        + 'Turma ' + turma
                        + '</td>';

                    var vals = [];
                    for (var m = 0; m < 12; m++) {
                        var dado = dadosPorMes[m];
                        var v = (dado && dado[turma] && dado[turma].temDados) ? dado[turma][ind] : null;
                        html += celula(v, meta);
                        if (v !== null) vals.push(v);
                    }

                    // Média anual
                    var media = vals.length > 0 ? vals.reduce(function(s,x){ return s+x; }, 0) / vals.length : null;
                    html += celula(media !== null ? parseFloat(media.toFixed(1)) : null, meta, '75px');

                    html += '</tr>';
                });
            });

            html += '</tbody></table></div>';

            // Rodapé informativo
            var mesesComDados = dadosPorMes.filter(function(d){ return d && Object.values(d).some(function(t){ return t && t.temDados; }); }).length;
            html += '<div style="margin-top:14px;font-size:11px;color:var(--text-muted);text-align:right">'
                + '<i class="fas fa-info-circle" style="margin-right:4px"></i>'
                + 'Dados calculados a partir dos snapshots salvos · ' + mesesComDados + ' de 12 meses com dados disponíveis'
                + '</div>';

            body.innerHTML = html;
        }, 50);
    },

    exportarHistoricoAnualExcel(ano) {
        if (typeof XLSX === 'undefined') { alert('Biblioteca Excel não carregada.'); return; }
        ano = ano || new Date().getFullYear();

        const self = this;
        const meses = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
        const TURMAS = ['A','B','C','D'];
        const INDICADORES = [
            { key: 'ferias',   label: 'Férias (%)',          meta: 8    },
            { key: 'abs',      label: 'Absenteísmo (%)',     meta: 6.60 },
            { key: 'restrito', label: 'Restrito (%)',         meta: 0    },
            { key: 'restPar',  label: 'Rest. Parcial (%)',   meta: 0    },
        ];

        Toast.show('Calculando histórico anual... aguarde.', 'info', 3000);

        setTimeout(function() {
            var dadosPorMes = [];
            for (var m = 1; m <= 12; m++) {
                dadosPorMes.push(self._calcularResumoMes(ano, m));
            }

            var wb = XLSX.utils.book_new();
            var rows = [];

            // Cabeçalho
            var header = ['Indicador', 'Turma'].concat(meses).concat(['Média Anual']);
            rows.push(header);

            INDICADORES.forEach(function(ind) {
                TURMAS.forEach(function(turma) {
                    var row = [ind.label, 'Turma ' + turma];
                    var vals = [];
                    for (var m = 0; m < 12; m++) {
                        var dado = dadosPorMes[m];
                        var v = (dado && dado[turma] && dado[turma].temDados) ? dado[turma][ind.key] : '';
                        row.push(v !== '' ? v : '—');
                        if (v !== '') vals.push(v);
                    }
                    var media = vals.length > 0 ? parseFloat((vals.reduce(function(s,x){ return s+x; },0) / vals.length).toFixed(1)) : '—';
                    row.push(media);
                    rows.push(row);
                });
                // Linha em branco entre indicadores
                rows.push(new Array(header.length).fill(''));
            });

            var ws = XLSX.utils.aoa_to_sheet(rows);
            ws['!cols'] = [{ wch: 22 }, { wch: 12 }].concat(meses.map(function(){ return { wch: 13 }; })).concat([{ wch: 14 }]);
            XLSX.utils.book_append_sheet(wb, ws, 'Histórico Anual FMDS');

            var nome = 'FMDS_Historico_Anual_' + ano + '.xlsx';
            var wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
            var blob  = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

            if ('showSaveFilePicker' in window) {
                window.showSaveFilePicker({ suggestedName: nome, types: [{ description: 'Excel', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] }}] })
                    .then(function(h){ return h.createWritable().then(function(w){ return w.write(blob).then(function(){ return w.close(); }); }); })
                    .then(function(){ Toast.show('✅ Histórico exportado com sucesso!', 'success'); })
                    .catch(function(e){ if (e.name !== 'AbortError') { var url=URL.createObjectURL(blob); var a=document.createElement('a'); a.href=url; a.download=nome; a.click(); URL.revokeObjectURL(url); } });
            } else {
                var url = URL.createObjectURL(blob);
                var a   = document.createElement('a');
                a.href = url; a.download = nome; a.click(); URL.revokeObjectURL(url);
            }
        }, 100);
    },
};
