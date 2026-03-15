/** turnos.js — Gestão de Escalas e Turnos */
const Turnos = {
    editingId: null,

    render() {
        this.editingId = null;
        this.renderTable();
    },

    renderTable() {
        const turnos = DB.Turnos.getAll();
        const operadores = DB.Operadores.getAll();
        const tbody = document.getElementById('tur-tbody');
        if (!tbody) return;

        tbody.innerHTML = turnos.map(t => {
            const count = operadores.filter(o => o.turnoId === t.id && o.ativo).length;
            return `
        <tr>
          <td><span style="font-size:15px;font-weight:700;color:var(--gold)">${t.nome}</span></td>
          <td><span style="font-size:13px;color:var(--text-secondary)">${t.descricao || '—'}</span></td>
          <td><span class="chip"><i class="fas fa-sign-in-alt" style="font-size:9px"></i> ${t.horarioEntrada || '—'}</span></td>
          <td><span class="chip"><i class="fas fa-sign-out-alt" style="font-size:9px"></i> ${t.horarioSaida || '—'}</span></td>
          <td>
            <span class="badge badge-operando">${count} operador${count !== 1 ? 'es' : ''}</span>
          </td>
          <td>
            <div style="display:flex;gap:6px">
              <button class="btn btn-outline btn-sm btn-icon" onclick="Turnos.openEdit('${t.id}')" title="Editar"><i class="fas fa-edit"></i></button>
              <button class="btn btn-danger btn-sm btn-icon" onclick="Turnos.confirmDelete('${t.id}','${t.nome}')" title="Remover"><i class="fas fa-trash"></i></button>
            </div>
          </td>
        </tr>
      `;
        }).join('');

        if (turnos.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><i class="fas fa-calendar-alt"></i><p>Nenhum turno cadastrado</p></div></td></tr>`;
        }
    },

    openNew() {
        this.editingId = null;
        document.getElementById('tur-modal-title').textContent = 'Novo Turno';
        document.getElementById('tur-form').reset();
        Modal.open('tur-modal');
    },

    openEdit(id) {
        const t = DB.Turnos.getById(id);
        if (!t) return;
        this.editingId = id;
        document.getElementById('tur-modal-title').textContent = 'Editar Turno';
        document.getElementById('tur-nome').value = t.nome || '';
        document.getElementById('tur-descricao').value = t.descricao || '';
        document.getElementById('tur-entrada').value = t.horarioEntrada || '';
        document.getElementById('tur-saida').value = t.horarioSaida || '';
        Modal.open('tur-modal');
    },

    save() {
        const data = {
            nome: document.getElementById('tur-nome').value.trim(),
            descricao: document.getElementById('tur-descricao').value.trim(),
            horarioEntrada: document.getElementById('tur-entrada').value,
            horarioSaida: document.getElementById('tur-saida').value,
        };
        if (!data.nome) { Toast.show('Nome do turno é obrigatório', 'error'); return; }
        if (this.editingId) {
            DB.Turnos.update(this.editingId, data);
            Toast.show('Turno atualizado!');
        } else {
            DB.Turnos.create(data);
            Toast.show('Turno criado com sucesso!');
        }
        Modal.close('tur-modal');
        this.renderTable();
    },

    confirmDelete(id, nome) {
        const ops = DB.Operadores.getAll().filter(o => o.turnoId === id && o.ativo);
        if (ops.length > 0) {
            Toast.show(`Não é possível remover: ${ops.length} operador(es) usam este turno`, 'error'); return;
        }
        if (confirm(`Remover o turno "${nome}"?`)) {
            DB.Turnos.delete(id);
            Toast.show('Turno removido');
            this.renderTable();
        }
    }
};

/** hierarquia.js — Gestão de Hierarquia */
const Hierarquia = {
    editingId: null,

    render() {
        this.editingId = null;
        this.renderList();
    },

    renderList() {
        const hierarquias = DB.Hierarquias.getAll();
        const operadores = DB.Operadores.getAll().filter(o => o.ativo);
        const el = document.getElementById('hier-list');
        if (!el) return;

        el.innerHTML = hierarquias.map(h => {
            const count = operadores.filter(o => o.hierarquiaId === h.id).length;
            const pct = operadores.length ? Math.round(count / operadores.length * 100) : 0;
            return `
        <div class="panel" style="margin-bottom:12px">
          <div style="display:flex;align-items:center;gap:16px;padding:16px 20px">
            <div style="width:48px;height:48px;border-radius:12px;background:${h.cor}22;display:flex;align-items:center;justify-content:center;flex-shrink:0">
              <span style="font-size:20px;font-weight:800;color:${h.cor}">${h.nivel}</span>
            </div>
            <div style="flex:1">
              <div style="font-size:15px;font-weight:700;color:${h.cor};margin-bottom:4px">${h.nome}</div>
              <div style="display:flex;align-items:center;gap:8px">
                <div style="flex:1;height:6px;background:var(--bg-dark);border-radius:3px;overflow:hidden">
                  <div style="height:100%;width:${pct}%;background:${h.cor};border-radius:3px;transition:width 0.5s ease"></div>
                </div>
                <span style="font-size:11px;color:var(--text-muted);white-space:nowrap">${count} operador${count !== 1 ? 'es' : ''} (${pct}%)</span>
              </div>
            </div>
            <div style="display:flex;gap:6px">
              <button class="btn btn-outline btn-sm btn-icon" onclick="Hierarquia.openEdit('${h.id}')"><i class="fas fa-edit"></i></button>
              <button class="btn btn-danger btn-sm btn-icon" onclick="Hierarquia.confirmDelete('${h.id}','${h.nome}')"><i class="fas fa-trash"></i></button>
            </div>
          </div>
        </div>
      `;
        }).join('');

        if (hierarquias.length === 0) {
            el.innerHTML = `<div class="empty-state"><i class="fas fa-sitemap"></i><p>Nenhuma hierarquia configurada</p></div>`;
        }
    },

    openNew() {
        this.editingId = null;
        document.getElementById('hier-modal-title').textContent = 'Nova Hierarquia';
        document.getElementById('hier-form').reset();
        document.getElementById('hier-cor').value = '#3B82F6';
        Modal.open('hier-modal');
    },

    openEdit(id) {
        const h = DB.Hierarquias.getById(id);
        if (!h) return;
        this.editingId = id;
        document.getElementById('hier-modal-title').textContent = 'Editar Hierarquia';
        document.getElementById('hier-nome').value = h.nome || '';
        document.getElementById('hier-nivel').value = h.nivel || 1;
        document.getElementById('hier-cor').value = h.cor || '#3B82F6';
        Modal.open('hier-modal');
    },

    save() {
        const data = {
            nome: document.getElementById('hier-nome').value.trim(),
            nivel: parseInt(document.getElementById('hier-nivel').value),
            cor: document.getElementById('hier-cor').value,
        };
        if (!data.nome) { Toast.show('Nome é obrigatório', 'error'); return; }
        if (this.editingId) {
            DB.Hierarquias.update(this.editingId, data);
            Toast.show('Hierarquia atualizada!');
        } else {
            DB.Hierarquias.create(data);
            Toast.show('Hierarquia criada!');
        }
        Modal.close('hier-modal');
        this.renderList();
    },

    confirmDelete(id, nome) {
        const ops = DB.Operadores.getAll().filter(o => o.hierarquiaId === id && o.ativo);
        if (ops.length > 0) {
            Toast.show(`Não é possível remover: ${ops.length} operador(es) usam esta hierarquia`, 'error'); return;
        }
        if (confirm(`Remover a hierarquia "${nome}"?`)) {
            DB.Hierarquias.delete(id);
            Toast.show('Hierarquia removida');
            this.renderList();
        }
    }
};
