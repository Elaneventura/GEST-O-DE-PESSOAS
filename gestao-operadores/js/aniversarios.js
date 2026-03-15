/** aniversarios.js — Aniversariantes do mês e Aniversários de Casa */
const Aniversarios = {
    render() {
        const todos = DB.Operadores.getAll().filter(o => o.ativo);
        const hoje = new Date();
        const mesAtual = hoje.getMonth(); // 0-indexed

        // Aniversariantes do mês (nascimento)
        const anivMes = todos
            .filter(op => {
                if (!op.dataNascimento) return false;
                const [, m] = op.dataNascimento.split('-');
                return parseInt(m) - 1 === mesAtual;
            })
            .sort((a, b) => {
                const da = parseInt(a.dataNascimento.split('-')[2]);
                const db = parseInt(b.dataNascimento.split('-')[2]);
                return da - db;
            });

        // Aniversários de casa (admissão) — mesmo mês
        const anivCasa = todos
            .filter(op => {
                if (!op.tempoDeCasa) return false;
                const [, m] = op.tempoDeCasa.split('-');
                return parseInt(m) - 1 === mesAtual;
            })
            .sort((a, b) => {
                const da = parseInt(a.tempoDeCasa.split('-')[2]);
                const db = parseInt(b.tempoDeCasa.split('-')[2]);
                return da - db;
            });

        const mesNome = hoje.toLocaleDateString('pt-BR', { month: 'long' });
        const mesEl = document.querySelectorAll('.aniv-mes-nome');
        mesEl.forEach(el => { el.textContent = mesNome.charAt(0).toUpperCase() + mesNome.slice(1); });

        this._renderList('aniv-nascimento-tbody', anivMes, 'dataNascimento', 'nascimento');
        this._renderList('aniv-casa-tbody', anivCasa, 'tempoDeCasa', 'casa');

        document.getElementById('aniv-nasc-count').textContent = anivMes.length;
        document.getElementById('aniv-casa-count').textContent = anivCasa.length;
    },

    _renderList(tbodyId, lista, campoData, tipo) {
        const tbody = document.getElementById(tbodyId);
        if (!tbody) return;
        const hoje = new Date();

        if (lista.length === 0) {
            const label = tipo === 'nascimento' ? 'aniversariantes' : 'aniversários de casa';
            tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><i class="fas fa-birthday-cake"></i><p>Nenhum ${label} este mês</p></div></td></tr>`;
            return;
        }

        tbody.innerHTML = lista.map(op => {
            const dataStr = op[campoData];
            const [ano, , dia] = dataStr.split('-');
            const anos = hoje.getFullYear() - parseInt(ano);
            const inits = avatarInitials(op.nome);
            const ehHoje = parseInt(dia) === hoje.getDate();
            return `<tr ${ehHoje ? 'style="background:#FEF9C3"' : ''}>
              <td>
                <div style="display:flex;align-items:center;gap:10px">
                  <div style="width:34px;height:34px;border-radius:50%;background:${ehHoje ? '#FBBF24' : '#DBEAFE'};color:${ehHoje ? '#92400E' : '#2563EB'};display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700">${inits}</div>
                  <div>
                    <div class="td-name">${op.nome} ${ehHoje ? '<span style="font-size:11px">🎂 Hoje!</span>' : ''}</div>
                    <div class="td-mat">${op.matricula}</div>
                  </div>
                </div>
              </td>
              <td><span style="font-size:12px;color:var(--text-secondary)">${op.cargo || '—'}</span></td>
              <td><span class="chip">${op.turma || '—'}</span></td>
              <td style="font-size:13px;font-weight:700">Dia ${parseInt(dia)}</td>
              <td><span class="badge badge-operando">${anos} ${anos === 1 ? 'ano' : 'anos'}</span></td>
            </tr>`;
        }).join('');
    }
};
