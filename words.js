const words = `a à agora água ainda amanhã amigo amiga amigos amigas amor aqui aquela aquele até
aula aulas azul boa bom bem bem-vinda bilhete bilhetes beijo beijos biblioteca bola brincar brincadeira
café casa cachorro caminho carta cartas castelo caixa céu cinco cidade claro cogumelo cogumelos
com como coração corre correio coisa coisas consegue comigo começa cuidado chuva criança crianças
da dá dando das de deixa dela dele dentro depois desde dia dias disse do dois dos doce domingo
e é ela elas ele eles em ela então encontro encontra escola escuta escreve escrever espere está estão
estou estrela estrelas eu esse essa isso esta este experimentar feliz festa filme filha filho fim foi
flor flores floresta florzinha folha folhas fora forte fogo fui fui futebol gente gelo gira girassol
gnomo gnoma gnomos gnomês gnomoso gosta gosto gostou grande guarda guarda-chuva hoje hora horas
infância inverno ir isso já janela jardim jogo jogamos jogar juntas juntos lago lá lápis leão lê
ler letra letras liga livre livro livros logo longe lua luz luzes laranja mãe mão mais mal manda
mandar manhã mar Maria mas me meia melhor menina meninas menino meninos mensagem mensagens mesmo
meu meus mil minha minhas minha mochila moça muito música mundo na não namorada nem nesse neve
no nós noite noites nossa nosso nova novo nuvem o oi olá olha olhar onde ontem os ou outro ovos
pai pão papai papel para parque passou pato pé pedra pega pegar pela pelo pequena pequeno perto
peixe pipoca pode podemos posso por porque pôr porta praça praia presente primeira primeiro primo
professor professora próxima próximo qual quando quanto que quem quero quer queria queridas querido
querida querida rápida rápido rei rainha recado rede recreio rir rio rosa rua pode sabe saber sai
saia saiu sala sapato segredo segredos secreta secreto selo sempre sem semana senta ser seu sua sim
sobre sol sorvete sou tarde também te tem têm tempo tenha terceiro terra tia tio todo todos toda
todas tocar troca tu tudo turma um uma usa use vai vamos vaso vem venha vento ver verdade
vez via viagem vida vira vó vô você vocês volta vou zebra abelha abraço abraços achei achar
adorei alegre alegria animais aniversário almoço azul borboleta brincar bruxa cabelo cabana
cachoeira canto cantar carteira chocolate chão cinco clube cozinha coelho coruja convite
dado desenho desenhar descobrir desculpa diferente dourado dragão dúvida elefante escuro
esconde escondido espada espelho feliz fera fita fruta fugir galho gato gatinho gol
grilo gruta história ilha incrível inventar irmã irmão lanche lenha leve levei
mágica mágico mago mamãe maçã macaco medo mel melancia memória mexe miau missao missão molho morango
navio nariz ninho nome nomes número obrigada obrigado ontem orelha passeio passar passarinho
patins pavão pera perna peteca piada piquenique pula pula pulou rato rato rato
resposta responde rei roxo sábia sapo sete seis sopa surpresa tesouro tigre título
toque trem três vale varanda verde vermelho viagem vila violão viver vizinha vizinho vovó vovô`;

export const dictionary = new Map();
for (const word of words.trim().split(/\s+/u)) {
  const key = word.normalize('NFD').replace(/\p{M}/gu,'').toUpperCase();
  if (!dictionary.has(key)) dictionary.set(key,[]);
  const variants = dictionary.get(key);
  if (!variants.includes(word)) variants.push(word);
}

// Screenshots can have very narrow word spaces or wrap in the middle of a word.
function splitWords(raw) {
  if (dictionary.has(raw)) return [raw];
  if (raw.length < 6) return null;
  const splits = Array(raw.length+1).fill(null);
  splits[raw.length] = [];
  for(let from=raw.length-2;from>=0;from--) {
    for(let to=Math.min(raw.length,from+18);to>=from+2;to--) {
      const word=raw.slice(from,to);
      const rest=splits[to];
      if(rest && dictionary.has(word) && (!splits[from] || rest.length+1<splits[from].length)) {
        splits[from]=[word,...rest];
      }
    }
  }
  return splits[0];
}

function restoreWordBreaks(sections) {
  const tokens=sections.map(section=>Array.isArray(section)
    ? section.map(item=>item.options[item.selected].letter).join('')
    : section);
  const result=[];
  for(let i=0;i<tokens.length;i++) {
    const raw=tokens[i];
    if(!/^[A-Z]+$/.test(raw)) {
      result.push(raw);
      continue;
    }
    const next=tokens[i+2];
    if(tokens[i+1]==='\n' && next && /^[A-Z]+$/.test(next) &&
       !dictionary.has(raw) && !dictionary.has(next)) {
      const joined=splitWords(raw+next);
      if(joined) {
        result.push(...joined.flatMap((word,j)=>j ? [' ',word] : [word]));
        i+=2;
        continue;
      }
    }
    const split=splitWords(raw);
    result.push(...(split ? split.flatMap((word,j)=>j ? [' ',word] : [word]) : [raw]));
  }
  return result;
}

export function polish(sections) {
  let output = '';
  let sentenceStart = true;
  let previous = '';
  const femininePlaces = /^(ESCOLA|FLORESTA|PRAIA|PRACA|BIBLIOTECA|FESTA|CIDADE|VILA|LOJA|SALA)$/;
  const tokens=restoreWordBreaks(sections);
  for (const [index,raw] of tokens.entries()) {
    if (!/^[A-Z]+$/.test(raw)) {
      output += raw;
      if (/[.!?]/.test(raw)) sentenceStart = true;
      continue;
    }
    if (output.endsWith(',')) output += ' ';
    let word = dictionary.get(raw)?.[0] ?? raw.toLowerCase();
    if (raw === 'E' && /^(voce|ele|ela|isso|tambem|hoje|amanha)$/.test(previous)) word = 'é';
    if (raw === 'A' && /^(foi|fui|vou|vai|vamos|volta|voltou|voltei|venha|chegou|cheguei)$/.test(previous)) {
      if (femininePlaces.test(tokens[index+2] ?? '')) word = 'à';
    }
    if (sentenceStart && word) word = word[0].toUpperCase() + word.slice(1);
    output += word;
    sentenceStart = false;
    previous = raw.toLowerCase();
  }
  return output;
}
