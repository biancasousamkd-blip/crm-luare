/* Luare Financeiro — camada de acesso ao banco (RPC no Supabase) */
const SUPABASE_URL = 'https://cpvqnvonltcuzsnoigci.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNwdnFudm9ubHRjdXpzbm9pZ2NpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM0Mjg2NDIsImV4cCI6MjEwOTAwNDY0Mn0.cO7VJhpDEIw9kHwAnZfFFi0jreoA7BHp5fnxNyTAJzs';

const FIN = {
  token: null,
  nome: null,
  papel: null,
  apoio: null,

  async rpc(fn, args) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': 'Bearer ' + SUPABASE_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(args || {})
    });
    const txt = await r.text();
    let j = null;
    try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = txt; }
    if (!r.ok) {
      const msg = (j && (j.message || j.error || j.hint)) || ('erro ' + r.status);
      throw new Error(msg);
    }
    return j;
  },

  salvarSessao(d) {
    this.token = d.token; this.nome = d.nome; this.papel = d.papel;
    localStorage.setItem('fin_sessao', JSON.stringify({
      token: d.token, nome: d.nome, papel: d.papel, quando: Date.now()
    }));
  },

  carregarSessao() {
    try {
      const s = JSON.parse(localStorage.getItem('fin_sessao') || 'null');
      if (!s || !s.token) return false;
      if (Date.now() - s.quando > 11 * 3600 * 1000) { this.sair(); return false; }
      this.token = s.token; this.nome = s.nome; this.papel = s.papel;
      return true;
    } catch (e) { return false; }
  },

  sair() {
    this.token = null; this.nome = null; this.papel = null;
    localStorage.removeItem('fin_sessao');
  },

  admin() { return this.papel === 'admin'; },

  login(usuario, senha) { return this.rpc('fin_login', { p_usuario: usuario, p_senha: senha }); },
  painel(mes) { return this.rpc('fin_painel', { p_token: this.token, p_mes: mes }); },
  listar(status, mes) { return this.rpc('fin_listar', { p_token: this.token, p_status: status, p_mes: mes }); },
  apoio() { return this.rpc('fin_apoio', { p_token: this.token }); },
  criar(d) {
    return this.rpc('fin_criar', {
      p_token: this.token, p_data: d.data, p_tipo: d.tipo, p_descricao: d.descricao,
      p_valor: d.valor, p_categoria: d.categoria || null, p_conta: d.conta || null,
      p_forma: d.forma || null, p_status: d.status || 'pago',
      p_vencimento: d.vencimento || null, p_evento_id: d.evento_id || null,
      p_cliente_id: d.cliente_id || null, p_fornecedor: d.fornecedor || null
    });
  },
  pagar(id, dataPag) { return this.rpc('fin_pagar', { p_token: this.token, p_id: id, p_data_pagamento: dataPag || null }); },
  editar(id, campos) { return this.rpc('fin_editar', { p_token: this.token, p_id: id, p_campos: campos }); },
  apagar(id) { return this.rpc('fin_apagar', { p_token: this.token, p_id: id }); }
};
