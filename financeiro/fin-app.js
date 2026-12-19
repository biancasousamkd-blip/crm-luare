/* Luare Financeiro — interface */
const MESES = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
let mesRef = new Date().toISOString().slice(0, 7);
let filtroStatus = 'todas';

const brl = v => (v === null || v === undefined)
  ? '—'
  : 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const brl0 = v => (v === null || v === undefined) ? '—'
  : 'R$ ' + Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
const dt = s => {
  if (!s) return '—';
  const [a, m, d] = String(s).slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
};
const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const hoje = () => new Date().toISOString().slice(0, 10);

function avisar(txt, tipo) {
  const el = document.getElementById('aviso');
  el.textContent = txt;
  el.className = 'aviso' + (tipo ? ' ' + tipo : '');
  clearTimeout(window._avT);
  window._avT = setTimeout(() => el.classList.add('oculto'), 2800);
}

function abrirModal(html) {
  document.getElementById('modalCaixa').innerHTML = html;
  document.getElementById('modal').classList.remove('oculto');
}
function fecharModal() { document.getElementById('modal').classList.add('oculto'); }

/* ---------------- login ---------------- */
async function entrar() {
  const u = document.getElementById('inUsuario').value.trim();
  const s = document.getElementById('inSenha').value;
  const erro = document.getElementById('loginErro');
  erro.textContent = '';
  if (!u || !s) { erro.textContent = 'Preencha usuário e senha.'; return; }

  document.getElementById('btEntrar').disabled = true;
  document.getElementById('btEntrar').textContent = 'Entrando...';
  try {
    const d = await FIN.login(u, s);
    if (!d || !d.ok) {
      erro.textContent = (d && d.erro) || 'Usuário ou senha inválidos.';
      return;
    }
    FIN.salvarSessao(d);
    await iniciar();
  } catch (e) {
    erro.textContent = 'Não consegui entrar. ' + e.message;
  } finally {
    document.getElementById('btEntrar').disabled = false;
    document.getElementById('btEntrar').textContent = 'Entrar';
  }
}

function sair() {
  FIN.sair();
  document.getElementById('app').classList.add('oculto');
  document.getElementById('tela-login').classList.remove('oculto');
  document.getElementById('inSenha').value = '';
}

/* ---------------- navegação ---------------- */
function menuDoPapel() {
  if (FIN.admin()) {
    return [
      ['resumo', 'Resumo'],
      ['eventos', 'Custo por evento'],
      ['despesas', 'Despesas por mês'],
      ['apagar', 'Contas a pagar'],
      ['relatorio', 'Relatório do mês'],
      ['visao', 'Visão do Roan'],
      ['conta', 'Conta'],
      ['acessos', 'Acessos']
    ];
  }
  return [
    ['apagar', 'Contas a pagar'],
    ['conta', 'Conta']
  ];
}

function montarMenu() {
  const menu = document.getElementById('menu');
  menu.innerHTML = menuDoPapel()
    .map(([k, t]) => `<button data-pg="${k}">${t}</button>`).join('');
  menu.querySelectorAll('button').forEach(b =>
    b.onclick = () => ir(b.dataset.pg));
}

function ir(pg) {
  document.querySelectorAll('.pagina').forEach(p => p.classList.add('oculto'));
  document.querySelectorAll('#menu button').forEach(b =>
    b.classList.toggle('ativo', b.dataset.pg === pg));
  const el = document.getElementById('pg-' + pg);
  if (el) el.classList.remove('oculto');
  if (pg === 'resumo') desenharResumo();
  if (pg === 'eventos') desenharEventos();
  if (pg === 'despesas') desenharDespesas();
  if (pg === 'apagar') desenharAPagar();
  if (pg === 'relatorio') desenharRelatorio();
  if (pg === 'conta') desenharConta();
  if (pg === 'visao') desenharVisaoRoan();
  if (pg === 'acessos') desenharAcessos();
}

async function iniciar() {
  document.getElementById('tela-login').classList.add('oculto');
  document.getElementById('app').classList.remove('oculto');
  document.getElementById('quemSou').textContent = FIN.nome || '';
  document.getElementById('meuPapel').textContent = FIN.admin() ? 'Administração' : 'Contas a pagar';
  montarMenu();
  try { FIN.apoio = await FIN.apoio(); } catch (e) { console.warn(e); }
  ir(FIN.admin() ? 'resumo' : 'apagar');
}

/* ---------------- resumo (admin) ---------------- */
async function desenharResumo() {
  const el = document.getElementById('pg-resumo');
  el.innerHTML = '<div class="cartao"><span class="sub">Carregando…</span></div>';
  try {
    const p = await FIN.painel(mesRef);
    const [a, m] = mesRef.split('-');
    const nomeMes = MESES[Number(m) - 1] + '/' + a;

    el.innerHTML = `
      <div class="cartao-topo">
        <div>
          <h2>Resumo de ${nomeMes}</h2>
          <span class="sub">Entradas e saídas efetivamente pagas</span>
        </div>
        <div class="filtros" style="margin:0">
          <input type="month" id="mesSel" value="${mesRef}">
          <button class="btn primario" onclick="novoLancamento()">＋ Lançamento</button>
        </div>
      </div>

      <div class="kpis">
        <div class="kpi ok"><div class="rot">Entradas</div>
          <div class="val">${brl0(p.entradas)}</div><div class="pe">recebido no mês</div></div>
        <div class="kpi bad"><div class="rot">Saídas</div>
          <div class="val">${brl0(p.saidas)}</div><div class="pe">pago no mês</div></div>
        <div class="kpi ${p.resultado >= 0 ? 'ok' : 'bad'}"><div class="rot">Resultado</div>
          <div class="val">${brl0(p.resultado)}</div><div class="pe">entradas − saídas</div></div>
        <div class="kpi warn"><div class="rot">A pagar</div>
          <div class="val">${brl0(p.a_pagar)}</div><div class="pe">em aberto</div></div>
        <div class="kpi ouro"><div class="rot">Saldo em contas</div>
          <div class="val">${brl0(p.saldo)}</div><div class="pe">tudo que já passou</div></div>
      </div>

      <div class="cartao">
        <h3>Saldo por conta</h3>
        ${(p.por_conta || []).map(c => `
          <div style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid #f0f3f7">
            <span>${esc(c.nome)}</span>
            <strong style="font-variant-numeric:tabular-nums">${brl(c.saldo)}</strong>
          </div>`).join('') || '<div class="vazio">Sem contas cadastradas.</div>'}
      </div>

      <div class="cartao">
        <h3>Saídas por categoria — ${nomeMes}</h3>
        ${(p.por_categoria || []).length ? `
          <table class="tab"><thead><tr>
            <th>Categoria</th><th class="num">Lançamentos</th>
            <th class="num">Total</th><th class="num">%</th>
          </tr></thead><tbody>
          ${p.por_categoria.map(c => {
            const tot = Number(p.saidas) || 1;
            const pct = Math.round(Number(c.total) / tot * 100);
            return `<tr>
              <td>${esc(c.categoria)}</td>
              <td class="num">${c.qtd}</td>
              <td class="num forte">${brl(c.total)}</td>
              <td class="num">${pct}%
                <div class="barra"><span style="width:${Math.min(pct, 100)}%"></span></div>
              </td></tr>`;
          }).join('')}
          </tbody></table>` : '<div class="vazio"><span class="grande">—</span>Nenhuma saída paga neste mês.</div>'}
      </div>`;

    document.getElementById('mesSel').onchange = e => { mesRef = e.target.value; desenharResumo(); };
  } catch (e) {
    el.innerHTML = `<div class="cartao"><div class="erro">${esc(e.message)}</div></div>`;
  }
}

/* ---------------- contas a pagar ---------------- */
async function desenharAPagar() {
  const el = document.getElementById('pg-apagar');
  el.innerHTML = '<div class="cartao"><span class="sub">Carregando…</span></div>';
  try {
    const lista = await FIN.listar('a_pagar', null);
    const total = lista.reduce((s, l) => s + Number(l.valor), 0);
    const hojeS = hoje();
    const atrasadas = lista.filter(l => l.vencimento && l.vencimento < hojeS);

    el.innerHTML = `
      <div class="cartao-topo">
        <div>
          <h2>Contas a pagar</h2>
          <span class="sub">${lista.length} em aberto · ${atrasadas.length} vencida(s)</span>
        </div>
        <button class="btn primario" onclick="novoLancamento()">＋ Nova conta</button>
      </div>

      <div class="kpis">
        <div class="kpi warn"><div class="rot">Total a pagar</div>
          <div class="val">${brl0(total)}</div><div class="pe">${lista.length} conta(s)</div></div>
        <div class="kpi ${atrasadas.length ? 'bad' : 'ok'}"><div class="rot">Vencidas</div>
          <div class="val">${brl0(atrasadas.reduce((s, l) => s + Number(l.valor), 0))}</div>
          <div class="pe">${atrasadas.length} conta(s)</div></div>
      </div>

      <div class="cartao">
        ${lista.length ? `
        <table class="tab"><thead><tr>
          <th>Vencimento</th><th>Descrição</th><th>Fornecedor</th>
          <th class="num">Valor</th>${FIN.admin() ? '<th></th>' : ''}
        </tr></thead><tbody>
        ${lista.map(l => {
          const atras = l.vencimento && l.vencimento < hojeS;
          return `<tr>
            <td style="white-space:nowrap">${dt(l.vencimento || l.data)}
              ${atras ? '<span class="etiqueta bad" style="margin-left:6px">vencida</span>' : ''}</td>
            <td>${esc(l.descricao)}
              ${l.cliente ? `<span class="sub" style="display:block">${esc(l.cliente)}</span>` : ''}</td>
            <td>${esc(l.fornecedor || '—')}</td>
            <td class="num forte">${brl(l.valor)}</td>
            ${FIN.admin() ? `<td style="white-space:nowrap;text-align:right">
              <button class="btn mini primario" onclick="darBaixa('${l.id}', ${l.valor})">Pago</button>
              <button class="btn mini" onclick="editarLancamento('${l.id}')">Editar</button>
              <button class="btn mini perigo" onclick="apagarLancamento('${l.id}')">✕</button>
            </td>` : ''}
          </tr>`;
        }).join('')}
        </tbody></table>` :
        '<div class="vazio"><span class="grande">✓</span>Nenhuma conta em aberto.</div>'}
      </div>`;
  } catch (e) {
    el.innerHTML = `<div class="cartao"><div class="erro">${esc(e.message)}</div></div>`;
  }
}

/* ---------------- custo por evento ---------------- */
async function desenharEventos() {
  const el = document.getElementById('pg-eventos');
  el.innerHTML = '<div class="cartao"><span class="sub">Carregando…</span></div>';
  try {
    const lista = await FIN.rpc('fin_eventos', { p_token: FIN.token });
    const comCusto = lista.filter(e => Number(e.custo_total) > 0);
    const lucro = comCusto.filter(e => Number(e.resultado) > 0);
    const prejuizo = comCusto.filter(e => Number(e.resultado) < 0);

    el.innerHTML = `
      <div class="cartao-topo">
        <div>
          <h2>Custo por evento</h2>
          <span class="sub">Quanto entrou, quanto foi gasto com pessoal e material, e o resultado de cada evento</span>
        </div>
        <button class="btn primario" onclick="novoLancamento()">＋ Custo de evento</button>
      </div>

      <div class="kpis">
        <div class="kpi ok"><div class="rot">Eventos com lucro</div>
          <div class="val">${lucro.length}</div>
          <div class="pe">${brl0(lucro.reduce((s, e) => s + Number(e.resultado), 0))} de resultado</div></div>
        <div class="kpi"><div class="rot">Com custo lançado</div>
          <div class="val">${comCusto.length}</div>
          <div class="pe">de ${lista.length} eventos</div></div>
        <div class="kpi ${prejuizo.length ? 'bad' : 'ok'}"><div class="rot">Com prejuízo</div>
          <div class="val">${prejuizo.length}</div>
          <div class="pe">${brl0(prejuizo.reduce((s, e) => s + Number(e.resultado), 0))}</div></div>
        <div class="kpi warn"><div class="rot">Sem custo lançado</div>
          <div class="val">${lista.length - comCusto.length}</div>
          <div class="pe">de ${lista.length} eventos</div></div>
      </div>

      <div class="cartao">
        <h3>Eventos</h3>
        <span class="sub">Clique em um evento para lançar custo e ver o relatório dele</span>
        <table class="tab" style="margin-top:12px"><thead><tr>
          <th>Data</th><th>Cliente</th><th class="num">Recebido</th>
          <th class="num">Pessoal</th><th class="num">Material</th>
          <th class="num">Custo</th><th class="num">Resultado</th><th></th>
        </tr></thead><tbody>
        ${lista.map(e => {
          const r = Number(e.resultado);
          const semCusto = Number(e.custo_total) === 0;
          return `<tr>
            <td style="white-space:nowrap">${dt(e.data)}</td>
            <td class="forte">${esc(e.cliente || '—')}
              <span class="sub" style="display:block">${esc(e.status)} · ${e.convidados || 0} conv.</span></td>
            <td class="num">${brl(e.recebido)}</td>
            <td class="num">${semCusto ? '—' : brl(e.custo_pessoal)}</td>
            <td class="num">${semCusto ? '—' : brl(e.custo_material)}</td>
            <td class="num forte">${brl(e.custo_total)}</td>
            <td class="num forte" style="color:${semCusto ? 'var(--mut)' : (r >= 0 ? 'var(--ok)' : 'var(--bad)')}">
              ${semCusto ? '—' : brl(r)}</td>
            <td style="text-align:right">
              <button class="btn mini primario" onclick="abrirEvento('${e.id}')">Abrir</button>
            </td></tr>`;
        }).join('')}
        </tbody></table>
      </div>`;
  } catch (e) {
    el.innerHTML = `<div class="cartao"><div class="erro">${esc(e.message)}</div></div>`;
  }
}

let _eventoAberto = null;

async function abrirEvento(id) {
  _eventoAberto = id;
  try {
    const d = await FIN.rpc('fin_evento_detalhe', { p_token: FIN.token, p_evento_id: id });
    const ev = d.evento || {};
    const lcs = d.lancamentos || [];

    const entradas = lcs.filter(l => l.tipo === 'entrada');
    const saidas = lcs.filter(l => l.tipo === 'saida');
    const recebido = entradas.filter(l => l.status === 'pago')
      .reduce((s, l) => s + Number(l.valor), 0);
    const pessoal = saidas.filter(l => l.grupo === 'pessoal')
      .reduce((s, l) => s + Number(l.valor), 0);
    const material = saidas.filter(l => l.grupo === 'material')
      .reduce((s, l) => s + Number(l.valor), 0);
    const outros = saidas.filter(l => !['pessoal', 'material'].includes(l.grupo))
      .reduce((s, l) => s + Number(l.valor), 0);
    const custo = pessoal + material + outros;
    const resultado = recebido - custo;
    const contratado = Number(ev.contratado) || 0;
    const margem = contratado ? Math.round(resultado / contratado * 100) : 0;

    abrirModal(`
      <h3>${esc(ev.cliente || 'Evento')}</h3>
      <span class="sub">${dt(ev.data)} · ${ev.convidados || 0} convidados · contrato ${brl(contratado)}</span>

      <div class="kpis" style="margin:16px 0">
        <div class="kpi ok"><div class="rot">Recebido</div><div class="val">${brl0(recebido)}</div></div>
        <div class="kpi bad"><div class="rot">Gasto</div><div class="val">${brl0(custo)}</div></div>
        <div class="kpi ${resultado >= 0 ? 'ok' : 'bad'}"><div class="rot">Resultado</div>
          <div class="val">${brl0(resultado)}</div>
          <div class="pe">${custo ? (resultado >= 0 ? 'lucro' : 'prejuízo') + ' de ' + Math.abs(margem) + '%' : 'sem custo lançado'}</div></div>
      </div>

      <table class="tab"><tbody>
        <tr><td>Pessoal (equipe, freelancer, diárias)</td>
          <td class="num forte">${brl(pessoal)}</td></tr>
        <tr><td>Material (buffet, decoração, mobiliário, insumos)</td>
          <td class="num forte">${brl(material)}</td></tr>
        <tr><td>Outros custos do evento</td><td class="num forte">${brl(outros)}</td></tr>
        <tr><td class="forte">Total gasto</td><td class="num forte">${brl(custo)}</td></tr>
      </tbody></table>

      <h3 style="margin-top:20px">Lançamentos do evento</h3>
      ${lcs.length ? `<table class="tab"><thead><tr>
        <th>Data</th><th>Descrição</th><th>Categoria</th><th class="num">Valor</th><th></th>
      </tr></thead><tbody>
      ${lcs.map(l => `<tr>
        <td style="white-space:nowrap">${dt(l.data)}</td>
        <td>${esc(l.descricao)}</td>
        <td><span class="etiqueta ${l.tipo === 'entrada' ? 'ok' : 'neutra'}">
          ${esc(l.categoria || (l.tipo === 'entrada' ? 'recebimento' : 'sem categoria'))}</span></td>
        <td class="num forte" style="color:${l.tipo === 'entrada' ? 'var(--ok)' : 'var(--txt)'}">
          ${l.tipo === 'entrada' ? '+' : '−'}${brl(l.valor)}</td>
        <td style="text-align:right">
          <button class="btn mini perigo" onclick="apagarLancamento('${l.id}', 'evento')">✕</button>
        </td></tr>`).join('')}
      </tbody></table>` : '<div class="vazio">Nenhum lançamento ainda.</div>'}

      <div class="acoes-modal">
        <button class="btn" onclick="fecharModal()">Fechar</button>
        <button class="btn primario" onclick="custoDoEvento('${ev.id}', '${esc(ev.cliente || '')}')">
          ＋ Lançar custo deste evento</button>
      </div>`);
  } catch (e) { avisar('Não deu: ' + e.message, 'bad'); }
}

function custoDoEvento(eventoId, cliente) {
  const grupos = [
    ['pessoal', 'Pessoal — equipe, freelancer, diária'],
    ['material', 'Material — buffet, decoração, insumos'],
    ['estrutura', 'Estrutura / outros']
  ];
  const cats = (FIN.apoio && FIN.apoio.categorias) || [];
  const optCats = g => cats.filter(c => c.tipo === 'saida' && (g === 'estrutura'
      ? ['estrutura', 'outros'].includes(c.grupo) : c.grupo === g))
    .map(c => `<option>${esc(c.nome)}</option>`).join('');

  abrirModal(`
    <h3>Custo do evento</h3>
    <span class="sub">${esc(cliente)}</span>

    <label>Grupo do custo</label>
    <select id="ceGrupo" onchange="mudaGrupoCusto()">
      ${grupos.map(([k, t], i) => `<option value="${k}" ${i === 0 ? 'selected' : ''}>${t}</option>`).join('')}
    </select>

    <label>Categoria</label>
    <select id="ceCat">${optCats('pessoal')}</select>

    <label>Descrição</label>
    <input id="ceDesc" placeholder="Ex.: 3 diaristas, buffet, decoração, bolo">

    <div class="linha2">
      <div><label>Valor (R$)</label>
        <input id="ceValor" type="number" step="0.01" inputmode="decimal"></div>
      <div><label>Data</label>
        <input type="date" id="ceData" value="${hoje()}"></div>
    </div>

    <div class="linha2">
      <div><label>Forma de pagamento</label>
        <select id="ceForma">
          <option value="">—</option>
          <option>PIX</option><option>Dinheiro</option><option>Cartão de crédito</option>
          <option>Cartão de débito</option><option>Boleto</option><option>Transferência</option>
        </select></div>
      <div><label>Situação</label>
        <select id="ceStatus">
          <option value="pago">Já pago</option>
          <option value="a_pagar">A pagar</option>
        </select></div>
    </div>

    <label>Fornecedor / pessoa</label>
    <input id="ceForn" placeholder="opcional">

    <div class="acoes-modal">
      <button class="btn" onclick="fecharModal()">Cancelar</button>
      <button class="btn primario" onclick="salvarCustoEvento('${eventoId}')">Lançar</button>
    </div>`);
}

function mudaGrupoCusto() {
  const g = document.getElementById('ceGrupo').value;
  const cats = (FIN.apoio && FIN.apoio.categorias) || [];
  const lista = cats.filter(c => c.tipo === 'saida' && (g === 'estrutura'
    ? ['estrutura', 'outros'].includes(c.grupo) : c.grupo === g));
  document.getElementById('ceCat').innerHTML =
    lista.map(c => `<option>${esc(c.nome)}</option>`).join('');
}

async function salvarCustoEvento(eventoId) {
  const descricao = document.getElementById('ceDesc').value.trim();
  const valor = parseFloat(document.getElementById('ceValor').value);
  const data = document.getElementById('ceData').value;
  if (!descricao) return avisar('Falta a descrição.', 'bad');
  if (!valor || valor <= 0) return avisar('Falta o valor.', 'bad');

  try {
    await FIN.criar({
      data, tipo: 'saida', descricao, valor,
      categoria: document.getElementById('ceCat').value,
      forma: document.getElementById('ceForma').value || null,
      status: document.getElementById('ceStatus').value,
      fornecedor: document.getElementById('ceForn').value.trim() || null,
      evento_id: eventoId
    });
    fecharModal(); avisar('Custo lançado no evento.', 'ok');
    desenharEventos();
  } catch (e) { avisar('Não deu: ' + e.message, 'bad'); }
}

/* ---------------- despesas por mês ---------------- */
let mesDesp = null;

async function desenharDespesas() {
  const el = document.getElementById('pg-despesas');
  el.innerHTML = '<div class="cartao"><span class="sub">Carregando…</span></div>';
  try {
    const d = await FIN.rpc('fin_despesas_mes',
      { p_token: FIN.token, p_mes: mesDesp || null });

    const meses = d.meses || [];
    if (!mesDesp) mesDesp = d.mes;
    const itens = d.do_mes || [];

    const mesSel = meses.find(m => m.mes === mesDesp) || {};
    const pago = itens.filter(l => l.status === 'pago')
      .reduce((s, l) => s + Number(l.valor), 0);
    const aberto = itens.filter(l => l.status === 'a_pagar')
      .reduce((s, l) => s + Number(l.valor), 0);

    const nomeMes = m => {
      const [a, mm] = m.split('-');
      return MESES[Number(mm) - 1] + '/' + a;
    };

    el.innerHTML = `
      <div class="cartao-topo">
        <div>
          <h2>Despesas por mês</h2>
          <span class="sub">Todos os meses, com o que já foi pago e o que está em aberto</span>
        </div>
        <button class="btn primario" onclick="novoLancamento()">＋ Despesa</button>
      </div>

      <div class="cartao">
        <h3>Meses</h3>
        <table class="tab" style="margin-top:10px"><thead><tr>
          <th>Mês</th><th class="num">Lançamentos</th>
          <th class="num">Pago</th><th class="num">Em aberto</th><th></th>
        </tr></thead><tbody>
        ${meses.map(m => `<tr style="${m.mes === mesDesp ? 'background:#f4f7fb' : ''}">
          <td class="forte">${nomeMes(m.mes)}</td>
          <td class="num">${m.qtd}</td>
          <td class="num" style="color:var(--ok)">${brl(m.pago || 0)}</td>
          <td class="num" style="color:${Number(m.aberto) > 0 ? 'var(--warn)' : 'var(--mut)'}">
            ${brl(m.aberto || 0)}</td>
          <td style="text-align:right">
            <button class="btn mini ${m.mes === mesDesp ? 'primario' : ''}"
              onclick="mesDesp='${m.mes}';desenharDespesas()">Ver</button></td>
        </tr>`).join('') || '<tr><td colspan="5"><div class="vazio">Nenhuma despesa lançada.</div></td></tr>'}
        </tbody></table>
      </div>

      <div class="cartao">
        <div class="cartao-topo">
          <div><h3>${mesDesp ? nomeMes(mesDesp) : 'Mês'}</h3>
            <span class="sub">${itens.length} lançamento(s)</span></div>
          <div class="filtros" style="margin:0">
            <select id="filtroSit" onchange="filtrarDesp()">
              <option value="todas">Tudo</option>
              <option value="pago">Só quitado</option>
              <option value="a_pagar">Só em aberto</option>
            </select>
          </div>
        </div>

        <div class="kpis">
          <div class="kpi ok"><div class="rot">Quitado</div><div class="val">${brl0(pago)}</div></div>
          <div class="kpi warn"><div class="rot">Em aberto</div><div class="val">${brl0(aberto)}</div></div>
          <div class="kpi"><div class="rot">Total do mês</div><div class="val">${brl0(pago + aberto)}</div></div>
        </div>

        <div id="listaDesp">
        ${itens.length ? `<table class="tab"><thead><tr>
          <th>Data</th><th>Descrição</th><th>Categoria</th>
          <th class="num">Valor</th><th>Situação</th><th></th>
        </tr></thead><tbody>
        ${itens.map(l => `<tr data-sit="${l.status}">
          <td style="white-space:nowrap">${dt(l.pago_em || l.data)}</td>
          <td>${esc(l.descricao)}
            ${l.cliente ? `<span class="sub" style="display:block">${esc(l.cliente)}</span>` : ''}</td>
          <td><span class="etiqueta neutra">${esc(l.categoria || 'sem categoria')}</span></td>
          <td class="num forte">${brl(l.valor)}</td>
          <td><span class="etiqueta ${l.status === 'pago' ? 'ok' : 'aberta'}">
            ${l.status === 'pago' ? 'quitado' : 'em aberto'}</span></td>
          <td style="text-align:right;white-space:nowrap">
            ${l.status === 'a_pagar'
              ? `<button class="btn mini primario" onclick="darBaixa('${l.id}', ${l.valor})">Pago</button>`
              : ''}
            <button class="btn mini" onclick="editarLancamento('${l.id}')">Editar</button>
            <button class="btn mini perigo" onclick="apagarLancamento('${l.id}')">✕</button>
          </td></tr>`).join('')}
        </tbody></table>` : '<div class="vazio">Nada neste mês.</div>'}
        </div>
      </div>`;
  } catch (e) {
    el.innerHTML = `<div class="cartao"><div class="erro">${esc(e.message)}</div></div>`;
  }
}

function filtrarDesp() {
  const f = document.getElementById('filtroSit').value;
  document.querySelectorAll('#listaDesp tbody tr').forEach(tr => {
    tr.style.display = (f === 'todas' || tr.dataset.sit === f) ? '' : 'none';
  });
}

/* ---------------- relatório do mês ---------------- */
async function desenharRelatorio() {
  const el = document.getElementById('pg-relatorio');
  el.innerHTML = '<div class="cartao"><span class="sub">Carregando…</span></div>';
  try {
    const p = await FIN.painel(mesRef);
    const lista = await FIN.listar('pago', mesRef);
    const [a, m] = mesRef.split('-');

    const saídas = lista.filter(l => l.tipo === 'saida');
    const entradas = lista.filter(l => l.tipo === 'entrada');

    el.innerHTML = `
      <div class="cartao-topo">
        <div><h2>Relatório — ${MESES[Number(m) - 1]}/${a}</h2>
          <span class="sub">Tudo que entrou e saiu, por categoria e forma de pagamento</span></div>
        <input type="month" id="mesSelR" value="${mesRef}" style="width:auto">
      </div>

      <div class="kpis">
        <div class="kpi ok"><div class="rot">Entrou</div><div class="val">${brl0(p.entradas)}</div></div>
        <div class="kpi bad"><div class="rot">Saiu</div><div class="val">${brl0(p.saidas)}</div></div>
        <div class="kpi ${p.resultado >= 0 ? 'ok' : 'bad'}"><div class="rot">Sobrou</div>
          <div class="val">${brl0(p.resultado)}</div></div>
      </div>

      <div class="cartao">
        <h3>Entradas (${entradas.length})</h3>
        ${entradas.length ? `<table class="tab"><thead><tr>
          <th>Data</th><th>Descrição</th><th>Cliente</th><th class="num">Valor</th>
        </tr></thead><tbody>
        ${entradas.map(l => `<tr>
          <td>${dt(l.pago_em || l.data)}</td><td>${esc(l.descricao)}</td>
          <td>${esc(l.cliente || '—')}</td>
          <td class="num forte" style="color:var(--ok)">+${brl(l.valor)}</td></tr>`).join('')}
        </tbody></table>` : '<div class="vazio">Nenhuma entrada.</div>'}
      </div>

      <div class="cartao">
        <h3>Saídas por categoria</h3>
        ${(p.por_categoria || []).length ? `<table class="tab"><thead><tr>
          <th>Categoria</th><th class="num">Qtd</th><th class="num">Total</th></tr></thead><tbody>
        ${p.por_categoria.map(c => `<tr>
          <td>${esc(c.categoria)}</td><td class="num">${c.qtd}</td>
          <td class="num forte">${brl(c.total)}</td></tr>`).join('')}
        </tbody></table>` : '<div class="vazio">Nenhuma saída.</div>'}
      </div>

      <div class="cartao">
        <h3>Saídas por conta e forma de pagamento</h3>
        ${(() => {
          const mapa = {};
          saídas.forEach(l => {
            const k = (l.conta || 'sem conta') + ' · ' + (l.forma_pagamento || 'sem forma');
            mapa[k] = (mapa[k] || 0) + Number(l.valor);
          });
          const linhas = Object.entries(mapa).sort((x, y) => y[1] - x[1]);
          return linhas.length ? `<table class="tab"><thead><tr>
            <th>Conta · forma</th><th class="num">Total</th></tr></thead><tbody>
          ${linhas.map(([k, v]) => `<tr><td>${esc(k)}</td>
            <td class="num forte">${brl(v)}</td></tr>`).join('')}
          </tbody></table>` : '<div class="vazio">Nenhuma saída.</div>';
        })()}
      </div>`;

    document.getElementById('mesSelR').onchange = e => { mesRef = e.target.value; desenharRelatorio(); };
  } catch (e) {
    el.innerHTML = `<div class="cartao"><div class="erro">${esc(e.message)}</div></div>`;
  }
}

/* ---------------- conta (senha) ---------------- */
function desenharConta() {
  const el = document.getElementById('pg-conta');
  el.innerHTML = `
    <div class="cartao">
      <h2>Minha conta</h2>
      <span class="sub">${esc(FIN.nome)} · ${FIN.admin() ? 'Administração' : 'Contas a pagar'}</span>
      <div style="max-width:340px;margin-top:18px">
        <label>Nova senha</label>
        <input type="password" id="novaSenha">
        <label>Repetir a nova senha</label>
        <input type="password" id="novaSenha2">
        <button class="btn primario largo" onclick="trocarSenha()">Salvar nova senha</button>
      </div>
    </div>`;
}

async function trocarSenha() {
  const s1 = document.getElementById('novaSenha').value;
  const s2 = document.getElementById('novaSenha2').value;
  if (s1.length < 6) return avisar('A senha precisa ter ao menos 6 caracteres.', 'bad');
  if (s1 !== s2) return avisar('As duas senhas não são iguais.', 'bad');
  try {
    await FIN.rpc('fin_trocar_senha', { p_token: FIN.token, p_senha: s1 });
    avisar('Senha alterada.', 'ok');
    document.getElementById('novaSenha').value = '';
    document.getElementById('novaSenha2').value = '';
  } catch (e) { avisar('Não deu: ' + e.message, 'bad'); }
}

/* ---------------- o que o Roan enxerga ---------------- */
async function desenharVisaoRoan() {
  const el = document.getElementById('pg-visao');
  el.innerHTML = '<div class="cartao"><span class="sub">Carregando…</span></div>';
  try {
    const p = await FIN.painel(mesRef);
    el.innerHTML = `
      <div class="cartao">
        <h2>O que o Roan vê</h2>
        <span class="sub">Simulação com o seu próprio acesso, mostrando só os campos que chegam ao papel de operador</span>
      </div>
      <div class="kpis">
        <div class="kpi warn"><div class="rot">Contas a pagar</div><div class="val">${brl0(p.a_pagar)}</div>
          <div class="pe">ele vê e alimenta</div></div>
        <div class="kpi"><div class="rot">Entradas</div><div class="val">oculto</div>
          <div class="pe">não chega ao aparelho dele</div></div>
        <div class="kpi"><div class="rot">Saldo</div><div class="val">oculto</div>
          <div class="pe">não chega ao aparelho dele</div></div>
        <div class="kpi"><div class="rot">Categorias</div><div class="val">oculto</div>
          <div class="pe">não chega ao aparelho dele</div></div>
      </div>
      <div class="cartao">
        <h3>O que fica bloqueado no servidor</h3>
        <table class="tab"><tbody>
          <tr><td>Lançar entrada / recebimento</td><td><span class="etiqueta bad">recusado</span></td></tr>
          <tr><td>Dar baixa como pago</td><td><span class="etiqueta bad">recusado</span></td></tr>
          <tr><td>Apagar lançamento</td><td><span class="etiqueta bad">recusado</span></td></tr>
          <tr><td>Editar lançamento já pago</td><td><span class="etiqueta bad">recusado</span></td></tr>
          <tr><td>Ver despesas pagas e saldo</td><td><span class="etiqueta bad">recusado</span></td></tr>
        </tbody></table>
        <p class="sub" style="margin-top:12px">Tudo isso é barrado no banco, não na tela: mesmo abrindo o endereço por fora, ele não recebe os valores financeiros.</p>
      </div>`;
  } catch (e) {
    el.innerHTML = `<div class="cartao"><div class="erro">${esc(e.message)}</div></div>`;
  }
}

/* ---------------- acessos (admin) ---------------- */
async function desenharAcessos() {
  const el = document.getElementById('pg-acessos');
  el.innerHTML = '<div class="cartao"><span class="sub">Carregando…</span></div>';
  try {
    const lista = await FIN.rpc('fin_listar_acessos', { p_token: FIN.token });
    el.innerHTML = `
      <div class="cartao">
        <h2>Acessos</h2>
        <span class="sub">Quem entra no financeiro e com qual papel</span>
        <table class="tab" style="margin-top:14px"><thead><tr>
          <th>Usuário</th><th>Nome</th><th>Papel</th><th>Situação</th><th></th>
        </tr></thead><tbody>
        ${lista.map(u => `<tr>
          <td class="forte">${esc(u.usuario)}</td>
          <td>${esc(u.nome || '—')}</td>
          <td><span class="etiqueta ${u.papel === 'admin' ? 'ok' : 'neutra'}">
            ${u.papel === 'admin' ? 'Administração' : 'Contas a pagar'}</span></td>
          <td>${u.ativo ? 'ativo' : 'inativo'}</td>
          <td style="text-align:right">
            ${u.usuario !== 'bianca' ? `<button class="btn mini" onclick="resetarSenha('${esc(u.usuario)}')">Redefinir senha</button>` : ''}
          </td></tr>`).join('')}
        </tbody></table>
        <div style="margin-top:16px">
          <button class="btn primario" onclick="novoAcesso()">＋ Novo acesso</button>
        </div>
      </div>`;
  } catch (e) {
    el.innerHTML = `<div class="cartao"><div class="erro">${esc(e.message)}</div></div>`;
  }
}

function novoAcesso() {
  abrirModal(`
    <h3>Novo acesso</h3>
    <span class="sub">Quem entra no financeiro</span>
    <label>Usuário (sem espaço)</label>
    <input id="naUsuario">
    <label>Nome</label>
    <input id="naNome">
    <label>Senha inicial</label>
    <input id="naSenha" type="text" placeholder="mínimo 6 caracteres">
    <label>Papel</label>
    <select id="naPapel">
      <option value="operador">Contas a pagar — vê clientes e contas a pagar</option>
      <option value="admin">Administração — vê todo o financeiro</option>
    </select>
    <div class="acoes-modal">
      <button class="btn" onclick="fecharModal()">Cancelar</button>
      <button class="btn primario" onclick="salvarAcesso()">Criar</button>
    </div>`);
}

async function salvarAcesso() {
  const usuario = document.getElementById('naUsuario').value.trim().toLowerCase();
  const nome = document.getElementById('naNome').value.trim();
  const senha = document.getElementById('naSenha').value;
  const papel = document.getElementById('naPapel').value;
  if (!usuario || !senha) return avisar('Usuário e senha são obrigatórios.', 'bad');
  try {
    await FIN.rpc('fin_criar_acesso', {
      p_token: FIN.token, p_usuario: usuario, p_nome: nome,
      p_senha: senha, p_papel: papel
    });
    fecharModal(); avisar('Acesso criado.', 'ok'); desenharAcessos();
  } catch (e) { avisar('Não deu: ' + e.message, 'bad'); }
}

function resetarSenha(usuario) {
  abrirModal(`
    <h3>Redefinir senha</h3>
    <span class="sub">${esc(usuario)}</span>
    <label>Nova senha</label>
    <input id="rsSenha" type="text">
    <div class="acoes-modal">
      <button class="btn" onclick="fecharModal()">Cancelar</button>
      <button class="btn primario" onclick="salvarReset('${esc(usuario)}')">Salvar</button>
    </div>`);
}

async function salvarReset(usuario) {
  const senha = document.getElementById('rsSenha').value;
  if (senha.length < 6) return avisar('Mínimo 6 caracteres.', 'bad');
  try {
    await FIN.rpc('fin_resetar_senha', { p_token: FIN.token, p_usuario: usuario, p_senha: senha });
    fecharModal(); avisar('Senha redefinida.', 'ok');
  } catch (e) { avisar('Não deu: ' + e.message, 'bad'); }
}

/* ---------------- lançamento: novo / editar / baixa / apagar ---------------- */
function opcoesCategorias(tipo, sel) {
  const cats = (FIN.apoio && FIN.apoio.categorias) || [];
  return cats.filter(c => c.tipo === tipo)
    .map(c => `<option ${c.nome === sel ? 'selected' : ''}>${esc(c.nome)}</option>`).join('');
}

function novoLancamento() {
  const ehAdmin = FIN.admin();
  abrirModal(`
    <h3>${ehAdmin ? 'Novo lançamento' : 'Nova conta a pagar'}</h3>
    <span class="sub">${ehAdmin
      ? 'Entradas e saídas; dá para lançar como pago ou deixar em aberto'
      : 'O que você lançar entra como conta a pagar e a Bianca classifica'}</span>

    ${ehAdmin ? `<label>Tipo</label>
    <select id="nlTipo" onchange="mudaTipo()">
      <option value="saida">Saída (despesa)</option>
      <option value="entrada">Entrada (recebimento)</option>
    </select>` : '<input type="hidden" id="nlTipo" value="saida">'}

    <label>Data</label>
    <input type="date" id="nlData" value="${hoje()}">

    <label>Descrição</label>
    <input id="nlDesc" placeholder="Ex.: boleto Toyota, PIX equipe, buffet">

    <div class="linha2">
      <div><label>Valor (R$)</label>
        <input id="nlValor" type="number" step="0.01" inputmode="decimal"></div>
      <div><label>Vencimento</label>
        <input type="date" id="nlVenc"></div>
    </div>

    <label>Categoria</label>
    <select id="nlCat">${opcoesCategorias('saida')}</select>

    ${ehAdmin ? `<div class="linha2">
      <div><label>Conta</label>
        <select id="nlConta">
          <option value="">—</option>
          ${((FIN.apoio && FIN.apoio.contas) || []).map(c => `<option>${esc(c)}</option>`).join('')}
        </select></div>
      <div><label>Forma de pagamento</label>
        <select id="nlForma">
          <option value="">—</option>
          <option>PIX</option><option>Boleto</option><option>Dinheiro</option>
          <option>Cartão de crédito</option><option>Cartão de débito</option>
          <option>Transferência</option>
        </select></div>
    </div>

    <label>Situação</label>
    <select id="nlStatus">
      <option value="a_pagar">A pagar (em aberto)</option>
      <option value="pago">Já pago</option>
    </select>` : ''}

    <label>Fornecedor</label>
    <input id="nlForn" placeholder="opcional">

    <div class="acoes-modal">
      <button class="btn" onclick="fecharModal()">Cancelar</button>
      <button class="btn primario" onclick="salvarLancamento()">Salvar</button>
    </div>`);
}

function mudaTipo() {
  const t = document.getElementById('nlTipo').value;
  document.getElementById('nlCat').innerHTML = opcoesCategorias(t);
}

async function salvarLancamento() {
  const tipo = document.getElementById('nlTipo').value;
  const descricao = document.getElementById('nlDesc').value.trim();
  const valor = parseFloat(document.getElementById('nlValor').value);
  const data = document.getElementById('nlData').value;
  if (!descricao) return avisar('Falta a descrição.', 'bad');
  if (!valor || valor <= 0) return avisar('Falta o valor.', 'bad');
  if (!data) return avisar('Falta a data.', 'bad');

  const d = {
    data, tipo, descricao, valor,
    categoria: document.getElementById('nlCat').value,
    vencimento: document.getElementById('nlVenc').value || null,
    fornecedor: document.getElementById('nlForn').value.trim() || null
  };
  if (FIN.admin()) {
    d.conta = document.getElementById('nlConta').value || null;
    d.forma = document.getElementById('nlForma').value || null;
    d.status = document.getElementById('nlStatus').value;
  }

  try {
    const r = await FIN.criar(d);
    fecharModal();
    avisar(r.status === 'a_pagar' ? 'Conta a pagar lançada.' : 'Lançamento salvo.', 'ok');
    ir(document.querySelector('#menu button.ativo')?.dataset.pg || 'apagar');
  } catch (e) { avisar('Não deu: ' + e.message, 'bad'); }
}

async function editarLancamento(id) {
  try {
    const lista = await FIN.listar(null, null);
    const l = lista.find(x => x.id === id);
    if (!l) return avisar('Lançamento não encontrado.', 'bad');

    abrirModal(`
      <h3>Editar lançamento</h3>
      <label>Descrição</label>
      <input id="edDesc" value="${esc(l.descricao)}">
      <div class="linha2">
        <div><label>Valor</label><input id="edValor" type="number" step="0.01" value="${l.valor}"></div>
        <div><label>Data</label><input type="date" id="edData" value="${l.data}"></div>
      </div>
      <div class="linha2">
        <div><label>Vencimento</label>
          <input type="date" id="edVenc" value="${l.vencimento || ''}"></div>
        <div><label>Categoria</label>
          <select id="edCat">${opcoesCategorias(l.tipo, l.categoria)}</select></div>
      </div>
      ${FIN.admin() ? `<div class="linha2">
        <div><label>Conta</label>
          <select id="edConta"><option value="">—</option>
            ${((FIN.apoio && FIN.apoio.contas) || []).map(c =>
              `<option ${c === l.conta ? 'selected' : ''}>${esc(c)}</option>`).join('')}
          </select></div>
        <div><label>Forma</label>
          <select id="edForma"><option value="">—</option>
            ${['PIX','Boleto','Dinheiro','Cartão de crédito','Cartão de débito','Transferência']
              .map(f => `<option ${f === l.forma_pagamento ? 'selected' : ''}>${f}</option>`).join('')}
          </select></div>
      </div>` : ''}
      <label>Fornecedor</label>
      <input id="edForn" value="${esc(l.fornecedor || '')}">

      <div class="acoes-modal">
        <button class="btn" onclick="fecharModal()">Cancelar</button>
        <button class="btn primario" onclick="salvarEdicao('${id}')">Salvar</button>
      </div>`);
  } catch (e) { avisar('Não deu: ' + e.message, 'bad'); }
}

async function salvarEdicao(id) {
  const campos = {
    descricao: document.getElementById('edDesc').value.trim(),
    valor: parseFloat(document.getElementById('edValor').value),
    data: document.getElementById('edData').value,
    vencimento: document.getElementById('edVenc').value || null,
    categoria: document.getElementById('edCat').value,
    fornecedor: document.getElementById('edForn').value.trim() || null
  };
  if (FIN.admin()) {
    campos.conta = document.getElementById('edConta').value || null;
    campos.forma_pagamento = document.getElementById('edForma').value || null;
  }
  try {
    await FIN.editar(id, campos);
    fecharModal(); avisar('Alterado.', 'ok');
    ir(document.querySelector('#menu button.ativo')?.dataset.pg || 'apagar');
  } catch (e) { avisar('Não deu: ' + e.message, 'bad'); }
}

function darBaixa(id, valor) {
  abrirModal(`
    <h3>Marcar como pago</h3>
    <span class="sub">${brl(valor)}</span>
    <label>Data do pagamento</label>
    <input type="date" id="bbData" value="${hoje()}">
    <div class="acoes-modal">
      <button class="btn" onclick="fecharModal()">Cancelar</button>
      <button class="btn primario" onclick="confirmarBaixa('${id}')">Confirmar</button>
    </div>`);
}

async function confirmarBaixa(id) {
  try {
    await FIN.pagar(id, document.getElementById('bbData').value);
    fecharModal(); avisar('Baixa dada.', 'ok'); desenharAPagar();
  } catch (e) { avisar('Não deu: ' + e.message, 'bad'); }
}

function apagarLancamento(id, onde) {
  window._apagarOnde = onde || null;
  abrirModal(`
    <h3>Apagar lançamento</h3>
    <p class="sub">Isso remove o registro. Não dá para desfazer.</p>
    <div class="acoes-modal">
      <button class="btn" onclick="fecharModal()">Cancelar</button>
      <button class="btn primario" style="background:var(--bad);border-color:var(--bad)"
        onclick="confirmarApagar('${id}')">Apagar</button>
    </div>`);
}

async function confirmarApagar(id) {
  try {
    await FIN.apagar(id);
    fecharModal(); avisar('Apagado.', 'ok');
    const onde = window._apagarOnde || 'apagar';
    window._apagarOnde = null;
    if (onde === 'evento' && _eventoAberto) { abrirEvento(_eventoAberto); desenharEventos(); return; }
    ir(document.querySelector('#menu button.ativo')?.dataset.pg || 'apagar');
  } catch (e) { avisar('Não deu: ' + e.message, 'bad'); }
}

/* ---------------- início ---------------- */
document.addEventListener('DOMContentLoaded', async () => {
  document.getElementById('btEntrar').onclick = entrar;
  document.getElementById('btSair').onclick = sair;
  document.getElementById('inSenha').addEventListener('keydown', e => {
    if (e.key === 'Enter') entrar();
  });
  document.getElementById('inUsuario').addEventListener('keydown', e => {
    if (e.key === 'Enter') document.getElementById('inSenha').focus();
  });
  document.getElementById('modal').addEventListener('click', e => {
    if (e.target.id === 'modal') fecharModal();
  });

  if (FIN.carregarSessao()) {
    try { await iniciar(); } catch (e) { sair(); }
  }
});
