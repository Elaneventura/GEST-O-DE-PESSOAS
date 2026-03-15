/** desligados.js — Colaboradores Desligados */
const Desligados = {
    render() {
        this.renderTable();
    },

    renderTable() {
        const todos = DB.Operadores.getDesligados();
        const tbody = document.getElementById('deslig-tbody');
        if (!tbody) return;

        const countEl = document.getElementById('deslig-count');
        if (countEl) countEl.textContent = `${todos.length} desligado${todos.length !== 1 ? 's' : ''}`;

        if (todos.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><i class="fas fa-user-slash"></i><p>NENHUM COLABORADOR DESLIGADO</p></div></td></tr>`;
            return;
        }

        tbody.innerHTML = todos.map(op => {
            const inits = avatarInitials(op.nome);
            const fmtData = d => {
                if (!d) return '<span style="color:var(--text-muted)">—</span>';
                const [y, m, dd] = d.split('-');
                return `<span style="font-size:12px;font-weight:600;color:#DC2626">${dd}/${m}/${y}</span>`;
            };
            return `<tr>
              <td>
                <div style="display:flex;align-items:center;gap:10px">
                  ${op.fotoColaborador
                    ? `<img src="${op.fotoColaborador}" style="width:34px;height:34px;border-radius:50%;object-fit:cover;flex-shrink:0">`
                    : `<div style="width:34px;height:34px;border-radius:50%;background:#FEF2F2;color:#DC2626;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0">${inits}</div>`}
                  <div>
                    <div class="td-name">${op.nome}</div>
                    <div class="td-mat">${op.matricula}</div>
                  </div>
                </div>
              </td>
              <td><span style="font-size:12px;color:var(--text-secondary)">${(op.cargo || '—').toUpperCase()}</span></td>
              <td><span class="chip">${op.turma || '—'}</span></td>
              <td><span style="font-size:12px;color:var(--text-secondary)">${(op.coordenador || '—').toUpperCase()}</span></td>
              <td><span style="font-size:12px;font-weight:600;color:var(--gold)">${(op.gerencia || '—').toUpperCase()}</span></td>
              <td>${fmtData(op.dataMovimentacao)}</td>
              <td><span class="badge badge-atestado">🚻 DESLIGADO</span></td>
              <td>
                <button class="btn btn-outline btn-sm" onclick="Desligados.reativar('${op.id}')" title="Reativar no Efetivo" style="font-size:11px">
                  <i class="fas fa-undo"></i> Reativar
                </button>
              </td>
            </tr>`;
        }).join('');
    },

    reativar(id) {
        if (confirm('Deseja reativar este colaborador no Efetivo?')) {
            DB.Operadores.update(id, { situacao: 'ativo', ativo: true, statusAtividades: 'OPERANDO' });
            Toast.show('Colaborador reativado no Efetivo!');
            this.renderTable();
            try { Operadores.renderTable(); } catch(e) {}
        }
    },

    exportar() {
        const todos = DB.Operadores.getDesligados();
        if (!todos.length) { Toast.show('Nenhum desligado para exportar', 'info'); return; }
        const hoje = new Date();
        const dd = String(hoje.getDate()).padStart(2,'0');
        const mm = String(hoje.getMonth()+1).padStart(2,'0');
        const aaaa = hoje.getFullYear();
        const dados = todos.map(op => ({
            'MATRÍCULA': (op.matricula || '').toUpperCase(),
            'NOME': (op.nome || '').toUpperCase(),
            'CARGO': (op.cargo || '').toUpperCase(),
            'TURMA': (op.turma || '').toUpperCase(),
            'COORDENADOR': (op.coordenador || '').toUpperCase(),
            'GERÊNCIA': (op.gerencia || '').toUpperCase(),
            'NATUREZA': (op.natureza || '').toUpperCase(),
            'DATA DESLIGAMENTO': op.dataMovimentacao ? (() => { const [y,m,d] = op.dataMovimentacao.split('-'); return `${d}/${m}/${y}`; })() : '',
            'STATUS': 'DESLIGADO',
        }));
        const ws = XLSX.utils.json_to_sheet(dados);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'DESLIGADOS');
        XLSX.writeFile(wb, `PMO - DESLIGADOS - ${dd}_${mm}_${aaaa}.xlsx`);
        Toast.show('Planilha exportada com sucesso!');
    }
};
