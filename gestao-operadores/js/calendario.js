/** calendario.js — Calendário Mensal de Ausências (v2 — com contagem de férias por dia) */
const Calendario = {
    year: new Date().getFullYear(),
    month: new Date().getMonth(),

    render() {
        this.draw();
    },

    draw() {
        const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
        const dias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
        const today = DateUtils.hoje();

        document.getElementById('cal-month-label').textContent = `${meses[this.month]} ${this.year}`;

        // Labels dos dias da semana
        const labelsEl = document.getElementById('cal-day-labels');
        if (labelsEl) labelsEl.innerHTML = dias.map(d => `<div class="cal-day-label">${d}</div>`).join('');

        // Busca ausências do mês
        const firstDay = `${this.year}-${String(this.month + 1).padStart(2, '0')}-01`;
        const lastDay = `${this.year}-${String(this.month + 1).padStart(2, '0')}-${new Date(this.year, this.month + 1, 0).getDate()}`;
        const ausencias = DB.Ausencias.getByPeriodo(firstDay, lastDay);
        const operadores = DB.Operadores.getAll();
        const opMap = {};
        operadores.forEach(o => { opMap[o.id] = o; });

        const days = DateUtils.monthDays(this.year, this.month);

        const gridEl = document.getElementById('cal-grid');
        if (!gridEl) return;

        gridEl.innerHTML = days.map(({ date, otherMonth }) => {
            const ausHoje = ausencias.filter(a => a.dataInicio <= date && a.dataFim >= date);
            const feriaAusHoje = ausHoje.filter(a =>
                (a.tipo || '').toLowerCase() === 'ferias' ||
                (a.tipo || '').toUpperCase() === 'FÉRIAS'
            );
            // IDs já cobertos por ausência formal de férias
            const feriaIds = new Set(feriaAusHoje.map(a => a.operadorId));
            // Adiciona quem tem statusAtividades=FÉRIAS mas sem ausência registrada no dia
            const feriaStatus = operadores.filter(o =>
                o.ativo &&
                (o.statusAtividades || '').toUpperCase() === 'FÉRIAS' &&
                !feriaIds.has(o.id)
            );
            const feriaHoje = feriaAusHoje.length + feriaStatus.length;
            const isToday = date === today;
            let cls = 'cal-day';
            if (otherMonth) cls += ' other-month';
            if (isToday) cls += ' today';
            if (ausHoje.length > 0) cls += ' has-ausencia';
            const dayNum = date.split('-')[2];

            // Badge de quantidade de férias no dia
            const feriasBadge = feriaHoje > 0 && !otherMonth
                ? `<div title="${feriaHoje} pessoa${feriaHoje !== 1 ? 's' : ''} em férias" style="
                    position:absolute;top:4px;right:5px;
                    background:#2563EB;color:#fff;
                    border-radius:20px;padding:1px 7px;
                    font-size:9px;font-weight:800;line-height:16px;
                    box-shadow:0 1px 4px rgba(37,99,235,0.4);
                    white-space:nowrap;
                  "><i class="fas fa-umbrella-beach" style="font-size:7px"></i> ${feriaHoje}</div>`
                : '';

            // "+N mais" removido conforme solicitado — nomes removidos, apenas badge
            return `<div class="${cls}" style="position:relative"><div class="cal-day-num">${dayNum}</div>${feriasBadge}</div>`;
        }).join('');

        // Legenda e lista de nomes
        this.renderLegenda(ausencias, opMap, firstDay, lastDay);
    },

    /** Gera os chips de "N pessoas em férias por dia" */
    renderFeriasPorDia(ausencias, opMap, firstDay, lastDay) {
        const el = document.getElementById('cal-ferias-por-dia');
        if (!el) return;

        const today = DateUtils.hoje();
        const mes = String(this.month + 1).padStart(2, '0');
        const nomeMes = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'][this.month];

        // Filtra apenas férias
        const ausFerias = ausencias.filter(a =>
            (a.tipo || '').toLowerCase() === 'ferias' ||
            (a.tipo || '').toUpperCase() === 'FÉRIAS'
        );

        if (ausFerias.length === 0) {
            el.innerHTML = `<div style="padding:12px 16px;font-size:12px;color:var(--text-muted);font-style:italic">Nenhuma férias registrada neste mês.</div>`;
            return;
        }

        // Conta por cada dia do mês
        const totalDias = new Date(this.year, this.month + 1, 0).getDate();
        const contaPorDia = {};
        for (let d = 1; d <= totalDias; d++) {
            const dateStr = `${this.year}-${mes}-${String(d).padStart(2, '0')}`;
            const count = ausFerias.filter(a => a.dataInicio <= dateStr && a.dataFim >= dateStr).length;
            if (count > 0) contaPorDia[d] = count;
        }

        if (Object.keys(contaPorDia).length === 0) {
            el.innerHTML = `<div style="padding:12px 16px;font-size:12px;color:var(--text-muted);font-style:italic">Nenhuma férias registrada neste mês.</div>`;
            return;
        }

        const maxCount = Math.max(...Object.values(contaPorDia), 1);

        const chips = Object.entries(contaPorDia).map(([dia, count]) => {
            const dateStr = `${this.year}-${mes}-${String(dia).padStart(2, '0')}`;
            const isHoje = dateStr === today;
            const intensidade = count / maxCount;
            const bgAlpha = 0.12 + intensidade * 0.55;
            const bgColor = isHoje ? '#1B56CC' : `rgba(37,99,235,${bgAlpha.toFixed(2)})`;
            const txtColor = isHoje ? '#fff' : (intensidade > 0.6 ? '#1E3A8A' : '#2563EB');
            return `<div title="${count} pessoa${count !== 1 ? 's' : ''} em férias no dia ${dia}/${mes}" style="
                display:inline-flex;flex-direction:column;align-items:center;justify-content:center;
                background:${bgColor};color:${txtColor};
                border-radius:8px;padding:7px 10px;font-size:11px;font-weight:700;
                min-width:48px;cursor:default;gap:2px;flex-shrink:0;transition:transform .15s;
                ${isHoje ? 'box-shadow:0 2px 10px rgba(27,86,204,0.4);outline:2px solid #1B56CC;' : 'border:1px solid rgba(37,99,235,0.2);'}
            " onmouseover="this.style.transform='translateY(-2px)'" onmouseout="this.style.transform=''">
                <span style="font-size:16px;font-weight:800;line-height:1">${count}</span>
                <span style="font-size:9px;font-weight:600;opacity:0.85">${String(dia).padStart(2,'0')}/${nomeMes}</span>
            </div>`;
        }).join('');

        el.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
                <span style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:.07em">
                    <i class="fas fa-users" style="color:#2563EB"></i> Pessoas em Férias por Dia
                </span>
                <span class="chip">${Object.values(contaPorDia).reduce((a,b)=>a+b,0) > 0 ? `Máx: ${maxCount} pessoa${maxCount !== 1 ? 's' : ''}` : ''}</span>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px">${chips}</div>
        `;
    },

    renderLegenda(ausencias, opMap, firstDay, lastDay) {
        const el = document.getElementById('cal-lista');
        if (!el) return;

        const hoje = DateUtils.hoje();
        const vistoIds = new Set();
        const lista = [];

        // Fonte 1: ausências registradas no Aviso de Ausência com tipo FÉRIAS
        ausencias
            .filter(a => (a.tipo || '').toLowerCase() === 'ferias' || (a.tipo || '').toUpperCase() === 'FÉRIAS')
            .forEach(a => {
                const op = opMap[a.operadorId];
                if (!op || vistoIds.has(op.id)) return;
                vistoIds.add(op.id);
                lista.push({ op, dataInicio: a.dataInicio, dataFim: a.dataFim, fonte: 'ausencia' });
            });

        // Fonte 2: colaboradores com statusAtividades = FÉRIAS (mesmo sem ausência formal)
        DB.Operadores.getAll()
            .filter(o => o.ativo && (o.statusAtividades || '').toUpperCase() === 'FÉRIAS')
            .forEach(op => {
                if (vistoIds.has(op.id)) return;
                vistoIds.add(op.id);
                lista.push({ op, dataInicio: null, dataFim: null, fonte: 'status' });
            });

        lista.sort((a, b) => {
            if (a.dataInicio && b.dataInicio) return a.dataInicio.localeCompare(b.dataInicio);
            if (a.dataInicio) return -1;
            if (b.dataInicio) return 1;
            return a.op.nome.localeCompare(b.op.nome);
        });

        if (lista.length === 0) {
            el.innerHTML = `<div class="empty-state" style="padding:20px"><i class="fas fa-umbrella-beach"></i><p>NENHUMA FÉRIAS REGISTRADA NESTE MÊS</p></div>`;
            return;
        }

        el.innerHTML = lista.map(({ op, dataInicio, dataFim, fonte }) => {
            const dias = (dataInicio && dataFim) ? DateUtils.diffDays(dataInicio, dataFim) + 1 : null;
            const restam = dataFim ? DateUtils.diffDays(hoje, dataFim) : null;
            const badgeLabel = restam === null ? 'FÉRIAS' :
                restam < 0 ? 'RETORNOU' :
                restam === 0 ? 'RETORNA HOJE' : `${restam}d restantes`;
            const badgeCor = restam === null ? 'badge-ferias' :
                restam < 0 ? 'badge-operando' :
                restam === 0 ? 'badge-atestado' : 'badge-ferias';
            const datesStr = (dataInicio && dataFim)
                ? `${DateUtils.formatShort(dataInicio)} → ${DateUtils.formatShort(dataFim)}${dias ? ` &middot; <strong>${dias} DIA${dias !== 1 ? 'S' : ''}</strong>` : ''}`
                : `<span style="color:var(--text-muted);font-style:italic">Datas não registradas</span>`;
            return `
        <div class="retorno-item">
          <div class="retorno-avatar" style="background:var(--blue-dim);color:var(--blue)">${avatarInitials(op.nome)}</div>
          <div class="retorno-info">
            <div class="retorno-name">${op.nome.toUpperCase()}</div>
            <div class="retorno-date">${datesStr}</div>
          </div>
          <span class="badge ${badgeCor}" style="font-size:10px;white-space:nowrap">${badgeLabel}</span>
        </div>`;
        }).join('');
    },

    prevMonth() {
        if (this.month === 0) { this.month = 11; this.year--; }
        else this.month--;
        this.draw();
    },

    nextMonth() {
        if (this.month === 11) { this.month = 0; this.year++; }
        else this.month++;
        this.draw();
    },

    goToday() {
        this.year = new Date().getFullYear();
        this.month = new Date().getMonth();
        this.draw();
    }
};
