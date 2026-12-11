const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const normalizar = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// O progresso fica salvo apenas neste navegador.
const memoria = {};
function ler(chave, padrao) {
  try { return JSON.parse(localStorage.getItem(chave)) ?? memoria[chave] ?? padrao; }
  catch { return memoria[chave] ?? padrao; }
}
function salvar(chave, valor) {
  memoria[chave] = valor;
  try { localStorage.setItem(chave, JSON.stringify(valor)); } catch {}
}

const mapaLocal = (q) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
const mapaRota = (o, d) => "https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=" +
  encodeURIComponent(o) + "&destination=" + encodeURIComponent(d);
const linkMapa = (url, texto) => `<a class="botao" href="${url}" target="_blank" rel="noopener">${texto}</a>`;

function desenharLista() {
  const termo = normalizar($("#busca").value.trim());
  const achados = PLANOS.filter(p => normalizar(JSON.stringify(p)).includes(termo));
  $("#lista").innerHTML = achados.map(p => `
    <button class="placa" data-plano="${esc(p.id)}">
      <span class="placa-num">Plano ${esc(p.id)}</span>
      <strong>${esc(p.titulo)}</strong>
      <span>${esc(p.origem.nome)} até ${esc(p.destinoNome)}</span>
      <span class="placa-rodape"><b>${esc(p.distancia)}</b><span>${p.pontosResumo ? p.paradas.length + " pontos detalhados" : p.pontosHomologados + " pontos homologados"}</span><span class="abrir">Ver plano</span></span>
    </button>`).join("") || "<p>Nenhum plano encontrado. Tente outra cidade ou limpe a busca.</p>";
}

let filtro = "todas";

function desenharPlano(p) {
  const iDestino = ler("destino-" + p.id, 0);
  const destino = p.destinos[iDestino] || p.destinos[0];
  const feitas = ler("passagens-" + p.id, []);
  const paradas = p.paradas.map((x, i) => ({ ...x, n: i + 1 }))
    .filter(x => filtro === "todas" || x.fiscal);

  const itens = paradas.map(x => `
    <li class="parada ${x.fiscal ? "fiscal" : ""} ${feitas.includes(x.n) ? "feita" : ""}">
      <span class="marco">${x.n}</span>
      <details data-n="${x.n}">
        <summary><span><strong>${esc(x.nome)}</strong><small>${esc(x.cidade)}${x.fiscal ? " | Posto fiscal" : ""}</small>${x.lat ? `<small>${esc(x.motivo)}</small>` : ""}${x.alerta ? `<small class="conferir">Conferir dados</small>` : ""}</span><time>${esc(x.tempo)}</time></summary>
        <div class="detalhe">
          <p><b>Endereço:</b> ${esc(x.endereco || "Não informado na planilha")}</p>
          ${x.motivo ? `<p><b>Motivo:</b> ${esc(x.motivo)}</p>` : ""}
          <p><b>Tempo informado:</b> ${esc(x.tempo)}</p>
          ${x.lat ? `<p><b>Coordenadas:</b> ${esc(x.lat)}, ${esc(x.lon)} (aguardando validação)</p>` : ""}
          ${x.alerta ? `<p class="alerta">${esc(x.alerta)}</p>` : ""}
          ${x.lat ? linkMapa(mapaLocal(x.lat + "," + x.lon), "Ver coordenada no Google Maps") : ""}
          ${linkMapa(mapaLocal([x.nome, x.endereco, x.cidade].filter(Boolean).join(", ")), "Buscar no Google Maps")}
          <label class="check"><input type="checkbox" data-passagem="${x.n}" ${feitas.includes(x.n) ? "checked" : ""}> Passagem confirmada</label>
        </div>
      </details>
    </li>`).join("");

  $("#tela-plano").innerHTML = `
    <a class="voltar" href="#">Voltar para os planos</a>
    <div class="painel-rota">
      <h1>Plano ${esc(p.id)}: ${esc(p.titulo)}</h1>
      <p><b>Origem:</b> ${esc(p.origem.nome)}<br>${esc(p.origem.endereco)}</p>
      ${p.destinos.length > 1 ? `<fieldset><legend>Unidade atendida</legend>
        ${p.destinos.map((d, i) => `<label><input type="radio" name="destino" value="${i}" ${d === destino ? "checked" : ""}><span>${esc(d.nome)}</span></label>`).join("")}
      </fieldset>` : ""}
      <p><b>Destino:</b> ${esc(destino.nome)}<br>${esc(destino.endereco)}</p>
      ${linkMapa(mapaRota(p.origem.endereco, destino.endereco), "Abrir rota no Google Maps")}
      <p class="aviso">O Google Maps calcula o próprio trajeto, sem os pontos homologados e sem considerar restrições para caminhões.</p>
    </div>

    <dl class="numeros">
      <div><dt>Distância informada</dt><dd>${esc(p.distancia)}</dd></div>
      <div><dt>Meta TMV por perna</dt><dd>${esc(p.tmvPerna)}</dd></div>
      <div><dt>Meta TMV total</dt><dd>${esc(p.tmvTotal)}</dd></div>
      <div><dt>Atendimento no destino</dt><dd>${esc(p.atendimento)}</dd></div>
    </dl>

    ${p.mapa ? `<section class="area-mapa">
      <h2>Mapa dos pontos de parada</h2>
      <p class="alerta">Coordenadas ainda não validadas: não use este mapa para orientar o motorista. Os marcadores vermelhos têm divergências a conferir. A linha tracejada mostra só a ordem dos pontos, não o trajeto. Origem e destino não têm coordenadas cadastradas.</p>
      <div id="mapa" role="region" aria-label="Mapa dos pontos de parada"></div>
    </section>` : ""}

    ${p.mapaEndereco ? htmlMapaEndereco(p) : ""}
    ${p.controle ? '<section id="jornada" class="jornada"></section>' : ""}

    <div class="colunas">
      <div>
        <h2>${p.pontosResumo ? "Pontos de parada" : "Pontos homologados"} (${p.paradas.length})</h2>
        ${p.pontosResumo ? `<p class="alerta">O resumo informa ${p.pontosResumo} pontos, mas só ${p.paradas.length} estão detalhados no Roteiro Melhorado.</p>` : ""}
        <p id="progresso">${feitas.length} de ${p.paradas.length} passagens confirmadas</p>
        <progress max="${p.paradas.length}" value="${feitas.length}" aria-labelledby="progresso"></progress>
        <div class="filtros">
          ${p.paradas.some(x => x.fiscal) ? `<button data-filtro="todas" aria-pressed="${filtro === "todas"}">Todos os pontos</button>
          <button data-filtro="fiscais" aria-pressed="${filtro === "fiscais"}">Só postos fiscais</button>` : ""}
          <button data-limpar>Limpar passagens</button>
        </div>
        <ol class="estrada">${itens}
          <li class="parada chegada"><span class="marco">${p.paradas.length + 1}</span>
            <div class="final"><strong>Destino: ${esc(destino.nome)}</strong><small>${esc(destino.cidade)}</small>
            <p>${esc(destino.endereco)}</p><p>Tempo de atendimento: ${esc(p.atendimento)}</p>
            ${linkMapa(mapaLocal(destino.endereco), "Buscar no Google Maps")}</div>
          </li>
        </ol>
      </div>
      <aside>
        <h2>Regras da jornada</h2>
        <ul>${p.regras.map(([a, b]) => `<li><strong>${esc(a)}</strong>${esc(b)}</li>`).join("")}</ul>
        ${p.contatos ? `<h2 class="titulo-contatos">Contatos de suporte</h2>
        <ul>${p.contatos.map(c => `<li><strong>${esc(c.nome)}</strong>${c.cargo ? esc(c.cargo) + "<br>" : ""}<a href="tel:+55${c.telefone.replace(/\D/g, "")}">${esc(c.telefone)}</a></li>`).join("")}</ul>` : ""}
      </aside>
    </div>`;
  desenharMapa(p);
  if (p.controle) desenharJornada(p);
}

// Mapa do Google pesquisado pelo endereço, para planos sem coordenadas validadas.
let pontoMapa = 0;
function locaisDoPlano(p) {
  return [
    { rotulo: "Origem", nome: p.origem.nome, busca: p.origem.endereco },
    ...p.paradas.map((x, i) => ({ rotulo: String(i + 1), nome: x.nome, busca: x.nome + ", " + x.endereco })),
    { rotulo: "Destino", nome: p.destinos[0].nome, busca: p.destinos[0].endereco }
  ];
}
const urlEmbed = (q) => "https://maps.google.com/maps?output=embed&z=14&hl=pt-BR&q=" + encodeURIComponent(q);
function htmlMapaEndereco(p) {
  const locais = locaisDoPlano(p), atual = locais[pontoMapa] || locais[0];
  return `<section class="area-mapa">
    <h2>Mapa dos pontos</h2>
    <p class="alerta">Este plano não tem coordenadas validadas. O Google Maps pesquisa um local por vez, pelo texto cadastrado. O resultado pode ser aproximado ou incorreto, principalmente quando há só cidade e CEP.</p>
    <div class="seletor-mapa">${locais.map((l, i) => `<button type="button" data-local="${i}" aria-pressed="${l === atual}" aria-label="${esc(l.rotulo + ": " + l.nome)}" title="${esc(l.nome)}">${l.rotulo}</button>`).join("")}</div>
    <p id="nome-local" aria-live="polite"><strong>${esc(atual.rotulo)}: ${esc(atual.nome)}</strong></p>
    <iframe id="mapa-endereco" title="Google Maps do local selecionado" loading="lazy" src="${urlEmbed(atual.busca)}"></iframe>
  </section>`;
}

let mapa;
function desenharMapa(p) {
  if (mapa) { mapa.remove(); mapa = null; }
  const area = $("#mapa");
  if (!area) return;
  if (typeof L === "undefined") {
    area.textContent = "O mapa não carregou. Verifique a conexão com a internet.";
    return;
  }
  const posicoes = p.paradas.map(x => [Number(x.lat), Number(x.lon)]);
  mapa = L.map(area, { scrollWheelZoom: false });
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(mapa);
  L.polyline(posicoes, { color: "#20262e", weight: 2, dashArray: "6 8" }).addTo(mapa);
  p.paradas.forEach((x, i) => {
    const icone = L.divIcon({ className: "pino" + (x.alerta ? " pino-alerta" : ""), html: String(i + 1), iconSize: [30, 30] });
    L.marker(posicoes[i], { icon: icone, title: `Ponto ${i + 1}: ${x.nome}` }).addTo(mapa)
      .bindPopup(`<b>${i + 1}. ${esc(x.nome)}</b><br>${esc(x.cidade)}<br>${esc(x.lat)}, ${esc(x.lon)}${x.alerta ? "<br><b>" + esc(x.alerta) + "</b>" : ""}`);
  });
  mapa.fitBounds(posicoes, { padding: [30, 30] });
}

const planoAtual = () => PLANOS.find(p => location.hash === "#plano-" + p.id);

function navegar() {
  const p = planoAtual();
  $("#tela-lista").hidden = !!p;
  $("#tela-plano").hidden = !p;
  if (p) { filtro = "todas"; pontoMapa = 0; desenharPlano(p); } else desenharLista();
  window.scrollTo(0, 0);
}

// Redesenha mantendo abertos os detalhes e o foco do teclado.
function atualizar(seletorFoco) {
  const abertos = [...document.querySelectorAll("details[open]")].map(d => d.dataset.n);
  desenharPlano(planoAtual());
  abertos.forEach(n => { const d = $(`details[data-n="${n}"]`); if (d) d.open = true; });
  $(seletorFoco)?.focus({ preventScroll: true });
}

$("#busca").addEventListener("input", desenharLista);
$("#lista").addEventListener("click", e => {
  const b = e.target.closest("[data-plano]");
  if (b) location.hash = "plano-" + b.dataset.plano;
});
$("#tela-plano").addEventListener("change", e => {
  const p = planoAtual(), t = e.target;
  if (t.name === "destino") {
    salvar("destino-" + p.id, Number(t.value));
    atualizar(`input[name="destino"][value="${t.value}"]`);
  } else if (t.dataset.passagem) {
    const n = Number(t.dataset.passagem);
    const outras = ler("passagens-" + p.id, []).filter(x => x !== n);
    salvar("passagens-" + p.id, t.checked ? [...outras, n] : outras);
    atualizar(`[data-passagem="${n}"]`);
  }
});
$("#tela-plano").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.local) {
    pontoMapa = Number(b.dataset.local);
    const l = locaisDoPlano(planoAtual())[pontoMapa];
    $("#mapa-endereco").src = urlEmbed(l.busca);
    $("#nome-local").innerHTML = `<strong>${esc(l.rotulo)}: ${esc(l.nome)}</strong>`;
    document.querySelectorAll("[data-local]").forEach(x => x.setAttribute("aria-pressed", x === b));
  }
  if (b.dataset.filtro) { filtro = b.dataset.filtro; atualizar(`[data-filtro="${filtro}"]`); }
  if (b.hasAttribute("data-limpar") && confirm("Limpar todas as passagens confirmadas deste plano?")) {
    salvar("passagens-" + planoAtual().id, []);
    atualizar("[data-limpar]");
  }
});
window.addEventListener("hashchange", navegar);
if (typeof PLANOS === "undefined") {
  $("#lista").innerHTML = "<p><strong>Os planos não carregaram.</strong> Confira se o arquivo dados.js está na mesma pasta do index.html.</p>";
} else {
  navegar();
}

// Rotogramas: os PDFs ficam na pasta "rotogramas".
// Para adicionar outro, coloque o PDF na pasta e inclua uma linha nesta lista.
const ROTOGRAMAS = [
  ["São Luís a CD Belém", "rotograma-belem.pdf"],
  ["São Luís a CD Dibrasa Pindaré-Mirim - MA", "rotograma-dibrasa-pindare-mirim.pdf"],
  ["São Luís a CD Dibrasa Pinheiro - MA", "rotograma-dibrasa-pinheiro.pdf"],
  ["São Luís a CDD Imperatriz", "rotograma-imperatriz.pdf"],
  ["São Luís a CDD Marabá", "rotograma-maraba.pdf"],
  ["São Luís a CDD Natal", "rotograma-natal.pdf"],
  ["São Luís a CDD Parnaíba - PI", "rotograma-parnaiba.pdf"],
  ["São Luís a CDD Teresina", "rotograma-teresina.pdf"],
  ["São Luís a CDL Araguaína", "rotograma-araguaina.pdf"],
  ["São Luís a Fábrica Pernambuco", "rotograma-fabrica-pernambuco.pdf"],
  ["São Luís a F. Águas Claras - Estância - SE", "rotograma-aguas-claras-estancia.pdf"],
  ["São Luís a Oliveira & Oliveira (Ambev) Abaetetuba", "rotograma-abaetetuba.pdf"]
];

const janela = $("#janela-rotogramas");
$("#lista-rotogramas").innerHTML = ROTOGRAMAS.map(([nome, arquivo]) => `
  <li><a href="rotogramas/${arquivo}" download="${arquivo}" target="_blank" rel="noopener">
    <strong>${esc(nome)}</strong><span>Baixar PDF</span></a></li>`).join("");
$("#abrir-rotogramas").addEventListener("click", () => janela.showModal());
$("#fechar-rotogramas").addEventListener("click", () => janela.close());
// Fecha ao clicar fora da janela.
janela.addEventListener("click", e => { if (e.target === janela) janela.close(); });
