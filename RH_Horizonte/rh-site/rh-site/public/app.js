/* ============ Configuração ============ */
const AUTH_KEY = "rh_admin_token";
const API_BASE = String(window.RH_API_BASE || "").trim().replace(/\/+$/, "");

/* Campos de cada registro (mesmos nomes do banco e da API):
   matricula, nome, inicio_Ferias, Fim_Ferias, operacao */

/* ============ Estado ============ */
let dados = []; // lista completa (só carregada no painel admin)
let previewAtual = [];

/* ============ Helpers ============ */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const normMat = (s) => String(s == null ? "" : s).replace(/\D/g, "").replace(/^0+/, "");
const vazio = (v) => (v ? esc(v) : "—");

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("show"), 2600);
}

/* Chamada à API. Com admin:true envia o token da sessão. */
async function api(url, { method = "GET", body, admin = false } = {}) {
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (admin) {
    const token = sessionStorage.getItem(AUTH_KEY) || "";
    if (token) headers["Authorization"] = "Bearer " + token;
  }
  const resp = await fetch(API_BASE + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let json = null;
  try { json = await resp.json(); } catch (e) {}
  if (admin && resp.status === 401) bloquearPainel(true);
  return { ok: resp.ok, status: resp.status, data: json };
}

function parseData(str) {
  if (str == null || str === "") return null;
  const s = String(str).trim();
  const partes = s.split("/");
  if (partes.length !== 3) return null;
  const [d, m, y] = partes.map(Number);
  if (!d || !m || !y) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt;
}
function fmtData(dt) {
  const p = (n) => String(n).padStart(2, "0");
  return `${p(dt.getUTCDate())}/${p(dt.getUTCMonth() + 1)}/${dt.getUTCFullYear()}`;
}

/* Converte qualquer data vinda da API (dd/mm/aaaa, aaaa-mm-dd, ISO do Mongo) para dd/mm/aaaa */
function dataBR(v) {
  if (v == null || v === "") return "";
  const s = String(v).trim();
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) {
    const [d, m, y] = s.split("/");
    return `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${y}`;
  }
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  return s;
}

/* Garante os 5 campos como texto, mesmo que a API mande embrulhado, com outro nome ou com data em ISO. */
function normalizarRegistro(raw) {
  let o = raw;
  if (o && typeof o === "object" && !Array.isArray(o)) {
    o = o.registro || o.record || o.item || o.data || o;
  }
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;

  const mapa = {};
  Object.keys(o).forEach((k) => { mapa[k.toLowerCase().replace(/[^a-z0-9]/g, "")] = o[k]; });
  const get = (...nomes) => {
    for (const n of nomes) {
      const v = mapa[n];
      if (v != null && v !== "") return String(v);
    }
    return "";
  };

  return {
    matricula: get("matricula", "mat"),
    nome: get("nome", "name", "colaborador"),
    inicio_Ferias: dataBR(get("inicioferias", "datainicio", "inicio", "dataoriginal", "datainicial")),
    Fim_Ferias: dataBR(get("fimferias", "datafim", "fim", "novadata", "datafinal")),
    operacao: get("operacao", "status", "situacao")
  };
}

function iniciais(nome) {
  const p = String(nome || "").trim().split(/\s+/).filter(Boolean);
  if (!p.length) return "?";
  return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}
function badgeClass(operacao) {
  const s = String(operacao || "").toLowerCase();
  if (s.includes("empurr")) return "push";
  if (s.includes("ok") || s.includes("conclu") || s.includes("aprov")) return "ok";
  if (s.includes("cancel") || s.includes("neg")) return "bad";
  return "";
}

/* ============ Menu / navegação ============ */
function mostrarView(nome) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  $("view-" + nome).classList.add("active");
  document.querySelectorAll(".menu-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === nome));
}
const adminLiberado = () => !!sessionStorage.getItem(AUTH_KEY);
function atualizarCadeado() { $("lockIcon").textContent = adminLiberado() ? "🔓" : "🔒"; }

function bloquearPainel(expirou) {
  sessionStorage.removeItem(AUTH_KEY);
  atualizarCadeado();
  mostrarView("consulta");
  toast(expirou ? "Sessão expirada. Desbloqueie de novo." : "Painel bloqueado");
}

document.querySelectorAll(".menu-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const v = btn.dataset.view;
    if (v === "admin" && !adminLiberado()) { abrirModal(); return; }
    mostrarView(v);
    if (v === "admin") carregarLista();
  });
});

/* Modal de senha */
function abrirModal() {
  $("modal").classList.remove("hidden");
  $("erroSenha").classList.add("hidden");
  $("inputSenha").value = "";
  setTimeout(() => $("inputSenha").focus(), 50);
}
function fecharModal() { $("modal").classList.add("hidden"); }
$("btnCancelarSenha").addEventListener("click", fecharModal);
$("modal").addEventListener("click", (e) => { if (e.target === $("modal")) fecharModal(); });
$("formSenha").addEventListener("submit", async (e) => {
  e.preventDefault();
  const senha = $("inputSenha").value.trim();
  if (!senha) {
    $("erroSenha").textContent = "Informe a senha.";
    $("erroSenha").classList.remove("hidden");
    $("inputSenha").focus();
    return;
  }
  let r;
  try {
    r = await api("/api/admin/login", { method: "POST", body: { senha } });
  } catch (err) {
    $("erroSenha").textContent = "Sem conexão com o servidor.";
    $("erroSenha").classList.remove("hidden");
    return;
  }
  if (r.ok) {
    if (!r.data || !r.data.token) {
      $("erroSenha").textContent = "Resposta inválida do servidor.";
      $("erroSenha").classList.remove("hidden");
      return;
    }
    sessionStorage.setItem(AUTH_KEY, r.data.token);
    atualizarCadeado();
    fecharModal();
    mostrarView("admin");
    carregarLista();
    toast("Painel desbloqueado");
  } else {
    const msg = r.status === 429 ? "Muitas tentativas. Aguarde alguns minutos." : "Senha incorreta.";
    $("erroSenha").textContent = msg;
    $("erroSenha").classList.remove("hidden");
    $("inputSenha").select();
  }
});
$("btnSair").addEventListener("click", async () => {
  try {
    await api("/api/admin/logout", { method: "POST", admin: true });
  } catch (e) {}
  bloquearPainel(false);
});

/* ============ Consulta ============ */
$("formBusca").addEventListener("submit", async (e) => {
  e.preventDefault();
  const mat = normMat($("inputMatricula").value);
  const box = $("resultado");
  if (!mat) {
    box.innerHTML = `<div class="empty"><div class="icon">⚠️</div><strong>Matrícula inválida</strong>Digite apenas números.</div>`;
    return;
  }

  box.innerHTML = `<div class="empty"><div class="icon">⏳</div>Consultando...</div>`;
  let r;
  try {
    r = await api("/api/registros/" + encodeURIComponent(mat));
  } catch (err) {
    box.innerHTML = `<div class="empty"><div class="icon">⚠️</div><strong>Sem conexão com o servidor</strong>Tente novamente em instantes.</div>`;
    return;
  }

  if (r.status === 404) {
    box.innerHTML = `
      <div class="empty">
        <div class="icon">🔎</div>
        <strong>Matrícula não encontrada</strong>
        Verifique o número digitado e tente novamente.
      </div>`;
    return;
  }
  if (!r.ok) {
    box.innerHTML = `<div class="empty"><div class="icon">⚠️</div><strong>Erro na consulta</strong>Tente novamente em instantes.</div>`;
    return;
  }

  const reg = normalizarRegistro(r.data);
  if (!reg || (!reg.nome && !reg.inicio_Ferias && !reg.Fim_Ferias)) {
    console.error("Resposta inesperada da API:", r.data);
    box.innerHTML = `<div class="empty"><div class="icon">⚠️</div><strong>Dados do registro incompletos</strong>O servidor respondeu, mas sem os campos esperados.</div>`;
    return;
  }
  if (!reg.matricula) reg.matricula = mat;

  box.innerHTML = `
    <div class="result">
      <div class="result-head">
        <div class="who">
          <div class="avatar">${esc(iniciais(reg.nome))}</div>
          <div><h2>${vazio(reg.nome)}</h2><small>Matrícula ${esc(reg.matricula)}</small></div>
        </div>
        <span class="badge ${badgeClass(reg.operacao)}">${vazio(reg.operacao)}</span>
      </div>

      <div class="timeline">
        <div class="date-box"><small>Início das férias</small><strong>${vazio(reg.inicio_Ferias)}</strong></div>
        <div class="arrow"><b>➜</b>até</div>
        <div class="date-box new"><small>Fim das férias</small><strong>${vazio(reg.Fim_Ferias)}</strong></div>
      </div>

      <div class="table-wrap">
        <table>
          <thead><tr><th>Matrícula</th><th>Nome</th><th>Início das férias</th><th>Fim das férias</th><th>Operação</th></tr></thead>
          <tbody><tr>
            <td class="mono">${esc(reg.matricula)}</td>
            <td>${vazio(reg.nome)}</td>
            <td>${vazio(reg.inicio_Ferias)}</td>
            <td>${vazio(reg.Fim_Ferias)}</td>
            <td><span class="badge ${badgeClass(reg.operacao)}">${vazio(reg.operacao)}</span></td>
          </tr></tbody>
        </table>
      </div>
    </div>`;
});

/* ============ Formatador (Admin) ============ */
const RE_LINHA = /^\s*(\d+)\s+(.+?)\s+(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d{1,2}\/\d{1,2}\/\d{4})\s+(.+?)\s*$/;

function formatarTexto(texto) {
  return texto.split(/\r?\n/).filter((l) => l.trim()).map((linha, i) => {
    const m = linha.match(RE_LINHA);
    if (!m) return { ok: false, n: i + 1, erro: "Formato não reconhecido", original: linha };
    const d1 = parseData(m[3]), d2 = parseData(m[4]);
    if (!d1 || !d2) return { ok: false, n: i + 1, erro: "Data inválida", original: linha };
    return {
      ok: true,
      n: i + 1,
      obj: {
        matricula: m[1],
        nome: m[2].replace(/\s+/g, " ").trim().toUpperCase(),
        inicio_Ferias: fmtData(d1),
        Fim_Ferias: fmtData(d2),
        operacao: m[5].replace(/\s+/g, " ").trim()
      }
    };
  });
}

$("btnFormatar").addEventListener("click", () => {
  const texto = $("entrada").value;
  if (!texto.trim()) { toast("Cole algumas linhas primeiro"); return; }
  previewAtual = formatarTexto(texto);
  renderPreview();
});

function renderPreview() {
  const ok = previewAtual.filter((p) => p.ok);
  const bad = previewAtual.length - ok.length;
  const jaExiste = (o) => dados.some((d) => normMat(d.matricula) === normMat(o.matricula));
  const existentes = ok.filter((p) => jaExiste(p.obj)).length;

  $("previewBox").classList.remove("hidden");
  $("statPreview").textContent = previewAtual.length;
  $("previewResumo").innerHTML = `
    <span class="badge ok">${ok.length} válidas</span>
    ${bad ? `<span class="badge bad">${bad} com erro</span>` : ""}
    ${existentes ? `<span class="badge push">${existentes} já existem (serão atualizadas)</span>` : ""}`;

  $("previewBody").innerHTML = previewAtual.map((p) => {
    if (!p.ok) {
      return `<tr class="invalid"><td colspan="5" class="mono">${esc(p.original)}</td><td><span class="badge bad">${esc(p.erro)} (linha ${p.n})</span></td></tr>`;
    }
    const o = p.obj;
    const ja = jaExiste(o);
    return `<tr>
      <td class="mono">${esc(o.matricula)}</td><td>${esc(o.nome)}</td>
      <td>${esc(o.inicio_Ferias)}</td><td>${esc(o.Fim_Ferias)}</td>
      <td><span class="badge ${badgeClass(o.operacao)}">${esc(o.operacao)}</span></td>
      <td><span class="badge ${ja ? "push" : "ok"}">${ja ? "Atualizar" : "Novo"}</span></td>
    </tr>`;
  }).join("");
}

$("btnAdicionar").addEventListener("click", async () => {
  const ok = previewAtual.filter((p) => p.ok).map((p) => p.obj);
  if (!ok.length) { toast("Nenhuma linha válida para adicionar"); return; }

  const btn = $("btnAdicionar");
  btn.disabled = true;
  btn.textContent = "Salvando...";
  try {
    const r = await api("/api/registros", { method: "POST", admin: true, body: { registros: ok } });
    if (!r.ok) { if (r.status !== 401) toast((r.data && r.data.erro) || "Erro ao salvar"); return; }
    $("entrada").value = "";
    previewAtual = [];
    $("previewBox").classList.add("hidden");
    $("statPreview").textContent = 0;
    await carregarLista();
    toast(`${r.data.adicionados} adicionado(s), ${r.data.atualizados} atualizado(s)`);
  } catch (e) {
    toast("Sem conexão com o servidor");
  } finally {
    btn.disabled = false;
    btn.textContent = "Adicionar à lista";
  }
});

$("btnLimparEntrada").addEventListener("click", () => {
  $("entrada").value = "";
  previewAtual = [];
  $("previewBox").classList.add("hidden");
  $("statPreview").textContent = 0;
});
$("btnExemplo").addEventListener("click", () => {
  $("entrada").value =
    "801655\tADAO ROBERTO ALVES GALVAO\t01/01/2027\t01/02/2027\tEmpurrada\n" +
    "801700\tMARIA DAS GRACAS SOUZA\t15/01/2027\t15/03/2027\tEmpurrada";
});

/* ============ Lista cadastrada (vem do banco) ============ */
async function carregarLista() {
  try {
    const r = await api("/api/registros", { admin: true });
    const lista = Array.isArray(r.data) ? r.data : (r.data && (r.data.registros || r.data.data || r.data.items));
    if (r.ok && Array.isArray(lista)) {
      dados = lista.map(normalizarRegistro).filter(Boolean);
      renderAdmin();
    } else if (r.status !== 401) {
      toast("Não foi possível carregar a lista");
    }
  } catch (e) {
    toast("Sem conexão com o servidor");
  }
}

function renderAdmin() {
  $("statTotal").textContent = dados.length;
  $("statEmpurradas").textContent = dados.filter((d) => d.operacao.toLowerCase().includes("empurr")).length;

  const f = $("filtroLista").value.trim().toLowerCase();
  const lista = dados.filter((d) => !f || d.matricula.includes(f) || d.nome.toLowerCase().includes(f));

  $("listaBody").innerHTML = lista.length
    ? lista.map((d) => `<tr>
        <td class="mono">${esc(d.matricula)}</td><td>${vazio(d.nome)}</td>
        <td>${vazio(d.inicio_Ferias)}</td><td>${vazio(d.Fim_Ferias)}</td>
        <td><span class="badge ${badgeClass(d.operacao)}">${vazio(d.operacao)}</span></td>
        <td><button class="btn danger small" data-del="${esc(d.matricula)}">Remover</button></td>
      </tr>`).join("")
    : `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:24px">Nenhum registro encontrado.</td></tr>`;
}
$("filtroLista").addEventListener("input", renderAdmin);
$("listaBody").addEventListener("click", async (e) => {
  const mat = e.target.dataset && e.target.dataset.del;
  if (!mat) return;
  if (!confirm(`Remover a matrícula ${mat}?`)) return;
  try {
    const r = await api("/api/registros/" + encodeURIComponent(mat), { method: "DELETE", admin: true });
    if (!r.ok) { if (r.status !== 401) toast("Erro ao remover"); return; }
    await carregarLista();
    toast("Registro removido");
  } catch (err) {
    toast("Sem conexão com o servidor");
  }
});

$("btnAtualizar").addEventListener("click", async () => { await carregarLista(); toast("Lista atualizada"); });
$("btnCopiar").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(JSON.stringify(dados, null, 2));
    toast("JSON copiado");
  } catch (e) { toast("Não foi possível copiar"); }
});

/* ============ Init ============ */
atualizarCadeado();