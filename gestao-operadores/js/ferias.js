/** ferias.js — View de Férias com tabela completa e gráfico por Turma */
const Ferias = {
    chart: null,

    render() {
        const todos = DB.Operadores.getAtivos();
        const hoje = DateUtils.hoje();

        // Helper: normaliza string para comparar sem problemas de encoding
        const normFerias = s => (s || '').normalize('NFD').toUpperCase().replace(/[\u0300-\u036f]/g, '');

        // Colaboradores com statusAtividades = FÉRIAS ou ausência ativa de férias
        const ausencias = DB.Ausencias.getAll();
        const emFerias = todos.filter(op => {
            const statusFerias = normFerias(op.statusAtividades) === 'FERIAS';
            const ausFerias = ausencias.find(a =>
                a.operadorId === op.id &&
                normFerias(a.tipo) === 'FERIAS' &&
                a.dataInicio <= hoje && a.dataFim >= hoje
            );
            return statusFerias || ausFerias;
        });

        this._renderTable(emFerias, ausencias, hoje);
        this._renderChart(emFerias);
    },

    _getDatesForOp(op, ausencias, hoje) {
        const normF = s => (s || '').normalize('NFD').toUpperCase().replace(/[\u0300-\u036f]/g, '');

        // 1. Ausência ativa de férias
        const ausAtiva = ausencias.find(a =>
            a.operadorId === op.id &&
            normF(a.tipo) === 'FERIAS' &&
            a.dataFim >= hoje
        );
        if (ausAtiva) return { inicio: ausAtiva.dataInicio, fim: ausAtiva.dataFim };

        // 2. Datas salvas diretamente no cadastro do colaborador (pelo modal de Efetivo)
        if (op.feriasInicio && op.feriasFim) {
            return { inicio: op.feriasInicio, fim: op.feriasFim };
        }
        if (op.feriasInicio && op.feriasDias) {
            const d = new Date(op.feriasInicio + 'T00:00:00');
            d.setDate(d.getDate() + parseInt(op.feriasDias, 10) - 1);
            return { inicio: op.feriasInicio, fim: d.toISOString().split('T')[0] };
        }

        // 3. Fallback: ausência mais recente de férias (mesmo expirada)
        const todas = ausencias
            .filter(a => a.operadorId === op.id && normF(a.tipo) === 'FERIAS')
            .sort((a, b) => b.dataInicio.localeCompare(a.dataInicio));
        if (todas.length) return { inicio: todas[0].dataInicio, fim: todas[0].dataFim };

        return { inicio: null, fim: null };
    },

    _renderTable(emFerias, ausencias, hoje) {
        const tbody = document.getElementById('ferias-tbody');
        if (!tbody) return;

        if (emFerias.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><i class="fas fa-umbrella-beach"></i><p>NENHUM COLABORADOR EM FÉRIAS NO MOMENTO</p></div></td></tr>`;
            return;
        }

        tbody.innerHTML = emFerias.map(op => {
            const inits = avatarInitials(op.nome);
            const { inicio, fim } = this._getDatesForOp(op, ausencias, hoje);

            let qtdDias = '—', diasFaltam = '—';
            if (inicio && fim) {
                qtdDias = DateUtils.diffDays(inicio, fim) + 1;
                const diff = DateUtils.diffDays(hoje, fim);
                diasFaltam = diff < 0
                    ? `<span style="color:var(--green-light);font-weight:700">RETORNOU</span>`
                    : diff === 0
                        ? `<span style="color:var(--orange-light);font-weight:700">HOJE</span>`
                        : `<span style="font-weight:700;color:var(--blue)">${diff} DIA${diff !== 1 ? 'S' : ''}</span>`;
            }

            return `<tr>
              <td>
                <div style="display:flex;align-items:center;gap:10px">
                  ${op.fotoColaborador
                    ? `<img src="${op.fotoColaborador}" style="width:34px;height:34px;border-radius:50%;object-fit:cover;flex-shrink:0">`
                    : `<div style="width:34px;height:34px;border-radius:50%;background:#DBEAFE;color:#2563EB;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700">${inits}</div>`}
                  <div>
                    <div class="td-name">${op.nome.toUpperCase()}</div>
                    <div class="td-mat">${op.matricula}</div>
                  </div>
                </div>
              </td>
              <td><span style="font-size:12px;color:var(--text-secondary)">${(op.cargo || '—').toUpperCase()}</span></td>
              <td><span class="chip">${op.turma || '—'}</span></td>
              <td><span style="font-size:12px;color:var(--text-secondary)">${(op.coordenador || '—').toUpperCase()}</span></td>
              <td><span style="font-size:12px;font-weight:600;color:var(--text-secondary)">${inicio ? DateUtils.formatShort(inicio) : '—'}</span></td>
              <td><span style="font-size:12px;font-weight:600;color:var(--text-secondary)">${fim ? DateUtils.formatShort(fim) : '—'}</span></td>
              <td><span class="chip">${typeof qtdDias === 'number' ? qtdDias + ` DIA${qtdDias !== 1 ? 'S' : ''}` : qtdDias}</span></td>
              <td style="text-align:center">${diasFaltam}</td>
            </tr>`;
        }).join('');

        const count = document.getElementById('ferias-count');
        if (count) count.textContent = `${emFerias.length} EM FÉRIAS`;
    },

    _renderChart(emFerias) {
        const canvas = document.getElementById('ferias-chart');
        if (!canvas) return;

        // Conta férias por turma e guarda nomes
        const turmas = ['A', 'B', 'C', 'D', 'ADM'];
        const cores = ['#2563EB', '#16A34A', '#D97706', '#DC2626', '#7C3AED'];
        const contagem = {};
        const nomesPorTurma = {};
        turmas.forEach(t => { contagem[t] = 0; nomesPorTurma[t] = []; });

        emFerias.forEach(op => {
            const t = (op.turma || '').toUpperCase();
            if (contagem[t] !== undefined) {
                contagem[t]++;
                nomesPorTurma[t].push(op.nome);
            } else {
                contagem['OUTROS'] = (contagem['OUTROS'] || 0) + 1;
                if (!nomesPorTurma['OUTROS']) nomesPorTurma['OUTROS'] = [];
                nomesPorTurma['OUTROS'].push(op.nome);
            }
        });

        const labels = Object.keys(contagem).filter(k => contagem[k] > 0);
        const values = labels.map(k => contagem[k]);
        const bgColors = labels.map((l, i) => cores[turmas.indexOf(l)] ?? '#94A3B8');
        const nomes = labels.map(l => nomesPorTurma[l] || []);

        if (this.chart) { this.chart.destroy(); this.chart = null; }

        if (labels.length === 0) {
            const parent = canvas.parentElement;
            if (parent) parent.innerHTML = `<div class="empty-state"><i class="fas fa-chart-bar"></i><p>SEM DADOS DE TURMA</p></div>`;
            return;
        }

        // Plugin para mostrar número em cima de cada barra
        const labelsPlugin = {
            id: 'barLabelsFerias',
            afterDatasetsDraw(chart) {
                const { ctx: c, scales: { x, y } } = chart;
                chart.data.datasets.forEach((dataset, di) => {
                    chart.getDatasetMeta(di).data.forEach((bar, i) => {
                        const v = dataset.data[i];
                        if (!v) return;
                        c.save();
                        c.font = 'bold 13px Inter, sans-serif';
                        c.fillStyle = '#111827';
                        c.textAlign = 'center';
                        c.textBaseline = 'bottom';
                        c.fillText(`${v}`, bar.x, bar.y - 4);
                        c.restore();
                    });
                });
            }
        };

        this.chart = new Chart(canvas, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: 'Colaboradores em Férias',
                    data: values,
                    backgroundColor: bgColors,
                    borderColor: bgColors,
                    borderWidth: 1,
                    borderRadius: 8,
                }]
            },
            plugins: [labelsPlugin],
            options: {
                responsive: true,
                maintainAspectRatio: false,
                layout: { padding: { top: 24 } },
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
                                return `Turma ${labels[i]}  —  ${v} em férias`;
                            },
                            label: (item) => {
                                const lista = nomes[item.dataIndex];
                                if (!lista || lista.length === 0) return '  Nenhum colaborador';
                                return lista.map(n => `  • ${n}`);
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { stepSize: 1, color: '#6B7280', precision: 0 },
                        grid: { color: '#F3F4F6' }
                    },
                    x: {
                        ticks: { color: '#6B7280', font: { weight: '700' } },
                        grid: { display: false }
                    }
                }
            }
        });
    }

};
