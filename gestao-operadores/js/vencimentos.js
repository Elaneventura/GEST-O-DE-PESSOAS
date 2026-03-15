/** vencimentos.js — Alertas de vencimento de ASO, RAC e CNH */
const Vencimentos = {
    render() {
        const todos = DB.Operadores.getAll().filter(o => o.ativo);
        const hoje = new Date();
        const em30 = new Date(); em30.setDate(hoje.getDate() + 30);
        const fmtDate = s => s ? DateUtils.formatShort(s) : '—';

        const rows = [];
        todos.forEach(op => {
            ['asoVencimento', 'racVencimento', 'cnhVencimento'].forEach(campo => {
                const val = op[campo];
                if (!val) return;
                const dt = new Date(val + 'T00:00:00');
                const diffDias = Math.ceil((dt - hoje) / 86400000);
                let status, cls;
                if (diffDias < 0) { status = 'VENCIDO'; cls = 'badge-falta'; }
                else if (diffDias <= 30) { status = `${diffDias}d`; cls = 'badge-atestado'; }
                else { status = 'OK'; cls = 'badge-operando'; }
                rows.push({ op, campo, val, diffDias, status, cls });
            });
        });

        // Ordena: vencidos primeiro, depois por dias restantes
        rows.sort((a, b) => a.diffDias - b.diffDias);

        const campoLabel = { asoVencimento: 'ASO', racVencimento: 'RAC', cnhVencimento: 'CNH' };

        const tbody = document.getElementById('venc-tbody');
        if (!tbody) return;

        const alertRows = rows.filter(r => r.diffDias <= 60);

        // Count badges
        const vencidos = rows.filter(r => r.diffDias < 0).length;
        const a30 = rows.filter(r => r.diffDias >= 0 && r.diffDias <= 30).length;
        const a60 = rows.filter(r => r.diffDias > 30 && r.diffDias <= 60).length;

        const elV = document.getElementById('venc-count-vencidos');
        const el30 = document.getElementById('venc-count-30');
        const el60 = document.getElementById('venc-count-60');
        if (elV) elV.textContent = vencidos;
        if (el30) el30.textContent = a30;
        if (el60) el60.textContent = a60;

        if (alertRows.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><i class="fas fa-check-circle" style="color:var(--green-light)"></i><p>Nenhum vencimento próximo</p></div></td></tr>`;
            return;
        }

        tbody.innerHTML = alertRows.map(r => `
          <tr>
            <td>
              <div class="td-name">${r.op.nome}</div>
              <div class="td-mat">${r.op.matricula}</div>
            </td>
            <td><span style="font-size:12px">${r.op.cargo || '—'}</span></td>
            <td><span class="chip">${r.op.turma || '—'}</span></td>
            <td><strong>${campoLabel[r.campo]}</strong></td>
            <td><span style="font-size:12px">${fmtDate(r.val)}</span></td>
            <td><span class="badge ${r.cls}">${r.status === 'VENCIDO' ? '<i class="fas fa-times-circle"></i> VENCIDO' : r.status === 'OK' ? '<i class="fas fa-check"></i> OK' : `<i class="fas fa-exclamation-triangle"></i> ${r.status}`}</span></td>
          </tr>`).join('');
    }
};
