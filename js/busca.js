// Busca compartilhada pelo painel (Agendamentos) e pela Gestão.
// - criarFiltroBusca(texto): devolve uma função que diz se um agendamento combina
//   com TODAS as palavras digitadas (sem diferenciar maiúsculas/acentos).
//   Procura em: nome, telefone, serviço, data (dd/mm/aaaa, aaaa-mm-dd, dia da
//   semana, mês), hora, forma de pagamento, plano e valor.
// - iniciarBuscaDeslizante(raiz, aoMudar): liga o botão de lupa que desliza o campo.

const norm = (s) => String(s ?? '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase();

const DIAS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho',
  'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const PAGAMENTO = {
  digital: 'digital pix cartao',
  dinheiro: 'dinheiro',
  pendente: 'pendente',
  pendente_plano: 'pendente plano',
  plano_incluso: 'plano incluso'
};

function montarTexto(ag) {
  const partes = [ag.cliente, ag.servicoNome || ag.servico, ag.planoNome, ag.hora, ag.whatsapp];

  if (ag.data) {
    const [a, m, d] = String(ag.data).split('-');
    partes.push(ag.data, `${d}/${m}/${a}`, `${d}/${m}`, `${m}/${a}`);
    const dt = new Date(Number(a), Number(m) - 1, Number(d));
    if (!isNaN(dt)) partes.push(DIAS[dt.getDay()], MESES[dt.getMonth()]);
  }

  const forma = ag.formaPagamento || 'digital';
  partes.push(forma, PAGAMENTO[forma] || '');
  if (ag.ehPlano) partes.push('plano');
  if (ag.status === 'nao_compareceu') partes.push('nao compareceu faltou');

  const valor = Number(ag.valorFinal ?? ag.valor);
  if (!isNaN(valor)) partes.push(`r$${valor}`, `r$${valor.toFixed(2)}`, `r$${valor.toFixed(2).replace('.', ',')}`, valor.toFixed(2), valor.toFixed(2).replace('.', ','));

  return norm(partes.filter((p) => p !== undefined && p !== null).join(' | '));
}

export function criarFiltroBusca(termo) {
  const tokens = norm(termo).replace(/r\$\s+(?=\d)/g, 'r$').split(/\s+/).filter(Boolean);
  if (!tokens.length) return null;

  return (ag) => {
    if (!ag) return false;
    const texto = montarTexto(ag);
    const fone = String(ag.whatsapp || '').replace(/\D/g, '');
    return tokens.every((t) => {
      if (texto.includes(t)) return true;
      // telefone digitado com máscara: (11) 98888-7777
      if (/^[\d()+.\-]+$/.test(t)) {
        const digitos = t.replace(/\D/g, '');
        return digitos.length >= 3 && fone.includes(digitos);
      }
      return false;
    });
  };
}

export function iniciarBuscaDeslizante(raiz, aoMudar) {
  if (!raiz) return;
  const btn = raiz.querySelector('.busca-toggle');
  const campo = raiz.querySelector('input');
  const limpar = raiz.querySelector('.busca-limpar');
  let timer;

  const avisar = () => aoMudar(campo.value.trim());

  function abrir() {
    raiz.classList.add('aberta');
    btn.setAttribute('aria-expanded', 'true');
    setTimeout(() => campo.focus(), 200);
  }
  function fechar() {
    raiz.classList.remove('aberta', 'tem-texto');
    btn.setAttribute('aria-expanded', 'false');
    if (campo.value) { campo.value = ''; avisar(); }
  }

  btn.addEventListener('click', () => (raiz.classList.contains('aberta') ? fechar() : abrir()));

  campo.addEventListener('input', () => {
    raiz.classList.toggle('tem-texto', campo.value !== '');
    clearTimeout(timer);
    timer = setTimeout(avisar, 200);
  });
  campo.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') fechar();
    if (e.key === 'Enter') { e.preventDefault(); clearTimeout(timer); avisar(); }
  });
  limpar.addEventListener('click', () => {
    campo.value = '';
    raiz.classList.remove('tem-texto');
    avisar();
    campo.focus();
  });
}
