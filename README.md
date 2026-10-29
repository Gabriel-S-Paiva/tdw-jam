# SINAL

![Ecrã inicial do SINAL](docs/images/menu.jpg)

SINAL é um puzzle de luz num mundo isométrico de pedra. Rodas espelhos, divides a luz com prismas, envias-a por portais e deslizas peças em carris até acender todas as torres de cada nível. Os 12 níveis seguem os seis semestres da Licenciatura em Tecnologias e Desenvolvimento Web (FMAD · UTPORTO), e cada torre acesa mostra uma parte do curso.

Feito pela equipa NaN Stop para a TDW JAM 2026, uma game jam de 24 horas.

Corre no browser, sem instalação nem conta.

## Como se joga

![Nível 8, com prismas e dois pares de portais](docs/images/nivel.jpg)

O nível fica resolvido quando todas as torres estão acesas ao mesmo tempo. Não há tempo limite nem penalizações, e podes desfazer quantas jogadas quiseres.

| Peça    | O que faz                                                                            |
| ------- | ------------------------------------------------------------------------------------ |
| Emissor | Lança a luz numa direção fixa.                                                       |
| Espelho | Reflete a luz por uma face e trava-a por trás. Roda 90° a cada clique.               |
| Prisma  | Divide a luz em dois feixes, um para cada lado. Roda entre dois eixos.               |
| Portal  | Envia a luz para o outro portal do par, que tem a mesma cor e a mesma forma de anel. |
| Bloco   | Trava a luz.                                                                         |
| Torre   | Acende quando a luz lhe chega. Se tiver um portão, só acende com luz desse lado.     |

As peças com base redonda rodam. As de base quadrada com setas deslizam pelo carril. A forma da base distingue-as, para não depender só da cor.

Com o rato ou o dedo, clica numa peça para a rodar ou arrasta-a pelo carril. No teclado, as setas escolhem a peça, Espaço roda ou desliza, Z desfaz e R reinicia.

## O curso dentro do jogo

![Card de fim de nível com o semestre e o facto da torre](docs/images/nivel-concluido.jpg)

O jogo tem três zonas, uma por cada ano do curso, e cada par de níveis corresponde a um semestre. Quando uma torre acende, aparece uma frase sobre uma cadeira desse semestre. No fim de cada nível há um resumo, e no fim de cada ano um cartão com os nomes das cadeiras. A informação veio da [página do curso na ESMAD](https://www.esmad.ipp.pt/ensino/licenciatura/1284) e da [ficha da DGES](https://www.dges.gov.pt/guias/detcursopi.asp?codc=L381&code=3331).

O botão Informações, no menu inicial e no ecrã final, junta o objetivo, as instruções, a equipa e os créditos.

![Painel de informações](docs/images/informacoes.jpg)

## Equipa NaN Stop

- António Amorim, 40240119
- Gabriel Paiva, 40240137

## Correr localmente

É preciso o Node.js 22 ou mais recente.

```sh
npm install
npm run dev
```

O jogo abre em `http://localhost:5173/`.

| Comando           | O que faz                                                  |
| ----------------- | ---------------------------------------------------------- |
| `npm run dev`     | Servidor de desenvolvimento com recarga automática         |
| `npm test`        | Testes da propagação da luz, das peças e do conteúdo       |
| `npm run solve`   | Resolve todos os níveis e falha se algum não tiver solução |
| `npm run build`   | Gera a versão publicada em `dist/`                         |
| `npm run preview` | Serve o `dist/` para testar o build                        |

## Estrutura

```
src/
  engine/    lógica da grelha e da luz, sem Three.js nem DOM
  render/    cena 3D, peças, feixe e escolha de peças com o ponteiro
  audio/     música e efeitos sintetizados com a Web Audio API
  ui/        interface em HTML: menu, cards, som e controlos
  levels/    um ficheiro JSON por nível
  content/   todo o texto do jogo, um ficheiro por língua
scripts/
  solve.js   solver por pesquisa em largura
tests/       testes com Vitest
public/      favicon e licenças completas
```

O motor em `src/engine` não depende do browser. O jogo, os testes e o solver usam o mesmo código para calcular o caminho da luz, por isso o que o solver confirma é o que o jogador vê.

## Editar textos e traduzir

Todo o texto está em [`src/content/pt.json`](src/content/pt.json): frases do menu, nomes dos níveis, factos de cada torre, cartões de cada ano, painel de informações e etiquetas dos botões.

Para traduzir, copia o ficheiro para `en.json` (ou outra língua), traduz os valores sem mudar as chaves e abre o jogo com `?lang=en`. O `npm test` falha se a tradução tiver chaves a mais ou em falta.

## Criar níveis

Cada nível é um ficheiro em `src/levels/`. As direções são `0` norte, `1` este, `2` sul e `3` oeste.

```json
{
  "id": "01",
  "zone": 1,
  "size": [7, 5],
  "floor": ["----...", "----...", "-......", ".......", "-......"],
  "pieces": [
    { "id": "e1", "type": "emitter", "x": 1, "y": 3, "dir": 1 },
    {
      "id": "m1",
      "type": "mirror",
      "x": 5,
      "y": 3,
      "rot": 1,
      "editable": true
    },
    { "id": "t1", "type": "tower", "x": 5, "y": 0 }
  ]
}
```

No `floor`, `.` é chão e `-` é vazio. Além de `emitter`, `mirror` e `tower`, há `prism`, `block` e `portal` (com `pair` a apontar para o outro portal). Uma torre pode ter `accept` com o lado por onde a luz tem de entrar. Uma peça com `rail: [[x0, y0], [x1, y1]]` desliza em linha reta entre essas duas células, e a posição inicial (`x`, `y`) tem de estar no carril.

Cada nível novo precisa de uma entrada em `levels` no `pt.json`, com o nome, o semestre e um facto por torre. Depois de mudar um nível, corre `npm run solve` para confirmar que tem solução e ver quantas jogadas são precisas.

## Publicação

O jogo está publicado no [Vercel](https://vercel.com), ligado a este repositório: cada push para a `main` gera uma versão nova. O [`vercel.json`](vercel.json) define o build como `npm test && npm run solve && npm run build`, por isso um teste a falhar ou um nível sem solução impedem a publicação. O resultado é a pasta `dist/`.

## Desenvolvimento e créditos

O SINAL foi feito de raiz durante a TDW JAM 2026, a 29 e 30 de outubro de 2026. A equipa criou o conceito, as regras e a progressão, escolheu as bibliotecas, recolheu a informação sobre o curso, reviu os textos, definiu a identidade visual e testou cada versão. O código foi escrito com a ajuda de um assistente de programação com IA generativa, que usámos para acelerar o desenvolvimento.

A geometria 3D é gerada em código, sem modelos externos. A música e os efeitos sonoros são sintetizados no momento, sem ficheiros de áudio.

| Recurso                                                                                                              | Uso                                                               | Licença                   |
| -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------- |
| [Three.js](https://threejs.org) 0.186                                                                                | Gráficos 3D                                                       | MIT                       |
| [Chakra Petch](https://github.com/m4rc1e/Chakra-Petch), [IBM Plex Sans e IBM Plex Mono](https://github.com/IBM/plex) | Tipografia, via [Fontsource](https://fontsource.org)              | SIL Open Font License 1.1 |
| [Vite](https://vite.dev) e [Vitest](https://vitest.dev)                                                              | Compilação e testes, só no desenvolvimento                        | MIT                       |
| Logótipo TDW                                                                                                         | Licenciatura em Tecnologias e Desenvolvimento Web, FMAD · UTPORTO |                           |

Os textos completos das licenças estão em [`public/licencas.txt`](public/licencas.txt), que também é publicado com o jogo.
