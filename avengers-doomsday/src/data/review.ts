// Fonte única do conteúdo. Todo texto tem versão "safe" (sem spoiler) e "spoiler".
// As opiniões são do autor (transcrição dele). Itens marcados [proposta] são redação nossa.

export type Dual = { safe: string; spoiler: string };
export type Flame = 'torch' | 'ember' | 'surge' | 'halo' | 'vortex' | 'wisp';
export type Tone = 'praise' | 'flaw' | 'neutral';

export interface Item {
  id: string;
  label: string;
  /** Título alternativo na versão sem spoilers, quando o título real revela algo. */
  labelSafe?: string;
  text: Dual;
  tone: Tone;
  /** Variante do fogo verde no hover. Cada item tem uma assinatura própria. */
  flame: Flame;
  /** true quando a versão spoiler revela morte/plot (o aviso do modal se refere a isso). */
  heavy: boolean;
}

export interface Act {
  id: string; // act-1 ... act-5
  code: string; // "ACT 01"
  timecode: string; // "00:12:08:14" (decorativo)
  kicker: string;
  title: string;
  lead: Dual;
  bg: string; // cor de fundo ao entrar no ato
  glow: string; // cor da névoa/iluminação ambiente
  items: Item[];
}

export const meta = {
  title: 'Avengers: Doomsday',
  titlePt: 'Vingadores: Doomsday',
  release: '18.12.2026',
  score: 8,
  scale: 10,
  author: 'Rafaleel',
  tagline: { safe: 'Um filme bom que pedia mais tempo.', spoiler: 'Um filme bom que pedia mais tempo.' } as Dual, // [proposta]
};

export const acts: Act[] = [
  {
    id: 'act-1',
    code: 'ACT 01',
    timecode: '00:04:12:08',
    kicker: 'Premissa e roteiro',
    title: 'O tempo é o inimigo',
    lead: {
      safe: 'Um filme que carrega a bagagem de um universo inteiro e tenta caber em poucas horas.',
      spoiler: 'Um filme que carrega a bagagem de um universo inteiro e tenta caber em poucas horas.',
    },
    bg: '#0a1011',
    glow: '#1b6b4b',
    items: [
      {
        id: 'a1-bagagem',
        label: 'Exige bagagem',
        text: {
          safe: 'A história pede conhecimento prévio do universo, de personagens e de séries anteriores. Até algumas piadas dependem disso.',
          spoiler: 'A história pede conhecimento prévio do universo, de personagens e de séries anteriores. Até algumas piadas dependem disso.',
        },
        tone: 'neutral', flame: 'wisp', heavy: false,
      },
      {
        id: 'a1-piadas',
        label: 'As piadas funcionam',
        text: {
          safe: 'Nos filmes da Marvel eu costumo não gostar das piadas. Aqui elas foram boas, e eu ri, principalmente no começo.',
          spoiler: 'Nos filmes da Marvel eu costumo não gostar das piadas. Aqui elas foram boas, e eu ri, principalmente no começo.',
        },
        tone: 'praise', flame: 'ember', heavy: false,
      },
      {
        id: 'a1-abertura',
        label: 'Abertura corrida',
        text: {
          safe: 'A cena inicial é curta demais e já começa com a ação em andamento. Merecia mais tempo e uma apresentação do que está acontecendo.',
          spoiler:
            'Na abertura a incursão já está em curso: o Homem-Aranha em cena, Wolverine e Deadpool chegando para tentar explodir uma bomba, os planetas quase colidindo. Tudo isso poderia durar bem mais e ser apresentado desde um ponto anterior.',
        },
        tone: 'flaw', flame: 'surge', heavy: false,
      },
      {
        id: 'a1-serie',
        label: 'Pedia uma série',
        text: {
          safe: 'Adaptado como série, teria tempo de desenrolar cada ponto. O filme dá conta do que precisa apresentar, mas o que faltou, faltou por tempo.',
          spoiler: 'Adaptado como série, teria tempo de desenrolar cada ponto. O filme dá conta do que precisa apresentar, mas o que faltou, faltou por tempo.',
        },
        tone: 'neutral', flame: 'halo', heavy: false,
      },
    ],
  },
  {
    id: 'act-2',
    code: 'ACT 02',
    timecode: '00:41:37:21',
    kicker: 'O vilão',
    title: 'Doom',
    lead: {
      safe: 'O Doutor Destino é um vilão de verdade, e o filme sabe disso.',
      spoiler: 'O Doutor Destino é um vilão de verdade, e o filme sabe disso.',
    },
    bg: '#060a09',
    glow: '#2fbf7f',
    items: [
      {
        id: 'a2-ameaca',
        label: 'Uma ameaça real',
        text: {
          safe: 'O Doutor Destino é um ótimo vilão, incrivelmente bem feito. Ele é, de fato, um grande perigo.',
          spoiler:
            'O Doutor Destino é um ótimo vilão, incrivelmente bem feito. Ele finge ser amigo dos heróis no começo para passar a perna neles depois.',
        },
        tone: 'praise', flame: 'torch', heavy: true,
      },
      {
        id: 'a2-sentido',
        label: 'Faz sentido para ele',
        text: {
          safe: 'Ele não é um vilão puramente mau, e isso é fiel ao personagem dos quadrinhos.',
          spoiler:
            'Os heróis não sabiam que as incursões eram obra dele, então faz sentido que se juntem a ele. Nos quadrinhos não é incomum o Doom ajudar o Quarteto Fantástico em algum momento.',
        },
        tone: 'praise', flame: 'vortex', heavy: true,
      },
      {
        id: 'a2-plano',
        label: 'O plano que não vimos',
        text: {
          safe: 'Faltou mostrar como ele montou o plano e por que é tão poderoso. Só há flashbacks curtos.',
          spoiler:
            'Parece que o plano já estava pronto e as coisas só se desencadeiam. Não vemos ele bolando o plano nem o que fez antes, só pequenos flashbacks.',
        },
        tone: 'flaw', flame: 'wisp', heavy: false,
      },
      {
        id: 'a2-poder',
        label: 'O tamanho do poder',
        text: {
          safe: 'O filme deixa claro, em uma cena, o tamanho do poder do Destino.',
          spoiler:
            'A morte do Fera mostra o poder do Doom: só mexendo a mão, ele quebra o pescoço do Fera. Eu gostei dessa morte.',
        },
        tone: 'praise', flame: 'surge', heavy: true,
      },
    ],
  },
  {
    id: 'act-3',
    code: 'ACT 03',
    timecode: '01:18:03:02',
    kicker: 'Personagens',
    title: 'Elenco',
    lead: {
      safe: 'O melhor herói do filme é o Thor, e vários personagens têm o seu momento.',
      spoiler: 'O melhor herói do filme é o Thor, e vários personagens têm o seu momento.',
    },
    bg: '#0b1213',
    glow: '#2a8f78',
    items: [
      {
        id: 'a3-thor',
        label: 'Thor',
        text: {
          safe: 'O Thor foi, de longe, o melhor herói do filme.',
          spoiler: 'O Thor foi, de longe, o melhor herói do filme.',
        },
        tone: 'praise', flame: 'surge', heavy: false,
      },
      {
        id: 'a3-capitao',
        label: 'O capitão', labelSafe: 'Um bom líder',
        text: {
          safe: 'Um dos mutantes é excelente: personalidade forte, age como líder. A cena dele é a mais marcante do filme.',
          spoiler:
            'O Ciclope foi excelente, muito bem feito, com uma personalidade ótima, realmente o capitão. A cena em que ele tira os óculos e dá uma rajada para cima, aniquilando os robôs para os amigos fugirem, ficou muito, muito boa.',
        },
        tone: 'praise', flame: 'torch', heavy: true,
      },
      {
        id: 'a3-dupla',
        label: 'Humor e porrada',
        text: {
          safe: 'Duas participações engraçadas e muito bem feitas.',
          spoiler: 'Gambit e Shang-Chi foram engraçados e muito bem feitos.',
        },
        tone: 'praise', flame: 'ember', heavy: true,
      },
      {
        id: 'a3-despedida',
        label: 'Uma despedida',
        text: {
          safe: 'Há uma despedida muito emocionante, bem construída.',
          spoiler:
            'A morte do Homem-Formiga foi muito, muito bem feita e emocionante: ele falando com a filha e tudo mais.',
        },
        tone: 'praise', flame: 'halo', heavy: true,
      },
      {
        id: 'a3-peso',
        label: 'O peso de um mundo', labelSafe: 'Uma fala marcante',
        text: {
          safe: 'Um personagem carrega o peso de ter destruído um mundo e de ter o seu próprio destruído. Uma fala dele ficou na minha cabeça.',
          spoiler:
            'O Magneto sente o peso de ter destruído um mundo inteiro e de ter o seu próprio mundo destruído. Ele diz que entre destruir um mundo e ter o seu destruído não sabe qual é pior.',
        },
        tone: 'praise', flame: 'vortex', heavy: true,
      },
      {
        id: 'a3-noturno',
        label: 'Um desfecho fraco',
        text: {
          safe: 'Nem todo desfecho funciona. Um deles, de um personagem secundário, não me convenceu.',
          spoiler: 'A morte do Noturno não foi boa: ele nem morreu para o Doutor Destino. Poderia ter sido melhor.',
        },
        tone: 'flaw', flame: 'wisp', heavy: true,
      },
    ],
  },
  {
    id: 'act-4',
    code: 'ACT 04',
    timecode: '01:52:44:19',
    kicker: 'Direção, fotografia e trilha',
    title: 'Imagem, som e ritmo',
    lead: {
      safe: 'Visualmente o filme entrega. Onde ele tropeça é no corte.',
      spoiler: 'Visualmente o filme entrega. Onde ele tropeça é no corte.',
    },
    bg: '#0a0d0f',
    glow: '#5f7a78',
    items: [
      {
        id: 'a4-foto',
        label: 'Fotografia',
        text: {
          safe: 'A fotografia e a cinematografia ficaram muito boas, principalmente nas cenas do Doom e nas cenas de luta.',
          spoiler: 'A fotografia e a cinematografia ficaram muito boas, principalmente nas cenas do Ciclope, nas do Doom e nas cenas de luta.',
        },
        tone: 'praise', flame: 'halo', heavy: false,
      },
      {
        id: 'a4-trilha',
        label: 'Trilha sonora',
        text: {
          safe: 'A trilha sonora também ficou interessante.',
          spoiler: 'A trilha sonora também ficou interessante.',
        },
        tone: 'praise', flame: 'wisp', heavy: false,
      },
      {
        id: 'a4-coreografia',
        label: 'Coreografias',
        text: {
          safe: 'As coreografias de luta ficaram muito boas.',
          spoiler: 'As coreografias de luta ficaram muito boas, principalmente a do Shang-Chi contra o Gambit.',
        },
        tone: 'praise', flame: 'surge', heavy: true,
      },
      {
        id: 'a4-vazio',
        label: 'Cenários sem gente',
        text: {
          safe:
            'Vi críticas sobre não haver pessoas nos cenários. É plausível, mas faz sentido: são mundos sendo destruídos e as lutas acontecem entre destroços, onde já não restou ninguém.',
          spoiler:
            'Vi críticas sobre não haver pessoas nos cenários. É plausível, mas faz sentido: são mundos sendo destruídos e as lutas acontecem entre destroços, onde já não restou ninguém.',
        },
        tone: 'neutral', flame: 'vortex', heavy: false,
      },
      {
        id: 'a4-cortes',
        label: 'Lutas encurtadas',
        text: {
          safe: 'Duas lutas importantes sofrem com o tempo: uma é curta demais e a outra foi totalmente cortada.',
          spoiler:
            'A luta final do Thor contra o Doutor Destino é boa, mas poderia ser maior e melhor. Antes dela, os heróis tentando segurar o Destino também mereciam ser mostrados, e foram completamente cortados.',
        },
        tone: 'flaw', flame: 'torch', heavy: true,
      },
      {
        id: 'a4-forafora',
        label: 'Fora de câmera',
        text: {
          safe: 'Acontecimentos importantes são feitos fora de câmera. Mostrar e explicar teria sido bem melhor.',
          spoiler:
            'A morte do Loki, por exemplo, acontece fora de câmera. Mostrar e explicar como e por quê teria sido bem melhor.',
        },
        tone: 'flaw', flame: 'ember', heavy: true,
      },
    ],
  },
];

export interface Balance {
  strengths: Item[];
  weaknesses: Item[];
}

const b = (id: string, label: string, safe: string, spoiler: string, tone: Tone, flame: Flame, heavy = false): Item => ({
  id, label, text: { safe, spoiler }, tone, flame, heavy,
});

export const balance = {
  id: 'act-5',
  code: 'ACT 05',
  timecode: '02:21:09:00',
  kicker: 'Pontos fortes e fracos',
  title: 'O balanço',
  bg: '#0b0f0e',
  glow: '#1f7a54',
  strengths: [
    b('s-piadas', 'Piadas', 'Humor que funciona, até para quem não costuma gostar.', 'Humor que funciona, até para quem não costuma gostar.', 'praise', 'ember'),
    b('s-doom', 'O vilão', 'Um Doutor Destino ameaçador e fiel ao personagem.', 'Um Doutor Destino ameaçador, que finge amizade e trai.', 'praise', 'torch', true),
    b('s-elenco', 'Elenco', 'Thor e os mutantes se destacam.', 'Thor, Ciclope, Gambit e Shang-Chi se destacam.', 'praise', 'surge', true),
    b('s-imagem', 'Imagem e som', 'Fotografia, cinematografia e trilha em alto nível.', 'Fotografia, cinematografia e trilha em alto nível.', 'praise', 'halo'),
    b('s-luta', 'Lutas', 'Coreografias muito boas.', 'Coreografias muito boas, com destaque para Shang-Chi contra Gambit.', 'praise', 'vortex', true),
    b('s-emocao', 'Emoção', 'Momentos de despedida que funcionam.', 'A morte do Homem-Formiga e o peso do Magneto funcionam.', 'praise', 'wisp', true),
  ],
  weaknesses: [
    b('w-tempo', 'Falta de tempo', 'Muita coisa para pouco tempo de filme.', 'Muita coisa para pouco tempo de filme.', 'flaw', 'surge'),
    b('w-abertura', 'Abertura', 'A cena inicial é corrida demais.', 'Homem-Aranha, Wolverine e Deadpool aparecem já no meio da incursão.', 'flaw', 'ember'),
    b('w-plano', 'O plano do Destino', 'Pouco do plano é mostrado.', 'Não vemos o Doom montando o plano, só flashbacks curtos.', 'flaw', 'wisp'),
    b('w-fora', 'Fora de câmera', 'Eventos importantes ficam fora de câmera.', 'A morte do Loki acontece fora de câmera.', 'flaw', 'torch', true),
    b('w-luta', 'Lutas curtas', 'Duas lutas importantes são curtas ou cortadas.', 'A luta final do Thor é curta e a que a antecede foi cortada.', 'flaw', 'vortex', true),
    b('w-noturno', 'Um desfecho', 'O desfecho de um personagem não convence.', 'A morte do Noturno não convence.', 'flaw', 'halo', true),
  ],
};

export interface Scene {
  id: string;
  title: string;
  caption: Dual;
  /** Na versão sem spoiler a cena aparece censurada (revela personagem/momento). */
  spoilerOnly: boolean;
  src: string; // caminho em /images/
  pos?: string; // object-position do enquadramento
  flame: Flame;
}

export const scenes: Scene[] = [
  { id: 'cena-01', title: 'A incursão', caption: { safe: 'Os heróis reunidos diante da ameaça das incursões.', spoiler: 'Os heróis reunidos diante da ameaça das incursões.' }, spoilerOnly: false, src: '/images/scenes/cena-01.webp', pos: '50% 50%', flame: 'surge' },
  { id: 'cena-02', title: 'Doom', caption: { safe: 'O Doutor Destino, o centro do filme.', spoiler: 'O Doutor Destino, que fingiu ser amigo para trair.' }, spoilerOnly: false, src: '/images/scenes/cena-02.webp', pos: '50% 28%', flame: 'torch' },
  { id: 'cena-03', title: 'Thor', caption: { safe: 'Thor sob a tempestade: para o autor, o melhor herói do filme.', spoiler: 'Thor sob a tempestade: para o autor, o melhor herói do filme.' }, spoilerOnly: false, src: '/images/scenes/cena-03.webp', pos: '55% 40%', flame: 'vortex' },
  { id: 'cena-04', title: 'O grupo', caption: { safe: 'Cena oculta.', spoiler: 'Reed Richards, Shang-Chi, Yelena e Sam Wilson reunidos.' }, spoilerOnly: true, src: '/images/scenes/cena-04.webp', pos: '50% 50%', flame: 'halo' },
  { id: 'cena-05', title: 'Um rosto conhecido', caption: { safe: 'Cena oculta.', spoiler: 'Thor, de martelo na mão, diante de Steve Rogers.' }, spoilerOnly: true, src: '/images/scenes/cena-05.webp', pos: '50% 50%', flame: 'ember' },
  { id: 'cena-06', title: 'A entrada', caption: { safe: 'Doom de costas, diante da tapeçaria e das duas tochas.', spoiler: 'Doom de costas, diante da tapeçaria e das duas tochas.' }, spoilerOnly: false, src: '/images/hero/hero-doom.jpg', pos: '66% 50%', flame: 'surge' },
  { id: 'cena-07', title: 'O vitral', caption: { safe: 'Arte oficial do Doutor Destino em vitral.', spoiler: 'Arte oficial do Doutor Destino em vitral.' }, spoilerOnly: false, src: '/images/acts/vitral-doom.jpg', pos: '50% 30%', flame: 'wisp' },
];

export const verdict = {
  id: 'verdict',
  code: 'FINAL CUT',
  bg: '#090d0c',
  glow: '#1f7a54',
  headline: { safe: 'Bom, mas pede mais tempo.', spoiler: 'Bom, mas pede mais tempo.' } as Dual, // [proposta]
  summary: {
    safe: 'Um filme bom, com um vilão à altura, boas piadas e imagem forte. O que falta, falta por tempo: muita coisa para desenrolar em um filme só.',
    spoiler:
      'Um filme bom, com um vilão à altura, boas piadas e imagem forte. O que falta, falta por tempo: o plano do Doom, a abertura, as lutas cortadas e as mortes fora de câmera pediam mais espaço.',
  } as Dual,
  recommendation:
    'Não recomendo para quem vai assistir ao filme isoladamente. É preciso ter pelo menos um mínimo de noção do universo e das HQs, ou ter visto um review sobre pontos específicos antes, para entender grande parte do filme e por que as coisas são feitas de certas maneiras. Quem é apenas leigo vai se perder.',
  credit: 'Imagens: Marvel Studios / Disney. © 2026 Marvel. Todos os direitos reservados. Uso editorial, para fins de review.',
};
