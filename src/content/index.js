// Todo o texto do jogo vive num ficheiro por língua (pt.json, en.json, ...), com a mesma estrutura.
// A língua escolhe-se com ?lang=en; sem isso, usa-se o português.
const files = import.meta.glob('./*.json', { eager: true, import: 'default' });
const byLang = Object.fromEntries(Object.entries(files).map(([path, data]) => [path.match(/(\w+)\.json$/)[1], data]));

const wanted = new URLSearchParams(location.search).get('lang');
const texts = byLang[wanted] ?? byLang.pt;

document.documentElement.lang = texts.lang ?? 'pt-PT';

// Substitui {nome} pelos valores dados: format('Acendeste {n} torres', { n: 26 }).
export const format = (s, values) => s.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');

export default texts;
