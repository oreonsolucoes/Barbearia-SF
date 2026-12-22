import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";
import { getDatabase, ref, onValue, update } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-database.js";
// ADICIONE ESTA IMPORTAÇÃO:
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";
import { criarFiltroBusca, iniciarBuscaDeslizante } from "./busca.js";

const firebaseConfig = {
apiKey: "AIzaSyC1mkw9lTCa1khBcTNBHf4nC_MkC9lECIk",
authDomain: "barbearia-sf1-0.firebaseapp.com",
databaseURL: "https://barbearia-sf1-0-default-rtdb.firebaseio.com",
projectId: "barbearia-sf1-0",
storageBucket: "barbearia-sf1-0.firebasestorage.app",
messagingSenderId: "638200163686",
appId: "1:638200163686:web:d6e615289d181b9da62ca7"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app); // Inicializa a autenticação

// --- PROTEÇÃO DE ROTA ---
onAuthStateChanged(auth, (user) => {
    if (!user) {
        window.location.href = "login.html";
    } else {
        // Se o usuário estiver logado, mostramos o conteúdo
        // Certifique-se de que o <body> do gestao.html tenha id="gestao-body"
        const body = document.getElementById('gestao-body');
        if (body) body.style.display = 'block';
        console.log("Acesso à gestão autorizado:", user.email);
    }
});

// --- ELEMENTOS ---
const inputInicio = document.getElementById('filtro-inicio');
const inputFim = document.getElementById('filtro-fim');
const btnFiltrar = document.getElementById('btn-filtrar');
const btnLimpar = document.getElementById('btn-limpar');
const listaHistorico = document.getElementById('lista-historico');
const resumoFin = document.getElementById('resumo-financeiro');
const opcoesPagamento = document.querySelectorAll('.custom-option');
const campoBusca = document.getElementById('pesquisa-gestao');

// --- LÓGICA DE SELEÇÃO DO DROPDOWN CUSTOMIZADO ---
opcoesPagamento.forEach(opcao => {
    opcao.onclick = () => {
        // Remove a classe selected de todas e adiciona na clicada
        opcoesPagamento.forEach(opt => opt.classList.remove('selected'));
        opcao.classList.add('selected');

        // GATILHO AUTOMÁTICO:
        // Se houver datas preenchidas, filtra automaticamente ao mudar o método
        if ((inputInicio.value && inputFim.value) || (campoBusca && campoBusca.value.trim())) {
            consultar(true);
        } else {
            // Caso não tenha data, apenas avisa visualmente (opcional)
            console.log("Selecione as datas para filtrar por este método.");
        }
    };
});

function abrirModalPagamento(idAgendamento, nomeCliente) {
    const modal = document.getElementById('modal-confirmar-pagamento');
    const txtNome = document.getElementById('nome-cliente-confirm');
    const btnDigital = document.getElementById('btn-pago-digital');
    const btnDinheiro = document.getElementById('btn-pago-dinheiro');
    const btnCancelar = document.getElementById('btn-cancelar-pagamento');

    txtNome.innerText = nomeCliente;
    modal.style.display = 'flex';

    // Função para atualizar no Firebase
    const atualizarStatus = (novoStatus) => {
        update(ref(db, `agendamentos/${idAgendamento}`), {
            formaPagamento: novoStatus
        }).then(() => {
            modal.style.display = 'none';
            btnFiltrar.click(); // Recarrega o filtro automaticamente para sumir o botão
        });
    };

    btnDigital.onclick = () => atualizarStatus('digital');
    btnDinheiro.onclick = () => atualizarStatus('dinheiro');
    btnCancelar.onclick = () => modal.style.display = 'none';
}

// --- LÓGICA DE FILTRAGEM UNIFICADA ---
// Período + método de pagamento + busca (nome, telefone, data, serviço...).
// Sem datas, a busca varre TODO o banco; com datas, busca dentro do período.
// Os dados vêm de uma assinatura única do Firebase (cache), assim digitar na busca
// não baixa o banco inteiro a cada tecla.
let cacheAg = null;
let cacheServ = null;
let assinou = false;
let consultaAtiva = false;

function assinarDados() {
    if (assinou) return;
    assinou = true;
    onValue(ref(db, "agendamentos"), (snap) => { cacheAg = snap.val() || {}; redesenhar(); },
        () => { assinou = false; });
    onValue(ref(db, "servicos"), (snap) => { cacheServ = snap.val() || {}; redesenhar(); },
        () => { assinou = false; });
}

function redesenhar() {
    if (consultaAtiva && cacheAg && cacheServ) renderizarConsulta();
}

function estadoInicial() {
    consultaAtiva = false;
    resumoFin.style.display = 'none';
    listaHistorico.innerHTML = "<p style='text-align:center; opacity:0.5; padding: 40px;'>Selecione o período e o método para buscar os dados.</p>";
}

// silencioso = disparado pela busca (não exibe alerta se faltar data)
function consultar(silencioso) {
    const termo = campoBusca ? campoBusca.value.trim() : '';
    if ((!inputInicio.value || !inputFim.value) && !termo) {
        if (silencioso) return estadoInicial();
        return alert("Por favor, selecione as datas de início e fim.");
    }
    consultaAtiva = true;
    assinarDados();
    if (cacheAg && cacheServ) renderizarConsulta();
    else listaHistorico.innerHTML = "<p style='text-align:center; opacity:0.6; padding: 30px;'>Carregando…</p>";
}

function renderizarConsulta() {
    const inicio = inputInicio.value;
    const fim = inputFim.value;
    const temPeriodo = !!(inicio && fim);
    const termo = campoBusca ? campoBusca.value.trim() : '';
    const filtroBusca = criarFiltroBusca(termo);

    const opcaoSelecionada = document.querySelector('.custom-option.selected');
    const metodo = opcaoSelecionada ? opcaoSelecionada.getAttribute('data-value') : 'todos';

    const agendamentos = cacheAg;
    const servicos = cacheServ;

    let somaTotal = 0;
    let contador = 0;
    let htmlCards = "";

    // 1. Transformamos em array mantendo o ID original do Firebase
    const listaParaFiltrar = Object.entries(agendamentos)
        .filter(([, dados]) => dados && typeof dados === 'object')
        .map(([id, dados]) => ({ id, ...dados }));

    // 2. Filtramos por data, método e busca
    const filtrados = listaParaFiltrar.filter(ag => {
        if (!ag.data || !ag.hora) return false;
        const passData = !temPeriodo || (ag.data >= inicio && ag.data <= fim);
        const passMetodo = (metodo === 'todos') || (ag.formaPagamento === metodo);
        const naoEhBloqueio = ag.servicoId !== "bloqueio";
        const passBusca = !filtroBusca || filtroBusca(ag);
        return passData && passMetodo && naoEhBloqueio && passBusca;
    }).sort((a, b) => a.data.localeCompare(b.data) || a.hora.localeCompare(b.hora));

    filtrados.forEach(ag => {
        // Busca o preço comparando nomes sem espaços extras e em minúsculo
        const nomeServico = ag.servicoNome || ag.servico || "";
        const sInfo = Object.values(servicos).find(s =>
            s.nome.trim().toLowerCase() === nomeServico.trim().toLowerCase()
        );

        let precoVal = 0;
        if (ag.valorFinal !== undefined && ag.valorFinal !== null) {
            precoVal = typeof ag.valorFinal === 'number'
                ? ag.valorFinal
                : parseFloat(ag.valorFinal);
        }
        // Caso não tenha valorFinal, usa preço do serviço padrão
        else if (sInfo) {
            precoVal = typeof sInfo.preco === 'number'
                ? sInfo.preco
                : parseFloat(sInfo.preco);
        }

        somaTotal += precoVal;
        contador++;

        const dataBR = ag.data.split('-').reverse().join('/');

        // Cores dinâmicas
        let badgeColor = "#ffca28"; // Dinheiro/Outros
        if (ag.formaPagamento === 'pendente') badgeColor = "#ff4444"; // Vermelho
        if (ag.formaPagamento === 'digital') badgeColor = "#4db8ff";  // Azul

        // Lógica do Botão de Confirmação (Cereja do bolo 🍒)
        const botaoConfirmar = ag.formaPagamento === 'pendente'
            ? `<button onclick="window.confirmarPagamento('${ag.id}', '${ag.cliente}')" 
                style="background:#2ecc71; border:none; color:white; padding:6px 10px; border-radius:4px; cursor:pointer; font-size:11px; margin-top:8px; font-weight:bold; display:block;">
                ✔️ Confirmar Recebimento
               </button>`
            : '';

        htmlCards += `
            <div class="admin-card" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; padding: 15px; background: rgba(255,255,255,0.05); border-radius: 8px; border-left: 4px solid ${badgeColor};">
                <div>
                    <strong>${ag.cliente}</strong> 
                    <span style="font-size: 10px; background: #222; color: ${badgeColor}; padding: 2px 6px; border-radius: 4px; border: 1px solid #444; margin-left: 8px; text-transform: uppercase; font-weight:bold;">
                        ${ag.formaPagamento || 'N/D'}
                    </span><br>
                    <small style="opacity:0.8;">${dataBR} - ${ag.hora} | ${nomeServico}</small>
                    ${botaoConfirmar}
                </div>
                <div style="text-align: right;">
                    <span style="color: #2ecc71; font-weight: bold; font-size: 1.1rem;">R$ ${precoVal.toFixed(2)}</span>
                </div>
            </div>`;
    });

    resumoFin.style.display = 'flex';
    resumoFin.dataset.modo = termo ? 'busca' : 'periodo';
    document.getElementById('total-valor').innerText = `R$ ${somaTotal.toFixed(2)}`;
    document.getElementById('total-servicos').innerText = termo
        ? `${contador} ${contador === 1 ? 'registro encontrado' : 'registros encontrados'}${temPeriodo ? ' no período' : ' em todas as datas'}`
        : `${contador} atendimentos no período`;

    listaHistorico.innerHTML = htmlCards || "<p style='text-align:center; padding: 20px; opacity:0.6;'>Nenhum registro encontrado.</p>";
}

btnFiltrar.onclick = () => consultar(false);

iniciarBuscaDeslizante(document.getElementById('busca-gestao'), () => consultar(true));

// --- LIMPAR TUDO ---
btnLimpar.onclick = () => {
    inputInicio.value = "";
    inputFim.value = "";
    if (campoBusca) {
        campoBusca.value = "";
        document.getElementById('busca-gestao').classList.remove('tem-texto');
    }
    estadoInicial();

    // Reseta o dropdown para 'todos'
    opcoesPagamento.forEach(opt => opt.classList.remove('selected'));
    const optTodos = document.querySelector('.custom-option[data-value="todos"]');
    if (optTodos) optTodos.classList.add('selected');
};

inputInicio.onchange = () => { if (inputFim.value) consultar(true); };
inputFim.onchange = () => { if (inputInicio.value) consultar(true); };

window.confirmarPagamento = abrirModalPagamento;




