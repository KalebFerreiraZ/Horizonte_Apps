/* =====================================================
   CONFIGURAÇÃO: edite somente esta parte
   ===================================================== */

// SISTEMAS: para ativar um exemplo, cole o link em "url".
// url vazio = aparece como "Em breve".
const SISTEMAS = [
 {nome:"DAP / Pagamentos", desc:"Consulte suas RVs e diárias.", icone:"🧾", cat:"Financeiro", url:"https://finnaly-mannage-app.vercel.app", destaque:true},
 {nome:"Operação", desc:"Acompanhe a Posição e a Rota de Viagems", icone:"📍", cat:"Operação", url:"https://horizonte-planodeviagem.vercel.app",destaque:true},
 {nome:"Segurança", desc:"Abra e consulte seu provedor", icone:"🦺", cat:"Operação", url:"https://finnaly-mannage-app.vercel.app/seguranca",destaque:true},
 {nome:"Canhotos e Comprovantes", desc:"Envie e localize comprovantes de entrega.", icone:"📸", cat:"Operação", url:""},
 {nome:"Frota", desc:"Registre a vistoria do veículo e manutenções.", icone:"🔧", cat:"Frota", url:"https://finnaly-mannage-app.vercel.app/frota", destaque:true},
 {nome:"Abastecimento", desc:"consulte a sua media", icone:"⛽", cat:"Frota", url:"https://finnaly-mannage-app.vercel.app/consumos",destaque:true},
 {nome:"RH / gente", desc:"Holerites, férias e documentos.", icone:"👷", cat:"RH", url:"https://rh-consultor.onrender.com",destaque:true},
 {nome:"Suporte e Chamados", desc:"Peça ajuda ou reporte um problema.", icone:"🎧", cat:"Suporte", url:""}
];

// FOTOS: coloque os arquivos numa pasta "img" ao lado deste HTML
// e preencha, ex.: src:"img/frota.jpg". Vazio = mostra a ilustração.
const FOTO_CAPA = ""; // foto de fundo do topo, ex.: "img/capa.jpg"
const FOTOS = [
 {src:"", legenda:"Nossa frota", icone:"🚚"},
 {src:"", legenda:"Armazém", icone:"🏭"},
 {src:"", legenda:"Nossa equipe", icone:"🦺"}
];

/* ============ daqui para baixo não precisa mexer ============ */
const $ = id => document.getElementById(id);
let categoria = "Todos";
const limpar = t => t.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();

function desenhar(){
 const termo = limpar($("busca").value.trim());
 const lista = SISTEMAS.filter(s => (categoria==="Todos" || s.cat===categoria) && limpar(s.nome+" "+s.desc).includes(termo));
 $("grade").innerHTML = "";
 lista.forEach(s => {
  const el = document.createElement(s.url ? "a" : "button");
  el.className = "card" + (s.url ? "" : " breve") + (s.destaque ? " destaque" : "");
  if(s.url){ el.href=s.url; el.target="_blank"; el.rel="noopener noreferrer"; }
  else { el.type="button"; el.style.cssText="border:0;font:inherit;cursor:pointer"; el.onclick=()=>avisar(s.nome+" estará disponível em breve."); }
  el.innerHTML = `<div class="topo"><span class="icone">${s.icone}</span><span class="selo">${s.url?"● Disponível":"Em breve"}</span></div>
   <div class="corpo"><h3>${s.nome}</h3><p>${s.desc}</p></div>
   <div class="acao"><span>${s.url?"Acessar sistema":"Aguarde"}</span><span>→</span></div>`;
  $("grade").appendChild(el);
 });
 $("vazio").style.display = lista.length ? "none" : "block";
}

["Todos", ...new Set(SISTEMAS.map(s=>s.cat))].forEach(c => {
 const b = document.createElement("button");
 b.textContent = c;
 if(c===categoria) b.className="ativo";
 b.onclick = () => { categoria=c; document.querySelectorAll(".filtros button").forEach(x=>x.classList.toggle("ativo",x===b)); desenhar(); };
 $("filtros").appendChild(b);
});
$("busca").oninput = desenhar;

let tempo;
function avisar(msg){ $("aviso").textContent=msg; $("aviso").classList.add("ver"); clearTimeout(tempo); tempo=setTimeout(()=>$("aviso").classList.remove("ver"),2800); }

$("galeria").innerHTML = FOTOS.map(f => `<figure class="foto"><span>${f.icone}</span>${f.src?`<img src="${f.src}" alt="${f.legenda}" onerror="this.remove()">`:""}<figcaption>${f.legenda}</figcaption></figure>`).join("");
if(FOTO_CAPA) $("hero").style.backgroundImage = `linear-gradient(rgba(7,21,43,.75),rgba(7,21,43,.45)),url("${FOTO_CAPA}")`;

$("rodas").innerHTML = [48,100,245,335,395].map(x=>`<g transform="translate(${x} 122)"><g class="roda"><circle r="23" fill="#0b0e14"/><circle r="11" fill="#aeb8c8"/><path d="M-10 0H10M0-10V10" stroke="#39445a" stroke-width="3"/></g></g>`).join("");

$("menu").onclick = () => $("menu").setAttribute("aria-expanded", $("nav").classList.toggle("aberto"));
$("nav").onclick = () => { $("nav").classList.remove("aberto"); $("menu").setAttribute("aria-expanded",false); };
$("ano").textContent = new Date().getFullYear();
desenhar();
