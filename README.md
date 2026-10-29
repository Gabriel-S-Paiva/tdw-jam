# SINAL

![Ecrã inicial do SINAL](docs/images/menu.jpg)

SINAL é um puzzle de luz feito pela equipa NaN Stop para a TDW JAM 2026. Joga-se no browser, sem instalação nem conta.

## Sinopse

A TDW JAM pedia um jogo que desse a conhecer a nova Licenciatura em Tecnologias e Desenvolvimento Web (FMAD · UTPORTO) a futuros estudantes.
O SINAL parte de uma pergunta que qualquer pessoa, a escolher um curso, conhece bem: que caminho seguir? No jogo, esse caminho é um feixe de luz que o jogador encaminha até acender as torres de cada nível.

O curso está na própria estrutura do jogo: os três anos da licenciatura são três zonas e os seis semestres são os doze níveis. Cada torre acesa revela uma frase sobre uma unidade curricular desse semestre, e no fim de cada ano aparece o nome das unidades curriculares que se estudam.

O mundo também muda de ano para ano. No 1.º ano é um esboço em planta técnica, no 2.º ganha painéis e cor, no 3.º os painéis acendem-se por dentro. As três zonas chamam-se Estrutura, Forma e Movimento, a ordem em que se aprende a construir para a web.

Para ninguém ficar a meio do curso por causa de um puzzle difícil, há dicas e, ao fim de alguns minutos, a opção de avançar.

## Como se joga

O objetivo de cada nível é acender todas as torres ao mesmo tempo. Clica ou toca numa peça para a rodar, ou arrasta as peças com setas ao longo do carril. Não há tempo limite e podes desfazer quantas jogadas quiseres.

| Peça    | O que faz                                                                  |
| ------- | -------------------------------------------------------------------------- |
| Espelho | Reflete a luz por uma face. Por trás, trava-a.                             |
| Prisma  | Divide a luz em dois feixes.                                               |
| Portal  | Envia a luz para o outro portal da mesma cor.                              |
| Bloco   | Trava a luz.                                                               |
| Torre   | Acende quando a luz lhe chega. Se tiver um portão, só aceita luz desse lado. |

Quando uma peça aparece pela primeira vez, uma frase curta explica o que faz. No teclado, as setas escolhem a peça, Espaço roda ou desliza, Z desfaz, R reinicia e H pede uma dica.

![Dica: o anel ciano marca a peça a mexer](docs/images/dica.jpg)

Se ficares preso, a lâmpada no canto inferior direito mostra a próxima peça a mexer. Ao fim de 3 minutos no mesmo nível aparece "Avançar nível", e os factos do curso aparecem na mesma. O jogo lembra-se do nível onde ias: ao voltar, escolhe "Continuar".

## O curso dentro do jogo

| 1.º ano · Estrutura | 2.º ano · Forma | 3.º ano · Movimento |
| --- | --- | --- |
| ![Zona do 1.º ano](docs/images/zona-1.jpg) | ![Zona do 2.º ano](docs/images/zona-2.jpg) | ![Zona do 3.º ano](docs/images/zona-3.jpg) |

![Fim de nível, com o semestre e a frase sobre a unidade curricular](docs/images/nivel-concluido.jpg)

A informação sobre o curso veio da [página da licenciatura na ESMAD](https://www.esmad.ipp.pt/ensino/licenciatura/1284) e da [ficha da DGES](https://www.dges.gov.pt/guias/detcursopi.asp?codc=L381&code=3331). O botão Informações, no menu inicial e no ecrã final, junta o objetivo, as instruções, a equipa e os créditos.

![Painel de informações](docs/images/informacoes.jpg)

## Um segundo jogo, desbloqueado no fim

Para a TDW JAM a equipa fez duas iterações. Avançámos com o SINAL, mas acabámos também o TDW Ware, uma coleção de microjogos rápidos sobre desenvolvimento web. Quem termina o SINAL volta ao menu e encontra uma opção nova, "Novo jogo desbloqueado", que abre o TDW Ware por cima do jogo.

## Equipa NaN Stop

- António Amorim, 40240119
- Gabriel Paiva, 40240137

## Correr localmente

É preciso o Node.js 22 ou mais recente.

```sh
npm install
npm run dev
```

O jogo abre em [http://localhost:5173/](http://localhost:5173/). Para saltar diretamente para uma parte do jogo, abre um destes endereços e carrega em Começar:

| Atalho | Abre |
| --- | --- |
| [?nivel=1](http://localhost:5173/?nivel=1) | Nível 1 (1.º ano) |
| [?nivel=5](http://localhost:5173/?nivel=5) | Nível 5, o prisma (2.º ano) |
| [?nivel=7](http://localhost:5173/?nivel=7) | Nível 7, os portais |
| [?nivel=9](http://localhost:5173/?nivel=9) | Nível 9, os carris (3.º ano) |
| [?nivel=12](http://localhost:5173/?nivel=12) | Nível 12, o último |
| [?final](http://localhost:5173/?final) | Cena final e ecrã final |
| [?desbloqueado](http://localhost:5173/?desbloqueado) | Menu com o TDW Ware já desbloqueado |

Qualquer nível de 1 a 12 funciona com `?nivel=N`. Os atalhos só existem em desenvolvimento. Todo o texto do jogo está em [`src/content/pt.json`](src/content/pt.json), para poder ser editado ou traduzido.

O TDW Ware vive noutro repositório, que é privado, e o SINAL guarda uma cópia do build em `public/tdw-ware/`. Para a atualizar, a partir de um clone do TDW Ware: `npm run sync:tdw-ware -- <caminho do clone>`.

## Desenvolvimento e créditos

O SINAL foi feito de raiz durante a TDW JAM 2026, a 29 e 30 de outubro de 2026. A equipa criou o conceito, as regras e a progressão, escolheu as bibliotecas, recolheu a informação sobre o curso, reviu os textos, definiu a identidade visual e testou cada versão. O código foi escrito com a ajuda de um assistente de programação com IA generativa, que usámos para acelerar o desenvolvimento.

Agradecemos aos professores Ricardo Queirós, Mário Pinto, Lino Oliveira, Teresa Terroso e Jorge Lima, envolvidos nestes projetos. O jogo guarda algumas homenagens escondidas a cada um.

Os gráficos são gerados em código, sem modelos nem imagens externas, e a música e os sons são sintetizados enquanto se joga.

| Recurso                                                                                                              | Uso                                                               | Licença                   |
| -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------- |
| [Three.js](https://threejs.org) 0.186                                                                                | Gráficos 3D                                                       | MIT                       |
| [Chakra Petch](https://github.com/m4rc1e/Chakra-Petch), [IBM Plex Sans e IBM Plex Mono](https://github.com/IBM/plex) | Tipografia, via [Fontsource](https://fontsource.org)              | SIL Open Font License 1.1 |
| [Vite](https://vite.dev) e [Vitest](https://vitest.dev)                                                              | Compilação e testes, só no desenvolvimento                        | MIT                       |
| Logótipo TDW                                                                                                         | Licenciatura em Tecnologias e Desenvolvimento Web, FMAD · UTPORTO |                           |

Os textos completos das licenças estão em [`public/licencas.txt`](public/licencas.txt), que também é publicado com o jogo.
