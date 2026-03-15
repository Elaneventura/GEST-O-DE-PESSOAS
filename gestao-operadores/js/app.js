/**
 * app.js — Roteador SPA + Utilitários Globais
 */

// ── Toast ─────────────────────────────────────────────
const Toast = {
    show(msg, type = 'success', duration = 3000) {
        const icons = { success: 'fa-check-circle', error: 'fa-times-circle', info: 'fa-info-circle', warning: 'fa-exclamation-triangle' };
        const container = document.getElementById('toast-container');
        const el = document.createElement('div');
        el.className = `toast ${type}`;
        el.innerHTML = `<i class="fas ${icons[type] || 'fa-info-circle'}"></i><span>${msg}</span>`;
        container.appendChild(el);
        setTimeout(() => el.remove(), duration);
    }
};

// ── Modal ─────────────────────────────────────────────
const Modal = {
    open(id) {
        document.getElementById(id)?.classList.add('open');
    },
    close(id) {
        document.getElementById(id)?.classList.remove('open');
    },
    closeAll() {
        document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
    }
};

// Fechar modal clicando fora
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) Modal.closeAll();
});

// ── Roteador ──────────────────────────────────────────
const Router = {
    currentView: null,
    routes: {
        dashboard: () => Dashboard.render(),
        fmds: () => FMDS.render(),
        operadores: () => Operadores.render(),
        ferias: () => { Ferias.render(); Calendario.goToday(); Calendario.render(); },
        ausencias: () => Ausencias.render(),
        transferidos: () => Transferidos.render(),
        desligados: () => Desligados.render(),
        excluidos: () => Excluidos.render(),
        vencimentos: () => Vencimentos.render(),
        aniversarios: () => Aniversarios.render(),
        relatorios: () => Relatorios.render(),
        importacao: () => Importacao.render(),
        ferramentas: () => Ferramentas.render(),
    },
    navigate(view) {
        // Esconde todas as views
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

        // Mostra a view correta
        const viewEl = document.getElementById(`view-${view}`);
        if (viewEl) viewEl.classList.add('active');

        // Marca nav item como ativo
        const navEl = document.querySelector(`[data-view="${view}"]`);
        if (navEl) navEl.classList.add('active');

        this.currentView = view;
        const handler = this.routes[view];
        if (handler) handler();

        // Atualiza header
        const titles = {
            dashboard: { title: 'Dashboard', subtitle: 'Visão geral da equipe hoje' },
            fmds: { title: 'FMDS', subtitle: 'Absenteísmo por Coordenador — Escala 3×3' },
            operadores: { title: 'Efetivo', subtitle: 'Gestão do quadro de pessoal' },
            ferias: { title: 'Férias', subtitle: 'Colaboradores em período de férias' },
            ausencias: { title: 'Aviso de Ausência', subtitle: 'Controle de férias e afastamentos' },
            transferidos: { title: 'Transferidos', subtitle: 'Colaboradores transferidos' },
            desligados: { title: 'Desligados', subtitle: 'Colaboradores desligados' },
            excluidos: { title: 'Excluídos', subtitle: 'Colaboradores excluídos do sistema' },
            calendario: { title: 'Calendário de Férias', subtitle: 'Visualização mensal de ausências' },
            vencimentos: { title: 'Vencimentos', subtitle: 'Alertas de ASO, RAC e CNH' },
            aniversarios: { title: 'Aniversários', subtitle: 'Aniversariantes do mês e tempo de casa' },
            relatorios: { title: 'Relatórios', subtitle: 'Exportação e análise de dados' },
            importacao: { title: 'Importar Planilha', subtitle: 'Importar dados do Excel (.xlsx)' },
            ferramentas: { title: 'Ferramentas Proativas', subtitle: 'Alertas, ações rápidas e diagnóstico da equipe' },
        };
        const info = titles[view] || { title: view, subtitle: '' };
        document.getElementById('header-title').textContent = info.title;


        // Fechar sidebar mobile
        document.getElementById('sidebar').classList.remove('open');
        window.location.hash = view;
    }
};

// ── Helpers de Data ───────────────────────────────────
const DateUtils = {
    hoje: () => new Date().toISOString().split('T')[0],
    format(dateStr, opts = {}) {
        if (!dateStr) return '—';
        const [y, m, d] = dateStr.split('-');
        const date = new Date(+y, +m - 1, +d);
        return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', ...opts });
    },
    formatShort(dateStr) {
        if (!dateStr) return '—';
        const [y, m, d] = dateStr.split('-');
        return `${d}/${m}/${y}`;
    },
    diffDays(a, b) {
        const da = new Date(a), db = new Date(b);
        return Math.ceil((db - da) / 86400000);
    },
    isToday(dateStr) {
        return dateStr === this.hoje();
    },
    addDays(dateStr, n) {
        const d = new Date(dateStr);
        d.setDate(d.getDate() + n);
        return d.toISOString().split('T')[0];
    },
    monthDays(year, month) {
        // month 0-indexed
        const first = new Date(year, month, 1);
        const last = new Date(year, month + 1, 0);
        const days = [];
        // Padding início
        for (let i = 0; i < first.getDay(); i++) {
            const d = new Date(year, month, -i);
            days.unshift({ date: d.toISOString().split('T')[0], otherMonth: true });
        }
        for (let i = 1; i <= last.getDate(); i++) {
            const d = new Date(year, month, i);
            days.push({ date: d.toISOString().split('T')[0], otherMonth: false });
        }
        // Padding fim
        const rem = (7 - (days.length % 7)) % 7;
        for (let i = 1; i <= rem; i++) {
            const d = new Date(year, month + 1, i);
            days.push({ date: d.toISOString().split('T')[0], otherMonth: true });
        }
        return days;
    }
};

// ── Labels e Cores de Tipos de Ausência ───────────────
const TipoAusencia = {
    ferias: { label: 'Férias', icon: 'fa-umbrella-beach', cls: 'badge-ferias' },
    atestado: { label: 'Atestado Médico', icon: 'fa-file-medical', cls: 'badge-atestado' },
    falta: { label: 'Falta', icon: 'fa-user-times', cls: 'badge-falta' },
    treinamento: { label: 'Em Treinamento', icon: 'fa-graduation-cap', cls: 'badge-treinamento' },
    compensacao: { label: 'Comp. de Horas', icon: 'fa-clock', cls: 'badge-compensacao' },
    afastamento: { label: 'Afastamento', icon: 'fa-user-slash', cls: 'badge-afastamento' },
};

const badgeStatus = (status) => {
    const mapa = {
        operando: `<span class="badge badge-operando"><i class="fas fa-circle" style="font-size:7px"></i> Operando</span>`,
        ferias: `<span class="badge badge-ferias"><i class="fas fa-umbrella-beach"></i> De Férias</span>`,
        atestado: `<span class="badge badge-atestado"><i class="fas fa-file-medical"></i> Atestado</span>`,
        falta: `<span class="badge badge-falta"><i class="fas fa-user-times"></i> Falta</span>`,
        treinamento: `<span class="badge badge-treinamento"><i class="fas fa-graduation-cap"></i> Treinamento</span>`,
        compensacao: `<span class="badge badge-compensacao"><i class="fas fa-clock"></i> Comp. Horas</span>`,
        afastamento: `<span class="badge badge-afastamento"><i class="fas fa-user-slash"></i> Afastamento</span>`,
    };
    return mapa[status] || `<span class="badge">${status}</span>`;
};

const avatarInitials = (nome) => {
    if (!nome) return '?';
    const parts = nome.trim().split(' ');
    return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase();
};

// ── Última Atualização ────────────────────────────────
function updateLastUpdateTimestamp() {
    try {
        const snaps = JSON.parse(localStorage.getItem('gop_backups') || '[]');
        const el = document.getElementById('last-update-time');
        if (!el) return;
        if (snaps.length === 0) {
            el.textContent = '—';
            return;
        }
        // Pega o snapshot mais recente
        const ultimo = snaps.reduce((a, b) => (a.timestamp || 0) > (b.timestamp || 0) ? a : b);
        if (ultimo && ultimo.timestamp) {
            const dt = new Date(ultimo.timestamp);
            el.textContent = dt.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
                + ' ' + dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        } else {
            el.textContent = '—';
        }
    } catch (e) {
        console.warn('[LastUpdate] Erro:', e);
    }
}

// ── Init ──────────────────────────────────────────────
function startApp() {
    DB.seed();
    Backup.init();

    // Atualiza timestamp da última atualização na sidebar
    updateLastUpdateTimestamp();
    // Escuta escrita de dados para atualizar o timestamp
    document.addEventListener('gop:write', () => {
        setTimeout(updateLastUpdateTimestamp, 1500); // aguarda o snapshot ser salvo
    });
    // Escuta novo snapshot salvo (disparado pelo Backup.salvar)
    window.addEventListener('gop:backup', () => {
        setTimeout(updateLastUpdateTimestamp, 100);
    });

    // Atualiza data no header
    document.getElementById('header-date').textContent =
        new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });

    // Event listeners nav
    document.querySelectorAll('[data-view]').forEach(el => {
        el.addEventListener('click', () => Router.navigate(el.dataset.view));
    });

    // Burger menu (mobile)
    document.getElementById('btn-burger')?.addEventListener('click', () => {
        document.getElementById('sidebar').classList.toggle('open');
    });

    // Rota inicial
    const hash = window.location.hash.replace('#', '') || 'dashboard';
    Router.navigate(hash);

    // ── Maiúsculas automáticas em todos os campos de texto ──
    document.addEventListener('input', (e) => {
        const el = e.target;
        const skipTypes = ['date', 'month', 'time', 'email', 'password', 'number', 'file', 'range', 'color', 'checkbox', 'radio'];
        if (
            (el.tagName === 'INPUT' && !skipTypes.includes(el.type)) ||
            el.tagName === 'TEXTAREA'
        ) {
            const pos = el.selectionStart;
            el.value = el.value.toUpperCase();
            try { el.setSelectionRange(pos, pos); } catch(e) {}
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    // Inicializa o sistema de autenticação
    // Se houver sessão ativa, mostra o app imediatamente
    Auth.init();
    if (Auth.isLoggedIn()) {
        startApp();
    }
    // Se não estiver logado, a tela de login fica visível.
    // O Auth.handleSubmit() chama startApp() após login bem-sucedido.
});
