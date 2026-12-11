// Controle de jornada, alertas e histórico. Os registros ficam somente neste navegador.
const ATIVIDADES = { direcao: "Direção", refeicao: "Refeição", descanso: "Descanso", outras: "Outras atividades" };
const MIN = 60000;

const duracao = (ms) => {
  const m = Math.floor(ms / MIN);
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
};
const dataHora = (t) => new Date(t).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

// Soma os tempos e aponta o que saiu das regras.
function calcular(j, agora, r) {
  const t = { direcao: 0, refeicao: 0, descanso: 0, outras: 0, continua: 0, trabalhado: 0, bloco: 0 };
  const falhas = new Set(j.falhas || []);
  let pausa = 0, refeicaoCompleta = false;
  j.trechos.forEach((x, i) => {
    const proximo = j.trechos[i + 1];
    const d = Math.max(0, (proximo ? proximo.inicio : agora) - x.inicio);
    t[x.tipo] += d;
    if (x.tipo !== "refeicao") t.trabalhado += d;
    if (x.tipo === "refeicao" || x.tipo === "descanso") {
      pausa += d;
      // Uma pausa ininterrupta de 30 minutos zera a direção contínua.
      if (pausa >= r.descanso * MIN) t.continua = 0;
    } else {
      pausa = 0;
      if (x.tipo === "direcao") {
        t.continua += d;
        if (t.continua > r.direcao * MIN) falhas.add("Direção contínua acima do limite.");
      }
    }
    if (x.tipo === "refeicao") {
      if (d >= r.refeicao * MIN) refeicaoCompleta = true;
      else if (proximo) falhas.add("Refeição encerrada antes do mínimo.");
    }
    // Descanso isolado (sem refeição junto) que terminou antes do mínimo.
    if (x.tipo === "descanso" && proximo && proximo.tipo !== "refeicao" &&
        j.trechos[i - 1]?.tipo !== "refeicao" && d < r.descanso * MIN) {
      falhas.add("Descanso encerrado antes do mínimo.");
    }
    if (!proximo) t.bloco = d;
  });
  if (t.trabalhado > r.jornada * MIN) falhas.add("Jornada trabalhada acima do limite.");
  return { ...t, falhas: [...falhas], refeicaoCompleta };
}

function alertas(j, t, r) {
  const lista = [];
  const atual = j.trechos[j.trechos.length - 1].tipo;
  const limite = (valor, max, nome) => {
    if (valor >= max * MIN) lista.push(["critico", `${nome}: limite de ${duracao(max * MIN)} atingido. Pare em local seguro e avise o Monitoramento.`]);
    else if (valor >= (max - r.aviso) * MIN) lista.push(["atencao", `${nome}: faltam ${duracao(Math.ceil((max * MIN - valor) / MIN) * MIN)} para o limite. Planeje a parada.`]);
  };
  limite(t.continua, r.direcao, "Direção contínua");
  limite(t.trabalhado, r.jornada, "Jornada trabalhada");
  for (const tipo of ["refeicao", "descanso"]) {
    if (atual !== tipo) continue;
    const falta = r[tipo] * MIN - t.bloco;
    lista.push(falta > 0
      ? ["info", `${ATIVIDADES[tipo]} em andamento: faltam ${duracao(Math.ceil(falta / MIN) * MIN)} para o mínimo.`]
      : ["info", `${ATIVIDADES[tipo]}: tempo mínimo cumprido.`]);
  }
  t.falhas.forEach(f => lista.push(["critico", "Ocorrência registrada: " + f]));
  return lista;
}

let relogio;
function desenharJornada(p) {
  clearInterval(relogio);
  const area = $("#jornada"), r = p.controle;
  const ativa = ler("jornada-" + p.id, null);
  const historico = ler("historico-" + p.id, []);

  area.innerHTML = `
    <h2>Controle de jornada</h2>
    <p>${ativa ? `Jornada iniciada em ${dataHora(ativa.trechos[0].inicio)}. Toque na atividade sempre que ela mudar.` : "Nenhuma jornada em andamento. Ao iniciar, a contagem começa em Outras atividades."}</p>
    ${ativa ? `
      <dl class="relogios">
        <div><dt>Direção contínua (máx. ${duracao(r.direcao * MIN)})</dt><dd id="t-continua"></dd></div>
        <div><dt>Jornada trabalhada (máx. ${duracao(r.jornada * MIN)})</dt><dd id="t-trabalhado"></dd></div>
        <div><dt>Refeição acumulada</dt><dd id="t-refeicao"></dd></div>
        <div><dt>Atividade atual</dt><dd id="t-bloco"></dd></div>
      </dl>
      <div class="acoes">${Object.entries(ATIVIDADES).map(([k, v]) => `<button type="button" data-atividade="${k}" aria-pressed="${ativa.trechos.at(-1).tipo === k}">${v}</button>`).join("")}
        <button type="button" class="principal" data-jornada="encerrar">Encerrar jornada</button>
        <button type="button" data-jornada="descartar">Descartar registro</button>
      </div>
      <div id="alertas" role="alert"></div>`
    : `<div class="acoes"><button type="button" class="principal" data-jornada="iniciar">Iniciar jornada</button></div>`}
    <p class="aviso">Os alertas aparecem somente com este plano aberto na tela; não use o celular dirigindo. A jornada trabalhada soma tudo, menos a refeição. Os registros ficam só neste navegador e não substituem o controle de ponto oficial.</p>

    <div class="historico">
      <h2>Histórico de jornadas</h2>
      ${historico.length ? historico.map(h => {
        const t = calcular(h, h.fim, r);
        const falhas = [...t.falhas];
        if (t.trabalhado > r.direcao * MIN && !t.refeicaoCompleta) falhas.push("Sem refeição mínima registrada.");
        return `<details><summary><span><strong>${dataHora(h.trechos[0].inicio)} até ${dataHora(h.fim)}</strong><small>${falhas.length ? falhas.length + " ocorrência(s)" : "Sem ocorrências nas regras verificadas"}</small></span></summary>
          <div class="detalhe"><p>Trabalhado: ${duracao(t.trabalhado)}. Direção: ${duracao(t.direcao)}. Refeição: ${duracao(t.refeicao)}. Descanso: ${duracao(t.descanso)}.</p>
          ${falhas.map(f => `<p class="aviso-jornada critico">${esc(f)}</p>`).join("")}
          <ol>${h.trechos.map(x => `<li>${dataHora(x.inicio)}: ${ATIVIDADES[x.tipo]}</li>`).join("")}</ol></div></details>`;
      }).join("") : "<p>Nenhuma jornada encerrada neste navegador. Ao encerrar uma jornada, ela aparece aqui.</p>"}
    </div>`;

  area.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const agora = Date.now();
    const j = ler("jornada-" + p.id, null);
    const acao = b.dataset.jornada;
    let foco = '[data-jornada="iniciar"]';
    if (acao === "iniciar" && !j) {
      const ultimo = ler("historico-" + p.id, [])[0];
      const falhas = [];
      if (ultimo && agora - ultimo.fim < r.interjornada * MIN) {
        if (!confirm(`A interjornada mínima é de ${duracao(r.interjornada * MIN)} e só se passaram ${duracao(agora - ultimo.fim)} desde a última jornada. Registrar o início mesmo assim?`)) return;
        falhas.push("Início antes de completar a interjornada.");
      }
      salvar("jornada-" + p.id, { falhas, trechos: [{ tipo: "outras", inicio: agora }] });
      foco = '[data-atividade="direcao"]';
    } else if (b.dataset.atividade && j) {
      const tipo = b.dataset.atividade;
      if (j.trechos.at(-1).tipo !== tipo) {
        j.trechos.push({ tipo, inicio: agora });
        salvar("jornada-" + p.id, j);
      }
      foco = `[data-atividade="${tipo}"]`;
    } else if (acao === "encerrar" && j) {
      if (!confirm("Encerrar a jornada e salvar no histórico?")) return;
      salvar("historico-" + p.id, [{ ...j, fim: agora }, ...ler("historico-" + p.id, [])]);
      salvar("jornada-" + p.id, null);
    } else if (acao === "descartar" && j) {
      if (!confirm("Descartar esta jornada? Ela não irá para o histórico.")) return;
      salvar("jornada-" + p.id, null);
    } else return;
    desenharJornada(p);
    $("#jornada " + foco)?.focus({ preventScroll: true });
  };

  if (!ativa) return;
  let anterior = "";
  const tique = () => {
    if (!area.isConnected || planoAtual() !== p) return clearInterval(relogio);
    const t = calcular(ativa, Date.now(), r);
    for (const k of ["continua", "trabalhado", "refeicao", "bloco"]) $("#t-" + k).textContent = duracao(t[k]);
    const html = alertas(ativa, t, r).map(([nivel, texto]) => `<p class="aviso-jornada ${nivel}">${esc(texto)}</p>`).join("");
    if (html !== anterior) $("#alertas").innerHTML = anterior = html;
  };
  tique();
  relogio = setInterval(tique, 1000);
}
