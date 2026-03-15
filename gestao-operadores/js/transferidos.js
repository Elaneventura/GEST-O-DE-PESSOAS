/** transferidos.js — Colaboradores Transferidos */
const Transferidos = {
    render() {
        this.renderTable();
    },

    renderTable() {
        const todos = DB.Operadores.getTransferidos();
        const tbody = document.getElementById('transf-tbody');
        if (!tbody) return;

        const countEl = document.getElementById('transf-count');
        if (countEl) countEl.textContent = `${todos.length} transferido${todos.length !== 1 ? 's' : ''}`;

        if (todos.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><i class="fas fa-exchange-alt"></i><p>NENHUM COLABORADOR TRANSFERIDO</p></div></td></tr>`;
            return;
        }

        tbody.innerHTML = todos.map(op => {
            const inits = avatarInitials(op.nome);
            const fmtData = d => {
                if (!d) return '<span style="color:var(--text-muted)">—</span>';
                const [y, m, dd] = d.split('-');
                return `<span style="font-size:12px;font-weight:600;color:#EA580C">${dd}/${m}/${y}</span>`;
            };
            return `<tr>
              <td>
                <div style="display:flex;align-items:center;gap:10px">
                  ${op.fotoColaborador
                    ? `<img src="${op.fotoColaborador}" style="width:34px;height:34px;border-radius:50%;object-fit:cover;flex-shrink:0">`
                    : `<div style="width:34px;height:34px;border-radius:50%;background:#FFF7ED;color:#EA580C;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0">${inits}</div>`}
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
              <td><span class="badge" style="background:#FFF7ED;color:#EA580C;border-color:#FED7AA">🔄 TRANSFERIDO</span></td>
              <td>
                <button class="btn btn-outline btn-sm" onclick="Transferidos.reativar('${op.id}')" title="Reativar no Efetivo" style="font-size:11px">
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
        const todos = DB.Operadores.getTransferidos();
        if (!todos.length) { Toast.show('Nenhum transferido para exportar', 'info'); return; }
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
            'DATA TRANSFERÊNCIA': op.dataMovimentacao ? (() => { const [y,m,d] = op.dataMovimentacao.split('-'); return `${d}/${m}/${y}`; })() : '',
            'STATUS': 'TRANSFERIDO',
        }));
        const ws = XLSX.utils.json_to_sheet(dados);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'TRANSFERIDOS');
        XLSX.writeFile(wb, `PMO - TRANSFERIDOS - ${dd}_${mm}_${aaaa}.xlsx`);
        Toast.show('Planilha exportada com sucesso!');
    }
};
