// Copia o tdw-ware (a outra iteração da equipa para a TDW JAM) para public/tdw-ware/, para o SINAL o abrir.
// O repositório do tdw-ware é privado, por isso o build vem de um clone local e é guardado neste repositório.
// Uso: npm run sync:tdw-ware -- <caminho para o clone do tdw-ware>
import { execSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(process.argv[2] ?? join(root, '../tdw-ware'));
const target = join(root, 'public/tdw-ware');

if (!existsSync(join(source, 'package.json'))) {
  console.error(`Não encontrei o tdw-ware em ${source}. Passa o caminho do clone: npm run sync:tdw-ware -- <caminho>`);
  process.exit(1);
}

const run = (cmd) => execSync(cmd, { cwd: source, stdio: 'inherit' });
if (!existsSync(join(source, 'node_modules'))) run('npm ci');
run('npm run build');

const dist = join(source, 'dist');
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

// O build copia a pasta public inteira (os pacotes completos da Kenney e os WAV originais da música).
// Só ficam os recursos cujo nome aparece no código do jogo.
const bundle = walk(join(dist, 'assets'))
  .filter((f) => dirname(f) === join(dist, 'assets') && /\.(js|css)$/.test(f))
  .map((f) => readFileSync(f, 'utf8'))
  .join('\n');

rmSync(target, { recursive: true, force: true });
let kept = 0;
let dropped = 0;
let bytes = 0;
for (const file of walk(dist)) {
  const rel = relative(dist, file);
  // Ficam sempre a página e os ficheiros gerados pelo build; o resto só se o código o referir.
  const isBuilt = dirname(file) === dist || (dirname(file) === join(dist, 'assets') && /\.(js|css)$/.test(file));
  const name = basename(file, extname(file));
  const quoted = ['`', "'", '"'].some((q) => bundle.includes(`${q}${name}${q}`));
  if (isBuilt || quoted || bundle.includes(rel.replaceAll('\\', '/'))) {
    cpSync(file, join(target, rel));
    kept++;
    bytes += statSync(file).size;
  } else {
    dropped++;
  }
}
console.log(`tdw-ware copiado para public/tdw-ware: ${kept} ficheiros (${(bytes / 1e6).toFixed(1)} MB), ${dropped} não usados ficaram de fora.`);
