/* ============ Configuração ============ */
const AUTH_KEY = "rh_admin_token";
const API_BASE = String(window.RH_API_BASE || "").trim().replace(/\/+$/, "");

/* ============ Estado ============ */
let dados = []; // lista completa (só carregada no painel admin)
let previewAtual = [];

/* ============ Helpers ============ */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const normMat = (s) => String(s).replace(/\D/g, "").replace(/^0+/, "");

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("show"), 2600);
}

/* Chamada à API. Com admin:true envia a senha validada no cabeçalho. */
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
  const [d, m, y] = str.split("/").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt;
}
function fmtData(dt) {
  const p = (n) => String(n).padStart(2, "0");
  return `${p(dt.getUTCDate())}/${p(dt.getUTCMonth() + 1)}/${dt.getUTCFullYear()}`;
}
function iniciais(nome) {
  const p = nome.trim().split(/\s+/);
  return ((p[0] || "")[0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}
function badgeClass(status) {
  const s = status.toLowerCase();
  if (s.includes("empurr")) return "push";
  if (s.includes("ok") || s.includes("conclu") || s.includes("aprov")) return "ok";
  if (s.includes("cancel") || s.includes("neg")) return "bad";
  return "";
}
function diasEntre(a, b) {
  const da = parseData(a), db = parseData(b);
  if (!da || !db) return null;
  return Math.round((db - da) / 86400000);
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
      $("erroSenha").textContent = "Resposta invalida do servidor.";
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

  const reg = r.data;
  const dias = diasEntre(reg.dataOriginal, reg.novaData);
  const diasTxt = dias === null ? "" : (dias >= 0 ? `+${dias} dias` : `${dias} dias`);

  box.innerHTML = `
    <div class="result">
      <div class="result-head">
        <div class="who">
          <div class="avatar">${esc(iniciais(reg.nome))}</div>
          <div><h2>${esc(reg.nome)}</h2><small>Matrícula ${esc(reg.matricula)}</small></div>
        </div>
        <span class="badge ${badgeClass(reg.status)}">${esc(reg.status)}</span>
      </div>

      <div class="timeline">
        <div class="date-box"><small>Data original</small><strong>${esc(reg.dataOriginal)}</strong></div>
        <div class="arrow"><b>➜</b>${esc(diasTxt)}</div>
        <div class="date-box new"><small>Nova data</small><strong>${esc(reg.novaData)}</strong></div>
      </div>

      <div class="table-wrap">
        <table>
          <thead><tr><th>Matrícula</th><th>Nome</th><th>Data original</th><th>Nova data</th><th>Status</th></tr></thead>
          <tbody><tr>
            <td class="mono">${esc(reg.matricula)}</td>
            <td>${esc(reg.nome)}</td>
            <td>${esc(reg.dataOriginal)}</td>
            <td>${esc(reg.novaData)}</td>
            <td><span class="badge ${badgeClass(reg.status)}">${esc(reg.status)}</span></td>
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
        dataOriginal: fmtData(d1),
        novaData: fmtData(d2),
        status: m[5].replace(/\s+/g, " ").trim()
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
  const existentes = ok.filter((p) => dados.some((d) => normMat(d.matricula) === normMat(p.obj.matricula))).length;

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
    const ja = dados.some((d) => normMat(d.matricula) === normMat(o.matricula));
    return `<tr>
      <td class="mono">${esc(o.matricula)}</td><td>${esc(o.nome)}</td>
      <td>${esc(o.dataOriginal)}</td><td>${esc(o.novaData)}</td>
      <td><span class="badge ${badgeClass(o.status)}">${esc(o.status)}</span></td>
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
    if (r.ok && Array.isArray(r.data)) {
      dados = r.data;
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
  $("statEmpurradas").textContent = dados.filter((d) => d.status.toLowerCase().includes("empurr")).length;

  const f = $("filtroLista").value.trim().toLowerCase();
  const lista = dados.filter((d) => !f || d.matricula.includes(f) || d.nome.toLowerCase().includes(f));

  $("listaBody").innerHTML = lista.length
    ? lista.map((d) => `<tr>
        <td class="mono">${esc(d.matricula)}</td><td>${esc(d.nome)}</td>
        <td>${esc(d.dataOriginal)}</td><td>${esc(d.novaData)}</td>
        <td><span class="badge ${badgeClass(d.status)}">${esc(d.status)}</span></td>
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
