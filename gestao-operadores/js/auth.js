/** auth.js — Sistema de Login PMO */
const Auth = {
    SESSION_KEY: 'pmo_session',

    /* Lista de usuários (user → password → nome exibido → iniciais → perfil) */
    USERS: [
        { user: '81020721', pass: '81020721', nome: 'Gestão PMO', initials: 'GP', perfil: 'admin' },
    ],

    /* Verifica se há sessão ativa */
    isLoggedIn() {
        return !!sessionStorage.getItem(this.SESSION_KEY);
    },

    /* Retorna os dados do usuário logado */
    getUser() {
        try { return JSON.parse(sessionStorage.getItem(this.SESSION_KEY)); }
        catch { return null; }
    },

    /* Tenta fazer login; retorna true/false */
    login(user, pass) {
        const found = this.USERS.find(u =>
            u.user.toLowerCase() === user.trim().toLowerCase() &&
            u.pass === pass
        );
        if (found) {
            sessionStorage.setItem(this.SESSION_KEY, JSON.stringify(found));
            return true;
        }
        return false;
    },

    /* Encerra sessão */
    logout() {
        sessionStorage.removeItem(this.SESSION_KEY);
        location.reload();
    },

    /* Exibe/oculta a tela de login e o app */
    init() {
        if (this.isLoggedIn()) {
            this._showApp();
        } else {
            this._showLogin();
        }
    },

    _showApp() {
        document.getElementById('login-screen').style.display = 'none';
        document.getElementById('app-root').style.display = '';

        /* Atualiza o avatar e nome no header */
        const u = this.getUser();
        if (u) {
            const av = document.getElementById('header-avatar');
            if (av) {
                av.textContent = u.initials;
                av.title = u.nome;
            }
            const nm = document.getElementById('header-user-name');
            if (nm) nm.textContent = u.nome;
        }
    },

    _showLogin() {
        document.getElementById('login-screen').style.display = 'flex';
        document.getElementById('app-root').style.display = 'none';
    },

    /* Chamado pelo form de login */
    handleSubmit(e) {
        e.preventDefault();
        const user = document.getElementById('login-user').value;
        const pass = document.getElementById('login-pass').value;
        const errEl = document.getElementById('login-error');
        const btn = document.getElementById('login-btn');

        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Entrando…';

        setTimeout(() => {
            if (Auth.login(user, pass)) {
                Auth._showApp();
                /* Inicializa o app */
                if (typeof startApp === 'function') startApp();
            } else {

                errEl.textContent = 'Usuário ou senha inválidos.';
                errEl.style.display = 'block';
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-sign-in-alt"></i> Entrar';
                const passEl = document.getElementById('login-pass');
                passEl.value = '';
                passEl.focus();
            }
        }, 500);
    }
};
