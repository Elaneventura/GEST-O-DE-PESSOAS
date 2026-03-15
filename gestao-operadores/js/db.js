/**
 * DB.js — Camada de Abstração de Dados (v2 — colunas completas do PMO)
 * ========================================================================
 * Schema do Operador (alinhado 100% com a planilha PMO):
 * {
 *   id, matricula, nome, cargo, supervisor, gerencia, turma,
 *   statusAtividades,  — Status de Atividades (ex: Férias, Operando, Atestado…)
 *   observacoes,        — Observações livres
 *   diasAtestado,       — n° dias de atestado
 *   dataInicioFerias, dataRetornoFerias,
 *   natureza,           — ADM | OPERACIONAL
 *   tempoDeCasa,        — Ex: "5 anos 3 meses"
 *   dataNascimento,
 *   genero,             — M | F
 *   statusMDM,          — Status MDM
 *   equipamentos: {     — Qualificação por equipamento (vazio = não habilitado)
 *     '793CD', '794AC', '797F', '930E', '830AC_DC',
 *     'ESC_BUCYRUS_495HR', 'ESC_CAT_7495', 'ESC_BUCYRUS_495HR2',
 *     'ESC_BUCYRUS_395HR', 'PC_8000_KP', 'PC_2000',
 *     'PA_CARR_LETOUR', 'MEGA_TANK_785D', 'CAT_777_FG',
 *     'ESC_HITACHI_2600_7', 'ES_XCMG_XE_2000', 'RESERVA4'
 *   },
 *   ativo, createdAt, updatedAt
 * }
 *
 * PARA MIGRAR PARA BANCO DE DADOS: substitua read()/write() por fetch('/api/...')
 */

const EQUIPAMENTOS_LISTA = [
  { key: '793CD', label: '793CD' },
  { key: '794AC', label: '794AC' },
  { key: '797F', label: '797F' },
  { key: '930E', label: '930E' },
  { key: '830AC_DC', label: '830AC/DC' },
  { key: 'ESC_BUCYRUS_495HR', label: 'ESC BUCYRUS 495HR' },
  { key: 'ESC_CAT_7495', label: 'ESC CAT 7495' },
  { key: 'ESC_BUCYRUS_495HR2', label: 'ESC BUCYRUS 495HR²' },
  { key: 'ESC_BUCYRUS_395HR', label: 'ESC BUCYRUS 395HR' },
  { key: 'PC_8000_KP', label: 'PC 8000 KP' },
  { key: 'PC_2000', label: 'PC 2000' },
  { key: 'PA_CARR_LETOUR', label: 'PÁ CARR LETOUR' },
  { key: 'MEGA_TANK_785D', label: 'MEGA TANK 785D' },
  { key: 'CAT_777_FG', label: 'CAT 777 F/G' },
  { key: 'ESC_HITACHI_2600_7', label: 'ESC HITACHI 2600-7' },
  { key: 'ES_XCMG_XE_2000', label: 'ES XCMG XE 2000' },
  { key: 'XE_5600', label: 'XE - 5600' },
];

const STATUS_MDM = [
  'Permanent', 'Trainee Operacional', 'AFA/On Leave',
  'PCD - Suspended', 'PCD', 'Suspended',
];

const COORDENADORES = [
  'TRANSPORTE A-1', 'TRANSPORTE A-2', 'CARGA A',
  'TRANSPORTE B-1', 'TRANSPORTE B-2', 'CARGA B',
  'TRANSPORTE C-1', 'TRANSPORTE C-2', 'CARGA C',
  'TRANSPORTE D-1', 'TRANSPORTE D-2', 'CARGA D',
  'COORD CONTROLE OPERAC MINA',
  'GER OPERAÇÃO MINA EIXO N4',
];

const GERENCIAS = ['GER OP. MINA EIXO N4'];



const STATUS_ATIVIDADES = [
  'OPERANDO', 'FÉRIAS', 'ATESTADO', 'TREINAMENTO',
  'AFA >180', 'AFA <180', 'RESTRITO', 'RESTRITO PARCIAL', 'SUSPENSO',
  'NA VALE', 'LICENÇA MATERNIDADE', 'LICENÇA PATERNIDADE',
  'JUSTIFICADA', 'NÃO JUSTIFICADA', 'PRIMEIRO SOCORROS', 'TRANSFERIDO',
];

const DB = (() => {
  const KEYS = {
    operadores: 'gop_operadores',
    ausencias: 'gop_ausencias',
    ausencias_excluidas: 'gop_ausencias_excluidas',
    ferramentas_proativas: 'gop_ferramentas_proativas',
    turnos: 'gop_turnos',
    hierarquias: 'gop_hierarquias',
    gerencias: 'gop_gerencias',
  };

  const genId = () => '_' + Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
  const now = () => new Date().toISOString();

  const read = (key) => {
    try { return JSON.parse(localStorage.getItem(key)) || []; }
    catch { return []; }
  };
  const write = (key, data) => {
    localStorage.setItem(key, JSON.stringify(data));
    window.dispatchEvent(new CustomEvent('gop:write', { detail: { key } }));
  };

  const emptyEquipamentos = () => {
    const obj = {};
    EQUIPAMENTOS_LISTA.forEach(e => { obj[e.key] = ''; });
    return obj;
  };

  // ── Seed ─────────────────────────────────────────────
  const seed = () => {
    if (read(KEYS.hierarquias).length === 0) {
      write(KEYS.hierarquias, [
        { id: 'h1', nome: 'Coordenação', nivel: 1, cor: '#F0A500' },
        { id: 'h2', nome: 'Controle', nivel: 2, cor: '#3B82F6' },
        { id: 'h3', nome: 'Operação', nivel: 3, cor: '#10B981' },
      ]);
    }
    if (read(KEYS.turnos).length === 0) {
      write(KEYS.turnos, [
        { id: 't1', nome: '3x3', descricao: 'Três dias trabalho / três folga', horarioEntrada: '06:00', horarioSaida: '18:00' },
        { id: 't2', nome: '5x2', descricao: 'Segunda a sexta', horarioEntrada: '08:00', horarioSaida: '17:00' },
        { id: 't3', nome: '22x22', descricao: 'Vinte e dois dias trabalho / folga', horarioEntrada: '07:00', horarioSaida: '19:00' },
        { id: 't4', nome: '12x36', descricao: 'Doze horas trabalho / trinta e seis', horarioEntrada: '06:00', horarioSaida: '18:00' },
      ]);
    }
    if (read(KEYS.gerencias).length === 0) {
      write(KEYS.gerencias, [
        { id: 'g1', nome: 'PMO', cor: '#F0A500' },
        { id: 'g2', nome: 'MANUTENÇÃO', cor: '#3B82F6' },
        { id: 'g3', nome: 'OPERAÇÕES', cor: '#10B981' },
      ]);
    }
    if (read(KEYS.operadores).length === 0) {
      const eq1 = { ...emptyEquipamentos(), '793CD': 'HABILITADO', 'PC_8000_KP': 'HABILITADO', 'CAT_777_FG': 'EM TREINAMENTO' };
      const eq2 = { ...emptyEquipamentos(), 'ESC_BUCYRUS_495HR': 'HABILITADO', 'ESC_CAT_7495': 'HABILITADO' };
      const eq3 = { ...emptyEquipamentos(), '797F': 'HABILITADO', '930E': 'HABILITADO', 'MEGA_TANK_785D': 'HABILITADO' };
      write(KEYS.operadores, [
        { id: 'op1', matricula: '100001', nome: 'Carlos Eduardo Silva', cargo: 'OPERADOR EQUIP INSTALACOES II', coordenador: 'TRANSPORTE A-1', gerencia: 'GER OP. MINA EIXO N4', turma: 'A', statusAtividades: 'OPERANDO', observacoes: '', natureza: 'OPERACIONAL', tempoDeCasa: '2020-11-15', dataNascimento: '1985-04-12', genero: 'M', statusMDM: 'Permanent', asoVencimento: '2026-06-01', racVencimento: '2026-08-15', cnhVencimento: '2027-01-10', fotoColaborador: '', fotoCNH: '', equipamentos: eq1, hierarquiaId: 'h3', ativo: true, createdAt: now() },
        { id: 'op2', matricula: '100002', nome: 'Fernanda Lima Costa', cargo: 'OPERADOR EQUIP INSTALACOES I', coordenador: 'TRANSPORTE B-1', gerencia: 'GER OP. MINA EIXO N4', turma: 'B', statusAtividades: 'FÉRIAS', observacoes: 'Férias programadas', natureza: 'OPERACIONAL', tempoDeCasa: '2023-02-01', dataNascimento: '1990-08-22', genero: 'F', statusMDM: 'Permanent', asoVencimento: '2026-04-10', racVencimento: '2026-05-20', cnhVencimento: '2026-12-01', fotoColaborador: '', fotoCNH: '', equipamentos: eq2, hierarquiaId: 'h3', ativo: true, createdAt: now() },
        { id: 'op3', matricula: '100003', nome: 'Roberto Alves Neto', cargo: 'TECNICO MINA E GEOLOGIA II', coordenador: 'CARGA A', gerencia: 'GER OP. MINA EIXO N4', turma: 'A', statusAtividades: 'OPERANDO', observacoes: '', natureza: 'OPERACIONAL', tempoDeCasa: '2017-08-20', dataNascimento: '1980-11-05', genero: 'M', statusMDM: 'Permanent', asoVencimento: '2026-09-30', racVencimento: '2026-11-01', cnhVencimento: '2028-03-15', fotoColaborador: '', fotoCNH: '', equipamentos: eq3, hierarquiaId: 'h2', ativo: true, createdAt: now() },
        { id: 'op4', matricula: '100004', nome: 'Ana Paula Ferreira', cargo: 'TRAINEE OPERACIONAL', coordenador: 'TRANSPORTE C-1', gerencia: 'GER OP. MINA EIXO N4', turma: 'C', statusAtividades: 'ATESTADO', observacoes: 'Atestado 3 dias', natureza: 'OPERACIONAL', tempoDeCasa: '2024-07-10', dataNascimento: '1998-02-14', genero: 'F', statusMDM: 'Trainee Operacional', asoVencimento: '2026-03-15', racVencimento: '2026-03-20', cnhVencimento: '2026-04-01', fotoColaborador: '', fotoCNH: '', equipamentos: emptyEquipamentos(), hierarquiaId: 'h3', ativo: true, createdAt: now() },
        { id: 'op5', matricula: '100005', nome: 'Marcos Vinícius Souza', cargo: 'TECNICO MINA E GEOLOGIA ESPEC', coordenador: 'GER OPERAÇÃO MINA EIXO N4', gerencia: 'GER OP. MINA EIXO N4', turma: 'ADM', statusAtividades: 'OPERANDO', observacoes: '', natureza: 'ADM', tempoDeCasa: '2014-03-05', dataNascimento: '1978-06-30', genero: 'M', statusMDM: 'Permanent', asoVencimento: '2026-10-01', racVencimento: '2027-01-01', cnhVencimento: '2028-06-01', fotoColaborador: '', fotoCNH: '', equipamentos: emptyEquipamentos(), hierarquiaId: 'h1', ativo: true, createdAt: now() },
        { id: 'op6', matricula: '100006', nome: 'Juliana Rodrigues', cargo: 'OPERADOR EQUIP INSTALACOES III', coordenador: 'TRANSPORTE B-2', gerencia: 'GER OP. MINA EIXO N4', turma: 'B', statusAtividades: 'FÉRIAS', observacoes: '', natureza: 'OPERACIONAL', tempoDeCasa: '2022-01-17', dataNascimento: '1992-09-18', genero: 'F', statusMDM: 'Permanent', asoVencimento: '2026-07-10', racVencimento: '2026-08-01', cnhVencimento: '2027-07-10', fotoColaborador: '', fotoCNH: '', equipamentos: { ...emptyEquipamentos(), 'PC_2000': 'HABILITADO' }, hierarquiaId: 'h3', ativo: true, createdAt: now() },
        { id: 'op7', matricula: '100007', nome: 'Wagner Pereira Lima', cargo: 'AUX TEC OPERACAO', coordenador: 'TRANSPORTE C-2', gerencia: 'GER OP. MINA EIXO N4', turma: 'C', statusAtividades: 'TREINAMENTO', observacoes: 'Treinamento 795F', natureza: 'OPERACIONAL', tempoDeCasa: '2025-06-03', dataNascimento: '2001-03-07', genero: 'M', statusMDM: 'Trainee Operacional', asoVencimento: '2026-06-03', racVencimento: '2026-06-03', cnhVencimento: '2027-06-03', fotoColaborador: '', fotoCNH: '', equipamentos: emptyEquipamentos(), hierarquiaId: 'h3', ativo: true, createdAt: now() },
      ]);

      const hoje = new Date();
      const fmt = d => d.toISOString().split('T')[0];
      const add = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
      write(KEYS.ausencias, [
        { id: 'a1', operadorId: 'op2', tipo: 'ferias', dataInicio: fmt(add(hoje, -3)), dataFim: fmt(add(hoje, 12)), observacao: 'Férias programadas', createdAt: now() },
        { id: 'a2', operadorId: 'op4', tipo: 'atestado', dataInicio: fmt(hoje), dataFim: fmt(add(hoje, 2)), observacao: 'Atestado 3 dias', createdAt: now() },
        { id: 'a3', operadorId: 'op7', tipo: 'treinamento', dataInicio: fmt(add(hoje, -1)), dataFim: fmt(add(hoje, 5)), observacao: 'Treinamento 795F', createdAt: now() },
      ]);
    }
  };

  // ── OPERADORES ────────────────────────────────────────
  const Operadores = {
    getAll: () => read(KEYS.operadores),
    getById: (id) => read(KEYS.operadores).find(o => o.id === id) || null,
    getByMatricula: (mat) => read(KEYS.operadores).find(o => o.matricula === mat) || null,
    create: (data) => {
      const all = read(KEYS.operadores);
      const item = { id: genId(), equipamentos: emptyEquipamentos(), situacao: 'ativo', ativo: true, createdAt: now(), ...data };
      all.push(item);
      write(KEYS.operadores, all);
      return item;
    },
    update: (id, data) => {
      const all = read(KEYS.operadores);
      const idx = all.findIndex(o => o.id === id);
      if (idx === -1) return null;
      all[idx] = { ...all[idx], ...data, updatedAt: now() };
      write(KEYS.operadores, all);
      return all[idx];
    },
    delete: (id) => write(KEYS.operadores, read(KEYS.operadores).filter(o => o.id !== id)),
    // Soft-delete: move para "excluído" com motivo
    excluir: (id, motivo) => {
      const all = read(KEYS.operadores);
      const idx = all.findIndex(o => o.id === id);
      if (idx === -1) return;
      all[idx] = { ...all[idx], situacao: 'excluido', ativo: false, motivoExclusao: motivo || '', dataExclusao: now(), updatedAt: now() };
      write(KEYS.operadores, all);
    },
    getAtivos: () => read(KEYS.operadores).filter(o => !o.situacao || o.situacao === 'ativo'),
    getTransferidos: () => read(KEYS.operadores).filter(o => o.situacao === 'transferido'),
    getDesligados: () => read(KEYS.operadores).filter(o => o.situacao === 'desligado'),
    getExcluidos: () => read(KEYS.operadores).filter(o => o.situacao === 'excluido'),
    importBulk: (lista) => {
      const existing = read(KEYS.operadores);
      const novos = [];
      lista.forEach(data => {
        const idx = existing.findIndex(o => o.matricula === data.matricula);
        if (idx === -1) {
          novos.push({ id: genId(), equipamentos: emptyEquipamentos(), ativo: true, createdAt: now(), ...data });
        } else {
          existing[idx] = { ...existing[idx], ...data, updatedAt: now() };
        }
      });
      write(KEYS.operadores, [...existing, ...novos]);
      return novos.length;
    },
  };

  // ── AUSÊNCIAS ─────────────────────────────────────────
  const Ausencias = {
    getAll: () => read(KEYS.ausencias),
    getByOperador: (id) => read(KEYS.ausencias).filter(a => a.operadorId === id),
    getByPeriodo: (ini, fim) => read(KEYS.ausencias).filter(a => a.dataInicio <= fim && a.dataFim >= ini),
    getAtivas: (data) => { const d = data || new Date().toISOString().split('T')[0]; return read(KEYS.ausencias).filter(a => a.dataInicio <= d && a.dataFim >= d); },
    create: (data) => {
      const all = read(KEYS.ausencias);
      const item = { id: genId(), ...data, createdAt: now() };
      all.push(item);
      write(KEYS.ausencias, all);
      return item;
    },
    update: (id, data) => {
      const all = read(KEYS.ausencias);
      const idx = all.findIndex(a => a.id === id);
      if (idx === -1) return null;
      all[idx] = { ...all[idx], ...data, updatedAt: now() };
      write(KEYS.ausencias, all);
      return all[idx];
    },
    delete: (id) => write(KEYS.ausencias, read(KEYS.ausencias).filter(a => a.id !== id)),
    // Move ausência para a lista de excluídas com justificativa
    excluirComJustificativa: (id, justificativa) => {
      const all = read(KEYS.ausencias);
      const idx = all.findIndex(a => a.id === id);
      if (idx === -1) return;
      const ausencia = { ...all[idx], justificativaExclusao: justificativa, dataExclusao: now() };
      // Remove da lista principal
      const nova = all.filter(a => a.id !== id);
      write(KEYS.ausencias, nova);
      // Salva no histórico de excluídas
      const excluidas = read(KEYS.ausencias_excluidas);
      excluidas.push(ausencia);
      write(KEYS.ausencias_excluidas, excluidas);
    },
    getExcluidas: () => read(KEYS.ausencias_excluidas),
  };

  // ── TURNOS ────────────────────────────────────────────
  const Turnos = {
    getAll: () => read(KEYS.turnos),
    getById: (id) => read(KEYS.turnos).find(t => t.id === id) || null,
    create: (data) => { const all = read(KEYS.turnos); const item = { id: genId(), ...data, createdAt: now() }; all.push(item); write(KEYS.turnos, all); return item; },
    update: (id, data) => { const all = read(KEYS.turnos); const i = all.findIndex(t => t.id === id); if (i === -1) return null; all[i] = { ...all[i], ...data }; write(KEYS.turnos, all); return all[i]; },
    delete: (id) => write(KEYS.turnos, read(KEYS.turnos).filter(t => t.id !== id)),
  };

  // ── HIERARQUIAS ───────────────────────────────────────
  const Hierarquias = {
    getAll: () => read(KEYS.hierarquias).sort((a, b) => a.nivel - b.nivel),
    getById: (id) => read(KEYS.hierarquias).find(h => h.id === id) || null,
    create: (data) => { const all = read(KEYS.hierarquias); const item = { id: genId(), ...data, createdAt: now() }; all.push(item); write(KEYS.hierarquias, all); return item; },
    update: (id, data) => { const all = read(KEYS.hierarquias); const i = all.findIndex(h => h.id === id); if (i === -1) return null; all[i] = { ...all[i], ...data }; write(KEYS.hierarquias, all); return all[i]; },
    delete: (id) => write(KEYS.hierarquias, read(KEYS.hierarquias).filter(h => h.id !== id)),
  };

  // ── GERÊNCIAS ─────────────────────────────────────────
  const Gerencias = {
    getAll: () => read(KEYS.gerencias),
    getById: (id) => read(KEYS.gerencias).find(g => g.id === id) || null,
    create: (data) => { const all = read(KEYS.gerencias); const item = { id: genId(), ...data }; all.push(item); write(KEYS.gerencias, all); return item; },
    update: (id, data) => { const all = read(KEYS.gerencias); const i = all.findIndex(g => g.id === id); if (i === -1) return null; all[i] = { ...all[i], ...data }; write(KEYS.gerencias, all); return all[i]; },
    delete: (id) => write(KEYS.gerencias, read(KEYS.gerencias).filter(g => g.id !== id)),
  };

  // ── Helpers de negócio ────────────────────────────────
  const getStatusOperador = (op, data) => {
    const d = data || new Date().toISOString().split('T')[0];

    const m2 = {
      'F\u00c9RIAS': 'ferias', 'ATESTADO': 'atestado', 'PERI\u00d3DICO': 'atestado',
      'PRIMEIRO SOCORROS': 'atestado', 'TREINAMENTO': 'treinamento',
      'AFA >180': 'afastamento', 'AFA <180': 'afastamento',
      'RESTRITO': 'afastamento', 'RESTRITO PARCIAL': 'afastamento',
      'SUSPENSO': 'afastamento', 'NA VALE': 'afastamento',
      'LICEN\u00c7A MATERNIDADE': 'afastamento', 'LICEN\u00c7A PATERNIDADE': 'afastamento',
      'TRANSFERIDO': 'afastamento', 'DESLIGADO': 'afastamento',
      'JUSTIFICADA': 'falta', 'N\u00c3O JUSTIFICADA': 'falta',
      'COMPENSACAO': 'compensacao',
    };

    // statusAtividades tem prioridade (fonte de verdade do usu\u00e1rio)
    if (typeof op === 'object' && op.statusAtividades && op.statusAtividades !== 'OPERANDO') {
      return m2[op.statusAtividades] || 'afastamento';
    }

    // Fallback: aus\u00eancia registrada ativa
    const ausencia = read(KEYS.ausencias).find(a =>
      a.operadorId === (op.id || op) && a.dataInicio <= d && a.dataFim >= d
    );
    if (ausencia) {
      const tl = (ausencia.tipo || '').toLowerCase();
      const tm = {
        ferias: 'ferias', 'f\u00e9rias': 'ferias', atestado: 'atestado',
        falta: 'falta', treinamento: 'treinamento', compensacao: 'compensacao',
        afastamento: 'afastamento', justificada: 'falta',
        'n\u00e3o justificada': 'falta', 'peri\u00f3dico': 'atestado',
        'primeiro socorros': 'atestado',
      };
      return tm[tl] || 'afastamento';
    }

    return 'operando';
  };


  const getDashboardStats = (opsParam) => {
    const hoje = new Date().toISOString().split('T')[0];
    const ops = opsParam || read(KEYS.operadores).filter(o => !o.situacao || o.situacao === 'ativo');

    // Mapa detalhado: conta cada statusAtividades individualmente
    const statusCount = {};
    STATUS_ATIVIDADES.forEach(s => { statusCount[s] = 0; });

    // Agrupamentos genéricos para compatibilidade
    const byStatus = { operando: 0, ferias: 0, atestado: 0, treinamento: 0, afastamento: 0 };

    ops.forEach(op => {
      const st = getStatusOperador(op, hoje);
      // Genérico
      if (st === 'operando') byStatus.operando++;
      else if (st === 'ferias') byStatus.ferias++;
      else if (st === 'atestado') byStatus.atestado++;
      else if (st === 'treinamento') byStatus.treinamento++;
      else byStatus.afastamento++;

      // Detalhado por statusAtividades real do colaborador
      const stAtiv = op.statusAtividades || 'OPERANDO';
      if (statusCount.hasOwnProperty(stAtiv)) {
        statusCount[stAtiv]++;
      } else {
        statusCount['OPERANDO'] = (statusCount['OPERANDO'] || 0) + 1;
      }
    });

    return { total: ops.length, ...byStatus, statusCount };
  };

  const getProximosRetornos = (dias = 7) => {
    const hoje = new Date();
    const limt = new Date(); limt.setDate(hoje.getDate() + dias);
    const hoje2 = hoje.toISOString().split('T')[0];
    const limt2 = limt.toISOString().split('T')[0];
    const aus = read(KEYS.ausencias).filter(a => a.dataFim >= hoje2 && a.dataFim <= limt2);
    const ops = read(KEYS.operadores);
    return aus.map(a => ({ ...a, operador: ops.find(o => o.id === a.operadorId) })).sort((a, b) => a.dataFim.localeCompare(b.dataFim));
  };

  // ── FERRAMENTAS PROATIVAS ─────────────────────────────────────
  const FerramntasProativas = {
    getAll: () => read(KEYS.ferramentas_proativas),
    create: (data) => {
      const all = read(KEYS.ferramentas_proativas);
      const item = { id: genId(), ...data, createdAt: now() };
      all.push(item);
      write(KEYS.ferramentas_proativas, all);
      return item;
    },
    delete: (id) => write(KEYS.ferramentas_proativas, read(KEYS.ferramentas_proativas).filter(r => r.id !== id)),
  };

  return { seed, Operadores, Ausencias, FerramntasProativas, Turnos, Hierarquias, Gerencias, getStatusOperador, getDashboardStats, getProximosRetornos, emptyEquipamentos };
})();
