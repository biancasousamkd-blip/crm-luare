/* ============================================================
   COZINHA LUARE — gravação e regras de negócio
   ============================================================ */
const ROTAS = {
  fornecedores: '/rest/v1/cozinha_fornecedores',
  insumos:      '/rest/v1/cozinha_insumos',
  fichas:       '/rest/v1/cozinha_fichas',
  itens:        '/rest/v1/cozinha_ficha_itens',
  eventos:      '/rest/v1/cozinha_eventos',
  pratos:       '/rest/v1/cozinha_evento_pratos',
  compras:      '/rest/v1/cozinha_compras',
  comprasEvento:'/rest/v1/cozinha_compras_evento',
  equipeEvento: '/rest/v1/cozinha_equipe_evento',
  movimentos:   '/rest/v1/cozinha_movimentos',
  desperdicio:  '/rest/v1/cozinha_desperdicio'
};

function exigirEdicao(){
  if (!PERM.pode_editar){ toast('Seu acesso é somente leitura.', true); return false; }
  return true;
}

/* grava (novo ou edição) e recarrega a coleção */
async function gravar(col, dados, id){
  if (!exigirEdicao()) return null;
  try{
    const out = id ? await patch(ROTAS[col], id, dados) : await post(ROTAS[col], dados);
    await recarregar(col);
    return out && out[0] ? out[0] : true;
  }catch(e){
    toast('Não gravou: ' + e.message, true);
    return null;
  }
}

async function apagar(col, id){
  if (!PERM.pode_excluir){ toast('Você não tem permissão para excluir.', true); return false; }
  try{
    const r = await del(ROTAS[col], id);
    if (Array.isArray(r) && r.length === 0){
      toast('O banco recusou a exclusão.', true);
      return false;
    }
    await recarregar(col);
    return true;
  }catch(e){
    toast('Não excluiu: ' + e.message, true);
    return false;
  }
}

async function recarregar(col){
  const ordens = {
    fornecedores:'order=nome', insumos:'order=nome', fichas:'order=nome',
    eventos:'order=data.asc', compras:'order=criado.desc',
    comprasEvento:'order=data_compra.desc',
    equipeEvento:'order=criado.asc',
    movimentos:'order=criado.desc&limit=300', desperdicio:'order=data.desc&limit=300'
  };
  const q = ordens[col] || '';
  DB[col] = await get(ROTAS[col], q) || [];
  render();
}

/* ---------- insumos ---------- */
async function salvarInsumo(id){
  const nome = $('#iNome').value.trim();
  if (!nome){ toast('Dê um nome ao insumo.', true); return; }
  const dados = {
    nome,
    categoria: $('#iCat').value.trim() || null,
    unidade: $('#iUn').value || 'kg',
    preco: num($('#iPreco').value),
    estoque: num($('#iEstoque').value),
    estoque_minimo: num($('#iMin').value),
    fornecedor_id: $('#iForn').value || null,
    obs: $('#iObs').value.trim() || null
  };
  const r = await gravar('insumos', dados, id);
  if (r){ fecharModal(); toast(id ? 'Insumo atualizado.' : 'Insumo cadastrado.'); render(); }
}

/* ---------- fichas técnicas ---------- */
async function salvarFicha(id){
  const nome = $('#fNome').value.trim();
  if (!nome){ toast('Dê um nome ao prato.', true); return; }
  const dados = {
    nome,
    categoria: $('#fCat').value.trim() || null,
    rendimento: num($('#fRend').value) || 1,
    tempo_prep: $('#fTempo').value ? num($('#fTempo').value) : null,
    modo_preparo: $('#fModo').value.trim() || null,
    obs: $('#fObs').value.trim() || null
  };
  const r = await gravar('fichas', dados, id);
  if (r){
    fecharModal();
    toast(id ? 'Ficha atualizada.' : 'Ficha criada.');
    if (!id && r.id) abrirFicha(r.id);
    else render();
  }
}

async function salvarItemFicha(fichaId){
  const desc = $('#itDesc').value.trim();
  const insumoId = $('#itIns').value || null;
  if (!desc && !insumoId){ toast('Escolha um insumo ou descreva o item.', true); return; }
  const q = num($('#itQtd').value);
  const cu = num($('#itCusto').value);
  const dados = {
    ficha_id: fichaId,
    insumo_id: insumoId,
    descricao: desc || (insumoPorId(insumoId) || {}).nome || null,
    quantidade: q,
    unidade: $('#itUn').value.trim() || null,
    custo_unitario: cu
  };
  const r = await gravar('itens', dados);
  if (r){ await recarregar('fichas'); abrirFicha(fichaId); }
}

async function apagarItemFicha(itemId, fichaId){
  if (await apagar('itens', itemId)) abrirFicha(fichaId);
}

/* quando escolhe o insumo, já traz preço e unidade */
function preencherDoInsumo(){
  const i = insumoPorId($('#itIns').value);
  if (!i) return;
  $('#itCusto').value = num(i.preco);
  $('#itUn').value = i.unidade || '';
  if (!$('#itDesc').value.trim()) $('#itDesc').value = i.nome;
}

/* ---------- eventos ---------- */
function abrirEvento(id){ EV_ABERTO = id; ir('evento'); }

async function salvarPratosDoEvento(evId){
  const linhas = (DB.pratos || []).filter(p => p.cozinha_evento_id === evId);
  for (const p of linhas){
    const el = document.getElementById('pr-' + p.id);
    if (!el) continue;
    const v = num(el.value);
    if (v !== num(p.porcoes)){
      try{ await patch(ROTAS.pratos, p.id, { porcoes: v }); }catch(e){ toast('Não gravou a porção: ' + e.message, true); }
    }
  }
  await recarregar('pratos');
  toast('Porções atualizadas.');
  abrirEvento(evId);
}

async function escalarPrato(evId){
  const fichaId = $('#prFicha').value;
  if (!fichaId){ toast('Escolha o prato.', true); return; }
  const f = fichaPorId(fichaId);
  const ev = (DB.eventos || []).find(e => e.id === evId);
  const porcoes = $('#prPorcoes').value ? num($('#prPorcoes').value) : num(ev && ev.convidados);
  const r = await gravar('pratos', {
    cozinha_evento_id: evId, ficha_id: fichaId,
    nome: f ? f.nome : null, porcoes,
    obs: $('#prObs').value.trim() || null
  });
  if (r){ fecharModal(); abrirEvento(evId); }
}

/* ---------- lista de compras ----------
   Soma o que falta de cada insumo para os pratos escalados,
   desconta o estoque atual e monta a lista. */
async function gerarCompras(evId){
  const ev = (DB.eventos || []).find(e => e.id === evId);
  if (!ev) return;
  const linhas = (DB.pratos || []).filter(p => p.cozinha_evento_id === evId);
  if (!linhas.length){ toast('Escale os pratos do evento antes.', true); return; }

  // necessidade por insumo (regra de três pelo rendimento da ficha)
  const nec = {};
  linhas.forEach(p => {
    const f = p.ficha_id ? fichaPorId(p.ficha_id) : null;
    if (!f) return;
    const rend = num(f.rendimento) || 1;
    const vezes = num(p.porcoes) / rend;
    (DB.itens || []).filter(i => i.ficha_id === f.id).forEach(i => {
      const k = i.insumo_id || ('x:' + (i.descricao || i.id));
      if (!nec[k]) nec[k] = { insumo_id: i.insumo_id, nome: i.descricao || '', unidade: i.unidade || '', total: 0, custo: num(i.custo_unitario) };
      nec[k].total += num(i.quantidade) * vezes;
    });
  });

  const chaves = Object.keys(nec);
  if (!chaves.length){ toast('As fichas escaladas não têm ingredientes.', true); return; }

  // já existe lista para este evento? substitui
  const antigas = (DB.compras || []).filter(c => c.cozinha_evento_id === evId);
  for (const a of antigas){ try{ await del(ROTAS.compras, a.id); }catch(e){} }

  for (const k of chaves){
    const n = nec[k];
    const ins = n.insumo_id ? insumoPorId(n.insumo_id) : null;
    const disponivel = ins ? num(ins.estoque) : 0;
    const falta = Math.max(0, n.total - disponivel);
    if (falta <= 0.0001) continue;
    await post(ROTAS.compras, {
      cozinha_evento_id: evId,
      insumo_id: n.insumo_id || null,
      nome: (ins && ins.nome) || n.nome || 'Item',
      quantidade: Math.round(falta * 100) / 100,
      unidade: (ins && ins.unidade) || n.unidade || null,
      custo_estimado: Math.round(falta * num(n.custo) * 100) / 100,
      comprado: false
    });
  }
  await recarregar('compras');
  toast('Lista de compras gerada.');
  abrirEvento(evId);
}

async function marcarComprado(id, comprado, evId){
  try{
    await patch(ROTAS.compras, id, { comprado });
    await recarregar('compras');
    if (evId) abrirEvento(evId);
  }catch(e){ toast('Não gravou: ' + e.message, true); }
}

/* compra marcada como comprada dá entrada no estoque */
async function darEntradaDaCompra(id, evId){
  const c = (DB.compras || []).find(x => x.id === id);
  if (!c){ return; }
  if (c.comprado){ toast('Esta compra já entrou no estoque.'); return; }
  try{
    await patch(ROTAS.compras, id, { comprado: true });
    if (c.insumo_id){
      const ins = insumoPorId(c.insumo_id);
      if (ins){
        await patch(ROTAS.insumos, ins.id, { estoque: num(ins.estoque) + num(c.quantidade) });
        await post(ROTAS.movimentos, {
          insumo_id: ins.id, tipo: 'entrada', quantidade: num(c.quantidade),
          custo_unitario: num(ins.preco), cozinha_evento_id: evId || null,
          obs: 'Compra do evento'
        });
      }
    }
    await recarregar('insumos');
    await recarregar('compras');
    toast('Entrada lançada no estoque.');
    if (evId) abrirEvento(evId); else render();
  }catch(e){ toast('Não gravou: ' + e.message, true); }
}

/* ---------- movimentos de estoque ---------- */
async function lancarMovimento(){
  const insumoId = $('#mvIns').value;
  if (!insumoId){ toast('Escolha o insumo.', true); return; }
  const tipo = $('#mvTipo').value;
  const q = num($('#mvQtd').value);
  if (!q){ toast('Informe a quantidade.', true); return; }
  const ins = insumoPorId(insumoId);
  const sinal = tipo === 'entrada' ? 1 : (tipo === 'ajuste' ? 0 : -1);
  try{
    await post(ROTAS.movimentos, {
      insumo_id: insumoId, tipo, quantidade: q,
      custo_unitario: num(ins.preco), obs: $('#mvObs').value.trim() || null
    });
    let novo = num(ins.estoque);
    if (tipo === 'ajuste') novo = q;        // ajuste grava o valor contado
    else novo = novo + sinal * q;
    await patch(ROTAS.insumos, insumoId, { estoque: Math.round(novo * 1000) / 1000 });
    fecharModal();
    await recarregar('insumos');
    toast('Movimento lançado.');
  }catch(e){ toast('Não gravou: ' + e.message, true); }
}

/* ---------- desperdício ---------- */
async function salvarDesperdicio(id){
  const dados = {
    cozinha_evento_id: $('#dEv').value || null,
    insumo_id: $('#dIns').value || null,
    prato: $('#dPrato').value.trim() || null,
    quantidade: num($('#dQtd').value),
    unidade: $('#dUn').value.trim() || null,
    motivo: $('#dMotivo').value.trim() || null,
    custo: num($('#dCusto').value),
    data: $('#dData').value || hoje(),
    obs: $('#dObs').value.trim() || null
  };
  if (!dados.quantidade && !dados.prato){ toast('Informe a quantidade ou o prato.', true); return; }
  const r = await gravar('desperdicio', dados, id);
  if (r){ fecharModal(); toast('Desperdício registrado.'); render(); }
}

/* ---------- fornecedores ---------- */
async function salvarFornecedor(id){
  const nome = $('#forNome').value.trim();
  if (!nome){ toast('Dê um nome ao fornecedor.', true); return; }
  const r = await gravar('fornecedores', {
    nome,
    contato: $('#forContato').value.trim() || null,
    telefone: $('#forTel').value.trim() || null,
    categoria: $('#forCat').value.trim() || null,
    prazo: $('#forPrazo').value.trim() || null,
    obs: $('#forObs').value.trim() || null
  }, id);
  if (r){ fecharModal(); toast('Fornecedor salvo.'); render(); }
}

/* ============================================================
   COMPRAS REALIZADAS POR EVENTO
   Registra o que foi de fato comprado para o evento, guarda o
   estoque que existia antes, dá entrada no estoque e permite
   cruzar necessidade x estoque x comprado.
   ============================================================ */

const comprasDoEvento = evId =>
  (DB.comprasEvento || []).filter(c => c.cozinha_evento_id === evId);

function totalComprasEvento(evId){
  return comprasDoEvento(evId).reduce((s,c) => s + num(c.custo_total), 0);
}

/* necessidade de cada insumo, calculada pelas fichas escaladas */
function necessidadeDoEvento(evId){
  const nec = {};
  (DB.pratos || []).filter(p => p.cozinha_evento_id === evId).forEach(p => {
    const f = p.ficha_id ? fichaPorId(p.ficha_id) : null;
    if (!f) return;
    const rend = num(f.rendimento);
    if (!rend) return;
    const vezes = num(p.porcoes) / rend;
    (DB.itens || []).filter(i => i.ficha_id === f.id).forEach(i => {
      if (!i.insumo_id) return;
      const ins = insumoPorId(i.insumo_id);
      if (!nec[i.insumo_id]) nec[i.insumo_id] = {
        insumo_id: i.insumo_id,
        nome: (ins && ins.nome) || i.descricao || 'Item',
        unidade: (ins && ins.unidade) || i.unidade || '',
        total: 0
      };
      nec[i.insumo_id].total += num(i.quantidade) * vezes;
    });
  });
  return nec;
}

/* cruza: necessidade da ficha x o que já havia x o que foi comprado */
function conferenciaDoEvento(evId){
  const nec = necessidadeDoEvento(evId);
  const compras = comprasDoEvento(evId);

  const linhas = [];
  // 1) insumos que a ficha pede
  Object.values(nec).forEach(n => {
    const ins = insumoPorId(n.insumo_id);
    const comprado = compras.filter(c => c.insumo_id === n.insumo_id)
                            .reduce((s,c) => s + num(c.quantidade), 0);
    const estoqueAgora = ins ? num(ins.estoque) : 0;
    // estoque que havia antes = estoque de hoje - o que entrou dessas compras
    const tinhaAntes = estoqueAgora - comprado;
    linhas.push({
      insumo_id: n.insumo_id, nome: n.nome, unidade: n.unidade,
      necessidade: n.total, tinhaAntes, comprado,
      falta: Math.max(0, n.total - tinhaAntes - comprado)
    });
  });

  // 2) o que foi comprado e não estava na ficha (extras)
  compras.forEach(c => {
    if (c.insumo_id && nec[c.insumo_id]) return;
    const chave = c.insumo_id || ('x:' + (c.nome || '').toLowerCase());
    if (linhas.some(l => l.chave === chave)) return;
    linhas.push({
      chave, insumo_id: c.insumo_id, nome: c.nome, unidade: c.unidade,
      necessidade: 0, tinhaAntes: 0, comprado: 0, falta: 0, extra: true
    });
    // soma compras do mesmo item avulso
    linhas[linhas.length - 1].comprado = compras
      .filter(x => (x.insumo_id || ('x:' + (x.nome || '').toLowerCase())) === chave)
      .reduce((s,x) => s + num(x.quantidade), 0);
  });

  return linhas.sort((a,b) => a.nome.localeCompare(b.nome));
}

/* ---------- tela: lançar compra do evento ---------- */
function modalCompraEvento(evId, compraId){
  if (!exigirEdicao()) return;
  const c = compraId ? (DB.comprasEvento||[]).find(x => x.id === compraId) : null;
  const insumos = (DB.insumos||[]).filter(i => i.ativo !== false).sort((a,b)=>a.nome.localeCompare(b.nome));
  const fornecedores = (DB.fornecedores||[]).filter(f => f.ativo !== false).sort((a,b)=>a.nome.localeCompare(b.nome));

  const optsIns = ['<option value="">— item avulso (digitar nome) —</option>']
    .concat(insumos.map(i => `<option value="${i.id}" ${c&&c.insumo_id===i.id?'selected':''}>${esc(i.nome)} (${qtd(i.estoque)} ${esc(i.unidade||'')})</option>`))
    .join('');
  const optsForn = ['<option value="">— não informado —</option>']
    .concat(fornecedores.map(f => `<option value="${f.id}" ${c&&c.fornecedor_id===f.id?'selected':''}>${esc(f.nome)}</option>`))
    .join('');

  modal(`<h3>${c ? 'Editar' : 'Lançar'} compra do evento</h3>
    <div class="campo"><label>Insumo</label><select id="ceIns" onchange="sugereUnidadePreco()">${optsIns}</select></div>
    <div class="campo"><label>Nome do item</label><input id="ceNome" placeholder="Ex.: Carvão, gelo, gás" value="${esc(c?c.nome:'')}"></div>
    <div class="duo">
      <div class="campo"><label>Quantidade</label><input id="ceQtd" inputmode="decimal" placeholder="0" value="${c?num(c.quantidade):''}"></div>
      <div class="campo"><label>Unidade</label><input id="ceUn" placeholder="kg" value="${esc(c?(c.unidade||''):'')}"></div>
    </div>
    <div class="duo">
      <div class="campo"><label>Preço unitário (R$)</label><input id="ceUnit" inputmode="decimal" placeholder="0,00" value="${c?num(c.custo_unitario):''}" oninput="calcTotalCompra()"></div>
      <div class="campo"><label>Total (R$)</label><input id="ceTotal" inputmode="decimal" placeholder="0,00" value="${c?num(c.custo_total):''}" oninput="this.dataset.manual=1"></div>
    </div>
    <div class="duo">
      <div class="campo"><label>Data da compra</label><input id="ceData" type="date" value="${c?c.data_compra:hoje()}"></div>
      <div class="campo"><label>Forma de pagamento</label><select id="cePag">
        ${['PIX','Dinheiro','Cartão de débito','Cartão de crédito','Boleto','Transferência'].map(p=>`<option value="${p}" ${c&&c.forma_pagamento===p?'selected':''}>${p}</option>`).join('')}
      </select></div>
    </div>
    <div class="duo">
      <div class="campo"><label>Fornecedor</label><select id="ceForn">${optsForn}</select></div>
      <div class="campo"><label>Ou local da compra</label><input id="ceLocal" placeholder="Mercado, feira..." value="${esc(c?(c.local_compra||''):'')}"></div>
    </div>
    <div class="campo"><label>Observação</label><input id="ceObs" placeholder="opcional" value="${esc(c?(c.obs||''):'')}"></div>
    <div class="nota">Ao lançar, a quantidade entra no <b>estoque</b> e o custo no total do evento.</div>
    <div class="acts">
      <button class="btn g" onclick="fecharModal()">Cancelar</button>
      <button class="btn p" onclick="salvarCompraEvento('${evId}'${compraId?`,'${compraId}'`:''})">${c?'Salvar':'Lançar'}</button>
    </div>`);
}

function sugereUnidadePreco(){
  const id = $('#ceIns').value;
  if (!id) return;
  const i = insumoPorId(id);
  if (!i) return;
  if (!$('#ceUn').value) $('#ceUn').value = i.unidade || '';
  if (!$('#ceUnit').value) $('#ceUnit').value = num(i.preco) || '';
  if (!$('#ceNome').value) $('#ceNome').value = i.nome || '';
  calcTotalCompra();
}

function calcTotalCompra(){
  const u = num($('#ceUnit').value);
  const q = num($('#ceQtd').value);
  const campo = $('#ceTotal');
  if (campo && !campo.dataset.manual && u && q){
    campo.value = Math.round(u * q * 100) / 100;
  }
}

function atualizarTotalCompra(){
  const q = num($('#ceQtd').value), u = num($('#ceUnit').value), t = num($('#ceTotal').value);
  if (!t && q && u) $('#ceTotal').value = Math.round(q*u*100)/100;
}

async function salvarCompraEvento(evId, compraId){
  const insumoId = $('#ceIns').value || null;
  const ins = insumoId ? insumoPorId(insumoId) : null;
  const nome = ($('#ceNome').value || '').trim() || (ins && ins.nome) || '';
  if (!nome){ toast('Diga o nome do item.', true); return; }
  const q = num($('#ceQtd').value);
  if (!q || q <= 0){ toast('Informe a quantidade.', true); return; }
  const unit = num($('#ceUnit').value);
  let total = num($('#ceTotal').value);
  if (!total) total = Math.round(q * unit * 100) / 100;

  const dados = {
    cozinha_evento_id: evId,
    insumo_id: insumoId,
    nome,
    quantidade: q,
    unidade: ($('#ceUn').value || '').trim() || (ins && ins.unidade) || null,
    custo_unitario: unit,
    custo_total: total,
    fornecedor_id: $('#ceForn').value || null,
    local_compra: ($('#ceLocal').value || '').trim() || null,
    data_compra: $('#ceData').value || hoje(),
    forma_pagamento: $('#cePag').value || null,
    obs: ($('#ceObs').value || '').trim() || null
  };

  try{
    if (compraId){
      const antiga = (DB.comprasEvento||[]).find(x => x.id === compraId);
      // devolve ao estoque o que havia entrado, para relançar com o novo valor
      if (antiga && antiga.insumo_id){
        const i2 = insumoPorId(antiga.insumo_id);
        if (i2) await patch(ROTAS.insumos, i2.id, { estoque: Math.round((num(i2.estoque) - num(antiga.quantidade)) * 1000) / 1000 });
      }
      await patch(ROTAS.comprasEvento, compraId, dados);
    } else {
      if (ins) dados.estoque_antes = num(ins.estoque);
      await post(ROTAS.comprasEvento, dados);
    }

    // entrada no estoque
    if (insumoId){
      const atual = insumoPorId(insumoId);
      if (atual){
        const novo = num(atual.estoque) + q;
        await patch(ROTAS.insumos, insumoId, { estoque: Math.round(novo * 1000) / 1000 });
        await post(ROTAS.movimentos, {
          insumo_id: insumoId, tipo:'entrada', quantidade:q,
          custo_unitario: unit, cozinha_evento_id: evId,
          obs:'Compra do evento — ' + nome
        });
      }
    }

    fecharModal();
    await recarregar('comprasEvento');
    await recarregar('insumos');
    toast(compraId ? 'Compra atualizada.' : 'Compra lançada no estoque.');
    abrirEvento(evId);
  }catch(e){ toast('Não gravou: ' + e.message, true); }
}

async function apagarCompraEvento(compraId, evId){
  if (!confirm('Apagar esta compra? A quantidade sai do estoque de volta.')) return;
  const c = (DB.comprasEvento||[]).find(x => x.id === compraId);
  try{
    if (c && c.insumo_id){
      const ins = insumoPorId(c.insumo_id);
      if (ins) await patch(ROTAS.insumos, ins.id, {
        estoque: Math.round((num(ins.estoque) - num(c.quantidade)) * 1000) / 1000
      });
    }
    await del(ROTAS.comprasEvento, compraId);
    await recarregar('comprasEvento');
    await recarregar('insumos');
    toast('Compra apagada.');
    abrirEvento(evId);
  }catch(e){ toast('Não apagou: ' + e.message, true); }
}

/* ============================================================
   MÃO DE OBRA DO EVENTO + BALANÇO TOTAL
   Quem trabalhou na execução, com função e custo.
   O balanço soma compras reais + mão de obra.
   ============================================================ */

const equipeDoEvento = evId =>
  (DB.equipeEvento || []).filter(p => p.cozinha_evento_id === evId);

function totalEquipeEvento(evId){
  return equipeDoEvento(evId).reduce((s,p) => s + num(p.valor), 0);
}

/* balanço completo: o que a ficha estima x o que saiu de verdade */
function balancoEvento(evId){
  const ficha   = custoEvento(evId).total;
  const compras = totalComprasEvento(evId);
  const equipe  = totalEquipeEvento(evId);
  const ev      = (DB.eventos || []).find(e => e.id === evId);
  const convidados = num(ev && ev.convidados);
  const real = compras + equipe;
  return {
    ficha, compras, equipe, real,
    convidados,
    porConvidado: convidados ? real / convidados : 0,
    diferenca: real - ficha
  };
}

/* ---------- modal: lançar pessoa na equipe ---------- */
function modalEquipeEvento(evId, pessoaId){
  if (!exigirEdicao()) return;
  const p = pessoaId ? (DB.equipeEvento||[]).find(x => x.id === pessoaId) : null;
  const funcoes = ['Cozinheira(o)','Auxiliar de cozinha','Garçom','Garçonete','Bartender',
    'Recepcionista','Segurança','Limpeza','DJ','Fotógrafo','Cerimonialista','Montagem','Outros'];
  const optsFun = funcoes.map(f => `<option value="${f}" ${p&&p.funcao===f?'selected':''}>${f}</option>`).join('');

  modal(`<h3>${p ? 'Editar' : 'Adicionar'} profissional</h3>
    <div class="campo"><label>Nome</label><input id="eqNome" placeholder="Nome de quem trabalhou" value="${esc(p?p.nome:'')}"></div>
    <div class="campo"><label>Função</label><select id="eqFun">${optsFun}</select></div>
    <div class="duo">
      <div class="campo"><label>Valor pago (R$)</label><input id="eqValor" inputmode="decimal" placeholder="0,00" value="${p?num(p.valor):''}"></div>
      <div class="campo"><label>Data do pagamento</label><input id="eqData" type="date" value="${esc(p?(p.data_pagamento||''):'')}"></div>
    </div>
    <div class="duo">
      <div class="campo"><label>Forma de pagamento</label><select id="eqPag">
        ${['PIX','Dinheiro','Cartão','Transferência','A combinar'].map(x=>`<option value="${x}" ${p&&p.forma_pagamento===x?'selected':''}>${x}</option>`).join('')}
      </select></div>
      <div class="campo"><label>Telefone</label><input id="eqTel" placeholder="opcional" value="${esc(p?(p.telefone||''):'')}"></div>
    </div>
    <div class="campo"><label>Observação</label><input id="eqObs" placeholder="opcional" value="${esc(p?(p.obs||''):'')}"></div>
    <div class="acts">
      <button class="btn g" onclick="fecharModal()">Cancelar</button>
      <button class="btn p" onclick="salvarEquipeEvento('${evId}'${pessoaId?`,'${pessoaId}'`:''})">${p?'Salvar':'Adicionar'}</button>
    </div>`);
}

async function salvarEquipeEvento(evId, pessoaId){
  const nome = ($('#eqNome').value || '').trim();
  if (!nome){ toast('Diga o nome de quem trabalhou.', true); return; }
  const dados = {
    cozinha_evento_id: evId,
    nome,
    funcao: $('#eqFun').value || null,
    valor: num($('#eqValor').value),
    data_pagamento: $('#eqData').value || null,
    forma_pagamento: $('#eqPag').value || null,
    telefone: ($('#eqTel').value || '').trim() || null,
    obs: ($('#eqObs').value || '').trim() || null
  };
  try{
    if (pessoaId) await patch(ROTAS.equipeEvento, pessoaId, dados);
    else          await post(ROTAS.equipeEvento, dados);
    fecharModal();
    await recarregar('equipeEvento');
    toast(pessoaId ? 'Profissional atualizado.' : 'Profissional lançado.');
    abrirEvento(evId);
  }catch(e){ toast('Não gravou: ' + e.message, true); }
}

async function apagarEquipeEvento(pessoaId, evId){
  if (!confirm('Apagar este profissional do evento?')) return;
  try{
    await del(ROTAS.equipeEvento, pessoaId);
    await recarregar('equipeEvento');
    toast('Profissional removido.');
    abrirEvento(evId);
  }catch(e){ toast('Não apagou: ' + e.message, true); }
}
