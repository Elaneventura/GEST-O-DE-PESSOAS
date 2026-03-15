/** excluidos.js — Colaboradores Excluídos */
const Excluidos = {
  render() {
    this.renderTable();
  },

  renderTable() {
    const todos = DB.Operadores.getExcluidos();
    const tbody = document.getElementById('excl-tbody');
    if (!tbody) return;

    const countEl = document.getElementById('excl-count');
    if (countEl) countEl.textContent = `${todos.length} excluído${todos.length !== 1 ? 's' : ''}`;

    if (todos.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><i class="fas fa-trash-alt"></i><p>NENHUM COLABORADOR EXCLUÍDO</p></div></td></tr>`;
      return;
    }

    tbody.innerHTML = todos.map(op => {
      const inits = avatarInitials(op.nome);
      const dataExcl = op.dataExclusao ? new Date(op.dataExclusao).toLocaleDateString('pt-BR') : '—';
      return `<tr>
              <td>
                <div style="display:flex;align-items:center;gap:10px">
                  ${op.fotoColaborador
          ? `<img src="${op.fotoColaborador}" style="width:34px;height:34px;border-radius:50%;object-fit:cover;flex-shrink:0;opacity:.6">`
          : `<div style="width:34px;height:34px;border-radius:50%;background:#F3F4F6;color:#9CA3AF;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0">${inits}</div>`}
                  <div>
                    <div class="td-name" style="color:var(--text-muted)">${op.nome}</div>
                    <div class="td-mat">${op.matricula}</div>
                  </div>
                </div>
              </td>
              <td><span style="font-size:12px;color:var(--text-secondary)">${(op.cargo || '—').toUpperCase()}</span></td>
              <td><span class="chip">${op.turma || '—'}</span></td>
              <td><span style="font-size:12px;color:var(--text-muted)">${dataExcl}</span></td>
              <td colspan="2">
                <span style="font-size:12px;color:var(--red);font-weight:600">
                  ${op.motivoExclusao || '—'}
                </span>
              </td>
              <td>
                <button class="btn btn-outline btn-sm" onclick="Excluidos.restaurar('${op.id}')" title="Restaurar no Efetivo" style="font-size:11px">
                  <i class="fas fa-undo"></i> Restaurar
                </button>
              </td>
            </tr>`;
    }).join('');
  },

  restaurar(id) {
    if (confirm('Deseja restaurar este colaborador no Efetivo?')) {
      DB.Operadores.update(id, { situacao: 'ativo', ativo: true, statusAtividades: 'OPERANDO', motivoExclusao: '', dataExclusao: '' });
      Toast.show('Colaborador restaurado no Efetivo!');
      this.renderTable();
      try { Operadores.renderTable(); } catch (e) { }
    }
  }
};
