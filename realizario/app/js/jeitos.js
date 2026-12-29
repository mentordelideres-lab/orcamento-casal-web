// Cada área da vida pede um tipo de meta. Aqui moram os jeitos de medir e as metas prontas.
// kind: steps (passos), number (número), freq (vezes por semana ou mês), list (itens com três estados),
//       people (pessoas e ritmo), debts (dívidas), cap (limite de gasto por categoria).
const N = null;
export const ASK = {
  saude: { h: 'O que o seu corpo está pedindo?', title: 'Ex.: correr 5 km sem parar', why: 'Ex.: ter fôlego para brincar com meus filhos', ob: 'chover na hora do treino', plan: 'faço 15 minutos em casa' },
  trabalho: { h: 'O que você quer ter construído até dezembro?', title: 'Ex.: lançar meu portfólio', why: 'Ex.: escolher os projetos em que eu trabalho', ob: 'a semana encher de urgências', plan: 'protejo uma hora na sexta de manhã' },
  dinheiro: { h: 'O que o dinheiro precisa resolver neste ano?', title: 'Ex.: ter seis meses de reserva', why: 'Ex.: parar de perder o sono no fim do mês', ob: 'aparecer um gasto inesperado', plan: 'guardo metade e volto ao normal no mês seguinte' },
  relacoes: { h: 'Quem você quer ter mais perto?', title: 'Ex.: ver meus pais todo mês', why: 'Ex.: são eles que ficam', ob: 'a gente não conseguir se encontrar', plan: 'faço uma chamada de vídeo no mesmo dia' },
  aprender: { h: 'O que você quer saber que ainda não sabe?', title: 'Ex.: ler 12 livros', why: 'Ex.: conversar em inglês sem medo', ob: 'eu chegar sem cabeça para estudar', plan: 'leio só uma página' },
  casa: { h: 'O que faria você gostar mais de voltar para casa?', title: 'Ex.: organizar um cômodo por mês', why: 'Ex.: respirar melhor quando abro a porta', ob: 'o fim de semana ficar cheio', plan: 'arrumo uma gaveta só' },
  lazer: { h: 'O que você vem adiando que dá alegria?', title: 'Ex.: conhecer os Lençóis Maranhenses', why: 'Ex.: ter história para contar', ob: 'o orçamento apertar', plan: 'troco por um destino perto, na mesma data' },
  proposito: { h: 'O que dá sentido aos seus dias?', title: 'Ex.: fazer trabalho voluntário uma vez por mês', why: 'Ex.: fazer parte de algo maior que eu', ob: 'eu esquecer no meio da correria', plan: 'paro três respirações onde eu estiver' },
};
const W = (area, id, kind, t, d, o = {}) => ({ area, id, kind, t, d, ...o });
export const WAYS = [
  W('saude', 'sa-rotina', 'freq', 'Uma rotina', 'Conta quantas vezes por semana você fez', { noun: ['vez', 'vezes'], per: 3, x: [['what', 'O que você vai fazer', 'Caminhada, musculação, yoga…', ['Caminhada', 'Musculação', 'Corrida', 'Bicicleta', 'Natação', 'Yoga', 'Dança']]] }),
  W('saude', 'sa-medida', 'number', 'Uma medida', 'Sai de um número e chega em outro', { units: [['kg', 'Peso'], ['cm', 'Cintura'], ['km', 'Distância'], ['h', 'Sono por noite'], ['copos', 'Água por dia'], ['min', 'Tempo na prova']], note: 'Peso e medidas variam de um dia para o outro. Combine o número com quem cuida da sua saúde.', curve: true }),
  W('saude', 'sa-exames', 'list', 'Exames e consultas', 'Marca o que falta agendar e o que já foi', { st: ['a marcar', 'marcado', 'feito'], item: 'Exame ou consulta', sug: ['Clínico geral', 'Exame de sangue', 'Dentista', 'Oftalmologista', 'Dermatologista', 'Ginecologista ou urologista', 'Vacinas em dia', 'Psicólogo'] }),
  W('saude', 'sa-desafio', 'steps', 'Um desafio com data', 'Uma prova ou travessia, com treino por etapas', { x: [['what', 'Qual é o desafio', 'Corrida de 10 km da cidade'], ['date', 'Dia do desafio', '', N, 'date']] }),
  W('trabalho', 'tr-projeto', 'steps', 'Entregar um projeto', 'Marcos até a entrega, com um critério de pronto', { x: [['proof', 'Como você vai saber que deu certo?', 'Os 10 primeiros clientes usando'], ['who', 'Quem precisa estar junto', 'Bia, do comercial']] }),
  W('trabalho', 'tr-carreira', 'steps', 'Um passo na carreira', 'De onde você está para onde quer estar', { x: [['now', 'Onde estou', 'Analista'], ['want', 'Onde quero estar em dezembro', 'Coordenação'], ['who', 'Quem pode abrir portas', 'Minha gestora']] }),
  W('trabalho', 'tr-numero', 'number', 'Um resultado', 'Clientes, vendas, faturamento', { units: [['clientes', 'Clientes'], ['vendas', 'Vendas'], ['R$', 'Faturamento'], ['propostas', 'Propostas'], ['publicações', 'Publicações']] }),
  W('trabalho', 'tr-foco', 'freq', 'Tempo protegido', 'Blocos na semana para o que importa', { noun: ['bloco', 'blocos'], per: 2, x: [['what', 'Para que serve esse tempo', 'Escrever, estudar, pensar no negócio']] }),
  W('dinheiro', 'di-juntar', 'number', 'Juntar um valor', 'Mostra quanto guardar por mês até o prazo', { units: [['R$', 'Reais']], money: true, x: [['place', 'Onde vai guardar', 'Tesouro Selic, conta que rende…']] }),
  W('dinheiro', 'di-dividas', 'debts', 'Sair das dívidas', 'Cada dívida some da lista conforme você paga'),
  W('dinheiro', 'di-teto', 'cap', 'Gastar menos com algo', 'Confere sozinho com os gastos que você anota'),
  W('dinheiro', 'di-renda', 'number', 'Ganhar mais', 'Soma o que entrou de renda extra', { units: [['R$', 'Reais']], money: true, earn: true, x: [['what', 'De onde vem', 'Freelas, venda de bolos, aulas']] }),
  W('relacoes', 're-pessoas', 'people', 'Estar perto de pessoas', 'Cada pessoa com o seu ritmo. Avisa quando faz tempo'),
  W('relacoes', 're-ritual', 'freq', 'Um ritual juntos', 'Algo pequeno que se repete', { noun: ['vez', 'vezes'], per: 1, x: [['who', 'Com quem', 'Com meu par, com as crianças'], ['what', 'O que vocês fazem', 'Jantar sem celular, caminhada', ['Jantar sem celular', 'Noite a dois', 'Passeio em família', 'Ligação longa', 'Jogo de tabuleiro']]] }),
  W('relacoes', 're-momento', 'steps', 'Um momento para lembrar', 'Festa, encontro, viagem com quem você ama', { x: [['who', 'Com quem', 'A família toda'], ['date', 'Quando', '', N, 'date'], ['budget', 'Quanto pode custar (R$)', '1.500', N, 'money']] }),
  W('aprender', 'ap-lista', 'list', 'Livros ou cursos', 'Uma estante: o que quero, o que estou e o que terminei', { st: ['quero', 'em curso', 'terminei'], item: 'Título', target: true, sug: [] }),
  W('aprender', 'ap-nivel', 'steps', 'Subir de nível', 'Do ponto de hoje até o ponto de chegada', { x: [['now', 'Nível de hoje', 'Entendo, mas não falo', ['Do zero', 'Básico', 'Intermediário', 'Avançado']], ['want', 'Nível em dezembro', 'Converso 30 minutos'], ['proof', 'Como vou provar para mim', 'Teste de nível, apresentação']] }),
  W('aprender', 'ap-horas', 'number', 'Horas de estudo', 'Soma as horas, meia de cada vez', { units: [['h', 'Horas']], step: .5 }),
  W('aprender', 'ap-pratica', 'freq', 'Praticar toda semana', 'Constância antes de quantidade', { noun: ['prática', 'práticas'], per: 3, x: [['what', 'O que você vai praticar', 'Violão, inglês, desenho']] }),
  W('casa', 'ca-lugares', 'list', 'Um lugar de cada vez', 'Cômodo por cômodo, até a casa ficar pronta', { st: ['na fila', 'mexendo', 'pronto'], item: 'Cômodo ou canto', sug: ['Cozinha', 'Sala', 'Quarto', 'Banheiro', 'Guarda-roupa', 'Área de serviço', 'Escritório', 'Papéis e documentos'] }),
  W('casa', 'ca-obra', 'steps', 'Uma obra ou mudança', 'Etapas com orçamento e data de entrega', { x: [['who', 'Quem faz', 'Seu Jorge, pintor'], ['budget', 'Orçamento (R$)', '8.000', N, 'money'], ['date', 'Pronto até', '', N, 'date']] }),
  W('casa', 'ca-rotina', 'freq', 'Manter em ordem', 'Pouco e sempre', { noun: ['vez', 'vezes'], per: 5, x: [['what', 'O que você vai fazer', '10 minutos de arrumação']] }),
  W('lazer', 'la-viagem', 'steps', 'Uma viagem', 'Destino, data, companhia e orçamento', { x: [['place', 'Para onde', 'Chile'], ['date', 'Dia da partida', '', N, 'date'], ['who', 'Com quem', 'Com a Bia'], ['budget', 'Quanto vai custar (R$)', '9.000', N, 'money']], dream: true }),
  W('lazer', 'la-lista', 'list', 'Coisas para viver', 'Uma lista de experiências, para riscar vivendo', { st: ['quero', 'marcado', 'vivi'], item: 'Experiência', target: true, sug: ['Ver o sol nascer na praia', 'Show ao vivo', 'Acampar', 'Museu que nunca fui', 'Aula experimental de dança', 'Cozinhar um prato de outro país'] }),
  W('lazer', 'la-hobby', 'freq', 'Tempo para um hobby', 'Um compromisso com a diversão', { noun: ['vez', 'vezes'], per: 1, x: [['what', 'Qual hobby', 'Pintura, futebol, jardinagem']] }),
  W('proposito', 'pr-pratica', 'freq', 'Uma prática', 'Oração, silêncio, terapia, escrita', { noun: ['vez', 'vezes'], per: 7, x: [['what', 'Qual prática', 'Oração, meditação, escrita', ['Oração', 'Meditação', 'Escrita', 'Leitura', 'Silêncio']]] }),
  W('proposito', 'pr-doar', 'number', 'Contribuir', 'Tempo, presença ou dinheiro doado', { units: [['horas', 'Horas'], ['encontros', 'Encontros'], ['R$', 'Reais'], ['pessoas', 'Pessoas']], x: [['who', 'Para qual causa ou pessoa', 'Abrigo do bairro']] }),
  W('proposito', 'pr-obra', 'steps', 'Algo que quero deixar', 'Um livro, um projeto social, uma conversa difícil', { x: [['who', 'Para quem', 'Para os meus netos'], ['proof', 'Como fica quando estiver pronto', 'Um caderno com as histórias da família']] }),
];
const GEN = { steps: { id: '', kind: 'steps', t: 'Por passos', d: '' }, number: { id: '', kind: 'number', t: 'Por número', d: '' } };
export const waysOf = area => WAYS.filter(w => w.area === area);
export const wayOf = g => WAYS.find(w => w.id === g.way) || GEN[g.kind] || GEN.steps;

const st = (...a) => a.map(([text, m]) => ({ text, m })), li = (...a) => a, D7 = [0, 1, 2, 3, 4, 5, 6];
// m = mês sugerido (0 a 11). habit entra como sugestão no começo.
export const TEMPLATES = [
  { area: 'saude', way: 'sa-rotina', title: 'Me exercitar 3 vezes por semana', why: 'Ter energia para o resto da vida', per: 3, steps: st(['Fazer um check-up', 0], ['Escolher a atividade e o lugar', 0], ['Completar 12 treinos no mês', 2], ['Rever a rotina e ajustar', 5], ['Fazer uma prova ou desafio', 9]), habit: { title: 'Treinar', mode: 'times', per: 3, min: '10 minutos de caminhada', when: 'acordar' } },
  { area: 'saude', way: 'sa-exames', title: 'Colocar os exames em dia', why: 'Cuidar antes de precisar', items: li('Clínico geral', 'Exame de sangue', 'Dentista', 'Oftalmologista') },
  { area: 'saude', way: 'sa-rotina', title: 'Dormir melhor', why: 'Acordar com disposição', per: 5, x: { what: 'Deitar sem tela' }, steps: st(['Definir horário fixo de deitar', 0], ['Tirar o celular do quarto', 0], ['Rever cafeína à tarde', 1]), habit: { title: 'Deitar sem tela', mode: 'times', per: 5, min: 'Celular longe por 15 minutos', when: 'escovar os dentes à noite' } },
  { area: 'saude', way: 'sa-desafio', title: 'Correr minha primeira prova', why: 'Ver do que meu corpo é capaz', steps: st(['Avaliação com médico', 0], ['Correr 2 km sem parar', 2], ['Correr 5 km', 5], ['Fazer a inscrição', 6], ['Prova', 9]), habit: { title: 'Treino de corrida', mode: 'times', per: 3, min: 'Calçar o tênis e dar uma volta', when: 'acordar' } },
  { area: 'saude', way: 'sa-medida', title: 'Melhorar uma medida do corpo', why: 'Cuidar com acompanhamento', unit: 'cm' },
  { area: 'trabalho', way: 'tr-carreira', title: 'Dar o próximo passo na carreira', why: 'Crescer com intenção', steps: st(['Escrever onde quero estar em dezembro', 0], ['Conversar com minha liderança', 1], ['Concluir um projeto de destaque', 5], ['Atualizar currículo e portfólio', 6], ['Avaliar o avanço e decidir', 10]) },
  { area: 'trabalho', way: 'tr-projeto', title: 'Tirar um projeto do papel', why: 'Parar de adiar uma ideia minha', steps: st(['Descrever a ideia em uma página', 0], ['Conversar com 5 possíveis clientes', 1], ['Lançar a primeira versão', 3], ['Primeira venda', 5], ['Rever e melhorar', 8]), habit: { title: 'Avançar no meu projeto', mode: 'times', per: 3, min: 'Abrir e escrever uma linha', when: 'terminar o jantar' } },
  { area: 'trabalho', way: 'tr-numero', title: 'Conquistar novos clientes', why: 'Depender menos de um só', unit: 'clientes', target: 12, steps: st(['Escolher o cliente ideal', 0], ['Montar uma proposta padrão', 1]) },
  { area: 'trabalho', way: 'tr-foco', title: 'Ter horas de trabalho sem interrupção', why: 'Fazer o importante antes do urgente', per: 3, habit: { title: 'Bloco de foco', mode: 'times', per: 3, min: '25 minutos com o celular longe', when: 'chegar ao trabalho' } },
  { area: 'dinheiro', way: 'di-juntar', title: 'Montar minha reserva de emergência', why: 'Dormir com tranquilidade', unit: 'R$', target: 12000, steps: st(['Descobrir meu custo mensal', 0], ['Escolher onde guardar', 0], ['Programar a transferência automática', 1]) },
  { area: 'dinheiro', way: 'di-dividas', title: 'Quitar minhas dívidas', why: 'Liberar dinheiro e cabeça', steps: st(['Listar todas as dívidas e juros', 0], ['Renegociar a mais cara', 1]) },
  { area: 'dinheiro', way: 'di-teto', title: 'Gastar menos comendo fora', why: 'Sobrar para o que importa mais', cat: 'Comer fora', max: 400 },
  { area: 'dinheiro', way: 'di-renda', title: 'Fazer uma renda extra', why: 'Acelerar um sonho', unit: 'R$', target: 6000, steps: st(['Escolher o que oferecer', 0], ['Primeiro cliente', 1]) },
  { area: 'relacoes', way: 're-pessoas', title: 'Estar mais presente com quem amo', why: 'É o que fica' },
  { area: 'relacoes', way: 're-ritual', title: 'Refeição sem celular em família', why: 'Conversar olhando no olho', per: 5, x: { what: 'Jantar sem celular' }, habit: { title: 'Refeição sem celular', mode: 'times', per: 5, min: 'Os primeiros 10 minutos', when: 'sentar à mesa' } },
  { area: 'relacoes', way: 're-ritual', title: 'Uma noite a dois por semana', why: 'Cuidar da relação antes de precisar', per: 1, x: { what: 'Noite a dois' }, habit: { title: 'Noite a dois', mode: 'times', per: 1, min: 'Um café juntos', when: 'jantar na sexta' } },
  { area: 'relacoes', way: 're-momento', title: 'Reunir a família', why: 'Juntar todo mundo com calma', steps: st(['Escolher a data com todos', 1], ['Definir lugar e orçamento', 2], ['Enviar os convites', 3], ['O encontro', 5]) },
  { area: 'aprender', way: 'ap-lista', title: 'Ler 12 livros', why: 'Trocar tela por repertório', target: 12, steps: st(['Montar a lista do ano', 0], ['Deixar um livro na cabeceira', 0]), habit: { title: 'Ler', mode: 'days', days: D7, min: 'Uma página', when: 'deitar na cama' } },
  { area: 'aprender', way: 'ap-nivel', title: 'Avançar em um idioma', why: 'Abrir portas e viajar melhor', steps: st(['Fazer teste de nível', 0], ['Escolher curso ou professor', 0], ['Ver um filme sem legenda', 5], ['Conversar 30 minutos com nativo', 8], ['Refazer o teste de nível', 11]), habit: { title: 'Praticar o idioma', mode: 'times', per: 4, min: 'Uma lição de 5 minutos', when: 'tomar café' } },
  { area: 'aprender', way: 'ap-horas', title: 'Estudar 100 horas de um assunto', why: 'Ficar bom em algo', unit: 'h', target: 100, steps: st(['Escolher o assunto e o material', 0], ['Primeiras 20 horas', 2]) },
  { area: 'aprender', way: 'ap-pratica', title: 'Tocar um instrumento', why: 'Ter música em casa', per: 3, habit: { title: 'Praticar', mode: 'times', per: 3, min: 'Cinco minutos', when: 'jantar' } },
  { area: 'casa', way: 'ca-lugares', title: 'Deixar a casa com a minha cara', why: 'Gostar de voltar para casa', items: li('Quarto', 'Cozinha', 'Sala', 'Papéis e documentos'), habit: { title: 'Arrumar por 10 minutos', mode: 'days', days: [0, 1, 2, 3, 4], min: 'Guardar 5 coisas', when: 'chegar em casa' } },
  { area: 'casa', way: 'ca-obra', title: 'Fazer a reforma que falta', why: 'Resolver de uma vez', steps: st(['Medir e listar o que fazer', 0], ['Pedir três orçamentos', 1], ['Comprar o material', 2], ['Obra', 3], ['Conferir e pagar o final', 4]) },
  { area: 'casa', way: 'ca-rotina', title: 'Manter a casa em ordem', why: 'Não perder o sábado com faxina', per: 5, habit: { title: 'Arrumar por 10 minutos', mode: 'times', per: 5, min: 'Guardar 5 coisas', when: 'chegar em casa' } },
  { area: 'lazer', way: 'la-viagem', title: 'Fazer a viagem que venho adiando', why: 'Viver, não só planejar', steps: st(['Escolher destino e datas', 0], ['Definir o orçamento', 1], ['Comprar passagens', 2], ['Reservar hospedagem', 3], ['Viajar', 6]) },
  { area: 'lazer', way: 'la-lista', title: 'Viver 12 coisas novas', why: 'Um ano que não se confunde com o outro', target: 12, items: li('Ver o sol nascer na praia', 'Museu que nunca fui') },
  { area: 'lazer', way: 'la-hobby', title: 'Voltar a um hobby', why: 'Ter algo só meu', per: 1, steps: st(['Escolher o hobby', 0], ['Separar material e horário', 0]), habit: { title: 'Tempo do hobby', mode: 'times', per: 1, min: '15 minutos', when: 'almoçar no sábado' } },
  { area: 'proposito', way: 'pr-pratica', title: 'Cuidar da minha vida interior', why: 'Ter um eixo nos dias difíceis', per: 7, steps: st(['Definir minha prática diária', 0], ['Fazer um retiro ou dia de silêncio', 5]), habit: { title: 'Momento de silêncio', mode: 'days', days: D7, min: 'Três respirações', when: 'acordar' } },
  { area: 'proposito', way: 'pr-doar', title: 'Contribuir com uma causa', why: 'Fazer parte de algo maior', unit: 'horas', target: 24, steps: st(['Escolher a causa', 1], ['Visitar ou conversar com o projeto', 2]) },
  { area: 'proposito', way: 'pr-obra', title: 'Escrever a história da família', why: 'Para ninguém esquecer', steps: st(['Listar quem entrevistar', 0], ['Gravar as primeiras conversas', 2], ['Juntar as fotos', 5], ['Entregar o caderno', 11]) },
].map(t => ({ ...t, kind: WAYS.find(w => w.id === t.way).kind }));

// ---------- meta escrita à mão: "Ler 12 livros" já entra como 0 de 12 ----------
const liso = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), EXT = { dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, doze: 12, quinze: 15, vinte: 20, trinta: 30, cinquenta: 50, cem: 100 };
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const NUM = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?|' + Object.keys(EXT).join('|') + ')( mil\\b)?', nu = (a, mil) => (EXT[a] || parseFloat(/^\d{1,3}(\.\d{3})+/.test(a) ? a.replace(/\./g, '').replace(',', '.') : a.replace(',', '.'))) * (mil ? 1000 : 1);
// Devolve só o que dá para afirmar pelo texto. Sem número reconhecido, a meta fica por passos, como antes.
export function metaDe(texto, hoje) {
  const title = String(texto).trim().replace(/\s+/g, ' '), o = { title }; let p = liso(title), m;
  if (hoje && (m = p.match(new RegExp(`[\\s,–-]*\\b(?:ate|em)\\s+(?:o\\s+)?(?:fi(?:m|nal)\\s+de\\s+)?(${MESES.join('|')})(?:\\s+de\\s+(\\d{4}))?\\b`)))) { const i = MESES.indexOf(m[1]), fim = y => `${y}-${String(i + 1).padStart(2, '0')}-${String(new Date(y, i + 1, 0).getDate()).padStart(2, '0')}`, y = +hoje.slice(0, 4); o.due = m[2] ? fim(+m[2]) : fim(y) < hoje ? fim(y + 1) : fim(y); p = p.replace(m[0], ' ').trim(); }
  p = p.replace(/\b(em|ate|para|durante|no ano de) 20\d\d\b/g, ' ').replace(/\s+/g, ' ').trim();
  const acha = re => { m = p.match(new RegExp(re.replace('#', NUM))); return m && nu(m[1], m[2]) > 0 ? nu(m[1], m[2]) : 0; }, way = (id, x) => { const w = WAYS.find(k => k.id === id); return { ...o, way: id, kind: w.kind, area: w.area, ...x }; }; let n;
  if ((n = acha('\\b#\\s?(?:x|vez(?:es)?)\\s?(?:por|na|ao|no|a|/)\\s?(?:semana|mes)\\b')) && n <= 31) { const w = /corr|trein|academ|exerc|caminh|nad|pedal|yoga|pilates|danc|muscul/.test(p) ? 'sa-rotina' : /estud|pratic|ingles|idioma|viol|piano|ler\b|leitura/.test(p) ? 'ap-pratica' : /rez|orar|medit|terapia/.test(p) ? 'pr-pratica' : 'la-hobby', mes = /mes\b/.test(m[0]); return mes || n <= 7 ? way(w, { per: n, by: mes ? 'm' : 'w', ...(w === 'la-hobby' ? { area: undefined } : {}) }) : o; }
  if (/\b(por|ao|cada|todo) (dia|semana|mes|noite)\b/.test(p)) return o;
  if ((n = acha('^(?:nao gastar|gastar|limitar|reduzir).*?(?:r\\$ ?)?#'))) { const c = /comer|comid|restaurante|ifood|delivery|lanche|fora\b/.test(p) ? 'Comer fora' : /mercado/.test(p) ? 'Mercado' : /uber|transporte|gasolina/.test(p) ? 'Transporte' : /roupa|compra/.test(p) ? 'Compras' : ''; return c && /menos de|ate|no maximo|mais de|maximo|limit/.test(p) ? way('di-teto', { cat: c, max: n }) : o; }
  if ((n = acha('^(?:quitar|pagar|sair d).*?(?:r\\$ ?)?#')) && /divida|cartao|emprestimo|financiamento|cheque/.test(p) && n >= 50) return way('di-dividas', { debts: [n, /cartao/.test(p) ? 'Cartão' : /emprestimo/.test(p) ? 'Empréstimo' : /financiamento/.test(p) ? 'Financiamento' : /cheque/.test(p) ? 'Cheque especial' : 'Dívida'] });
  if ((n = acha('^(?:juntar|guardar|economizar|poupar|investir|ter|fazer|montar|chegar a|acumular)\\b[^\\d]*?(?:r\\$ ?)?#(?: ?(?:reais|conto))?')) && (/r\$|reais|conto| mil\b/.test(p) || /^(juntar|guardar|economizar|poupar|investir|acumular)\b/.test(p)) && n >= 20) return way(/renda extra|faturar/.test(p) ? 'di-renda' : 'di-juntar', { unit: 'R$', target: n });
  if ((n = acha('^(?:ganhar|faturar|vender)\\b[^\\d]*?r\\$ ?#')) || (n = acha('^(?:ganhar|faturar)\\b[^\\d]*?#'))) return n >= 100 ? way('di-renda', { unit: 'R$', target: n }) : o;
  if ((n = acha('#\\s?(?:kg|quilos?)\\b'))) return /^(perder|emagrecer|eliminar)/.test(p) ? way('sa-medida', { unit: 'kg', target: n }) : o;
  if ((n = acha('\\b#\\s?(?:km|quilometros)\\b'))) return way('sa-medida', { unit: 'km', target: n });
  if ((n = acha('\\b#\\s?horas?\\b'))) return /estud|curso|aula|praticar|ler\b/.test(p) ? way('ap-horas', { unit: 'h', target: n }) : /volunt|doar|ajudar/.test(p) ? way('pr-doar', { unit: 'horas', target: n }) : o;
  if ((n = acha('\\b#\\s+(?:(?:novos|novas|bons|boas|grandes)\\s+)?([a-z]{3,}s)\\b')) && n >= 2 && n <= 1e5 && Number.isInteger(n)) {
    const s = m[3], u = title.normalize('NFC').split(' ').find(w => liso(w).replace(/[^a-z]/g, '') === s)?.toLowerCase().replace(/[^\p{L}]/gu, '') || s; if (/^(anos?|dias?|meses|semanas|minutos|horas|vezes|reais|graus|passos|litros|copos|pessoas|filhos|mais|quilos)$/.test(s)) return o;
    if (/^(livros|cursos|romances|biografias|classicos)$/.test(s)) return n <= 400 ? way('ap-lista', { target: n }) : o;
    if (/^(clientes|vendas|propostas|publicacoes)$/.test(s)) return way('tr-numero', { unit: u, target: n });
    if (/^(filmes|series|lugares|cidades|paises|estados|praias|trilhas|shows|museus|restaurantes|experiencias|viagens|parques)$/.test(s)) return n <= 400 ? way('la-lista', { target: n }) : o;
    return { ...o, kind: 'number', unit: u, target: n };
  }
  return o;
}
