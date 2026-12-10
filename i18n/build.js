#!/usr/bin/env node
/*
 * Zambujeira · Tide & Moon — gerador das versões em inglês, alemão e francês.
 *
 * O português é a fonte: index.html, ar.html e os ficheiros js/ com nome "nome.hash.js".
 * Este script lê esses ficheiros, troca cada texto visível pela tradução que estiver em
 * i18n/en.json, de.json e fr.json (chave = texto em português) e escreve:
 *   en.html  de.html  fr.html          → zambujeira.pt/en, /de, /fr
 *   ar-en.html  ar-de.html  ar-fr.html → céu em realidade aumentada
 *   js/<nome>.<língua>.<hash>.js       → scripts traduzidos (nome novo sempre que mudam)
 *   sw.js, sitemap.xml                 → atualizados com as páginas novas
 * Textos sem tradução ficam em português e vão para i18n/falta-<língua>.json.
 *
 * Uso:  cd i18n && npm install && node build.js            (gera tudo)
 *       node build.js --chaves                              (só lista os textos: i18n/chaves.json)
 */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const acorn = require('acorn'), walk = require('acorn-walk');
const PAG = require('./paginas.js');   // páginas-guia (marés, pesca, trilho) nas 4 línguas

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://zambujeira.pt';
const LANGS = {
  en: { loc: 'en-GB', og: 'en_GB', nome: 'English' },
  de: { loc: 'de-DE', og: 'de_DE', nome: 'Deutsch' },
  fr: { loc: 'fr-FR', og: 'fr_FR', nome: 'Français' },
};
const RUMOS = { en: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], de: ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'], fr: ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'] };
const DIAS = {
  en: { Dom: 'Sun', Seg: 'Mon', Ter: 'Tue', Qua: 'Wed', Qui: 'Thu', Sex: 'Fri', 'Sáb': 'Sat' },
  de: { Dom: 'So', Seg: 'Mo', Ter: 'Di', Qua: 'Mi', Qui: 'Do', Sex: 'Fr', 'Sáb': 'Sa' },
  fr: { Dom: 'dim.', Seg: 'lun.', Ter: 'mar.', Qua: 'mer.', Qui: 'jeu.', Sex: 'ven.', 'Sáb': 'sam.' },
};
const PAGES = [
  { src: 'index.html', out: l => `${l}.html`, url: l => `/${l}`, pt: '/' },
  { src: 'ar.html', out: l => `ar-${l}.html`, url: l => `/ar-${l}`, pt: '/ar' },
];
const ONLY_KEYS = process.argv.includes('--chaves');

/* ---------- o que é texto para traduzir ---------- */
const PT = /[ãõçáéíóúâêôàÃÕÇÁÉÍÓÚÂÊÔÀ]/;
// (lista antiga, já não usada)
const PALAVRAS = /^(janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|domingo|segunda|terça|quarta|quinta|sexta|sábado|hoje|amanhã|ontem|norte|nordeste|leste|sueste|sul|sudoeste|oeste|noroeste|noite|dia|manhã|tarde|madrugada|maré|sol|chuva|chuvisco|aguaceiros|vento|aberto|aberta|fechado|fechada|agora|hora|forte|fraca|média|equilíbrio|bóia|férias|folga|nublado|limpo|nevoeiro|trovoada|neve|mar|céu|estimada|estimado|provisório|provisória|minguante|crescente|cheia|nova|cedo|nuvens|calmo|perigoso|grande|pequeno|subir|descer|enchente|vazante)$/i;

/* palavras portuguesas conhecidas: as dos textos já traduzidos e uma base fixa */
const BASE = 'a o e de da do das dos em no na nos nas um uma com sem por para pelo pela ao aos à às até que se mais menos muito pouco já ainda só não sim hoje amanhã ontem agora dia dias noite tarde manhã madrugada hora horas mês ano alto alta baixo baixa meia cerca maré marés mar lua sol céu chuva vento pesca praia água ver abrir fechar melhor pior janela previsão aberto fechado nasce põe sobe desce subir descer próxima próximo ou'.split(' ');
let CORPUS = new Set(BASE);
const KEYS = new Set();   // textos já no dicionário contam sempre como texto
function loadCorpus() {
  for (const l of ['en', 'de', 'fr']) {
    const f = path.join(__dirname, `${l}.json`); if (!fs.existsSync(f)) continue;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const k of Object.keys(d)) KEYS.add(k);
    for (const [k, v] of Object.entries(d)) if (v !== k) for (const w of k.replace(/<[^>]*>/g, ' ').toLowerCase().match(/[a-zà-ÿ]{3,}/g) || []) CORPUS.add(w);
  }
}
function prose(text) {
  if (KEYS.has(String(text))) return true;
  const t = String(text).replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\{\d+!?\}/g, ' ').replace(/\s+/g, ' ').trim();
  if (!/[A-Za-zÀ-ÿ]{2}/.test(t)) return false;
  if (/^(https?:|\/|\.\/|data:|#[\w-]|tel:|mailto:)\S*$/.test(String(text).trim().replace(/\{\d+!?\}/g, 'X'))) return false;            // endereços
  if (/^[\w.-]+\.(js|webp|png|jpg|svg|json|woff2?|html)$/.test(t)) return false;              // ficheiros
  if (/^(rgba?|hsla?|translate|rotate|scale|matrix|url|var|calc|linear-gradient|radial-gradient)\(/.test(t)) return false;
  if (/^[\d\s.,:%°+\-−–/()kmhsMBG·]+$/.test(t)) return false;
  const code = /[{}]|;\S|=>|\b(function|return|const|let|var|uniform|vec[234]|float|void)\b/.test(t);
  if (PT.test(t)) return true;                                                               // tem acentos portugueses
  if (code) return false;
  const words = t.toLowerCase().match(/[a-zà-ÿ]{2,}/g) || [];
  if (words.some(w => CORPUS.has(w))) return true;
  if (/\d\s+a\s+\d/.test(t)) return true;   // "0,16 a 0,20 mm"
  if (/^[A-ZÀ-Ú][a-zà-ÿ]+$/.test(t)) return true;                                           // "Hoje", "Tempo"
  return false;
}

const SKIP_CALLS = new Set(['querySelector', 'querySelectorAll', 'getElementById', 'getElementsByClassName', 'closest', 'matches',
  'getAttribute', 'removeAttribute', 'hasAttribute', 'toggleAttribute', 'addEventListener', 'removeEventListener', 'createElement', 'createElementNS',
  'add', 'remove', 'toggle', 'contains', 'getItem', 'setItem', 'removeItem', 'includes', 'indexOf', 'lastIndexOf', 'startsWith', 'endsWith', 'split',
  'replace', 'replaceAll', 'test', 'match', 'matchAll', 'dispatchEvent', 'postMessage', 'fetch', 'getContext', 'setProperty', 'getPropertyValue',
  'RegExp', 'Event', 'CustomEvent', 'has', 'get', 'delete', 'search', 'padStart', 'padEnd', 'getExtension', 'log', 'warn', 'error', 'info', 'debug',
  'DateTimeFormat', 'toLocaleString', 'toLocaleDateString', 'toLocaleTimeString', 'localeCompare', 'NumberFormat', 'getUniformLocation', 'getAttribLocation']);
const ID_PROPS = /^(className|id|cssText|src|href|type|name|cursor|display|background|color|font|transform|width|height|filter|opacity|textAlign|textBaseline|fillStyle|strokeStyle|lineCap|lineJoin|globalCompositeOperation|crossOrigin|preload|value|key|code)$/;
const ID_KEYS = new Set(['w', 'tipo', 'q', 'src', 'img', 'id', 'cls', 'key', 'slug']);
const NO_TRANSLATE = new Set(['lua', 'mar', 'pesca', 'hoje_', 'Europe/Lisbon']);

/* ---------- JavaScript: troca literais e template strings ---------- */
function jsTranslate(src, dict, seen, where) {
  let ast;
  try { ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true, allowHashBang: true }); }
  catch (e) { throw new Error(`${where}: não consegui ler o JavaScript (${e.message})`); }
  const edits = [];
  const consider = (node, anc, key, kind) => {
    const parent = anc[anc.length - 2];
    if (!parent) return;
    if (parent.type === 'TaggedTemplateExpression') return;
    if (parent.type === 'BinaryExpression' && /^(===|!==|==|!=|in|instanceof)$/.test(parent.operator)) return;
    if (parent.type === 'SwitchCase' && parent.test === node) return;
    if (parent.type === 'Property' && parent.key === node) return;
    if (parent.type === 'MemberExpression' && parent.property === node) return;
    if (parent.type === 'ExpressionStatement') return;
    if (parent.type === 'Property' && parent.value === node && ID_KEYS.has(parent.key.name || parent.key.value)) return;
    if (parent.type === 'ImportExpression') return;
    if (parent.type === 'CallExpression' || parent.type === 'NewExpression') {
      const c = parent.callee, name = c.type === 'MemberExpression' ? (c.property.name || c.property.value) : c.name;
      if (SKIP_CALLS.has(name)) return;
      if ((name === 'setAttribute' || name === 'insertAdjacentHTML' || name === 'set') && parent.arguments[0] === node) return;
    }
    if (parent.type === 'AssignmentExpression' && parent.left.type === 'MemberExpression' && parent.right === node) {
      const p = parent.left.property.name;
      if (p && ID_PROPS.test(p) && !PT.test(key)) return;
    }
    if (NO_TRANSLATE.has(key) || !prose(key)) return;
    seen.add(key);
    const tr = dict && Object.prototype.hasOwnProperty.call(dict, key) ? resolveTr(key, dict[key]) : null;
    if (tr === null || tr === key) return;
    if (kind === 'lit') edits.push({ s: node.start, e: node.end, fn: () => JSON.stringify(tr) });
    else {
      // {n} = valor da expressão n; {n!} = expressão usada no português mas omitida nesta língua (ex.: plural "s")
      const n = node.expressions.length, parts = tr.split(/\{(\d+!?)\}/);
      const used = new Set(parts.filter((_, i) => i % 2).map(x => parseInt(x)));
      for (let i = 0; i < n; i++) if (!used.has(i)) { console.warn(`  ! ${where}: a tradução de «${key.slice(0, 60)}» perdeu {${i}}`); return; }
      edits.push({
        s: node.start, e: node.end, fn: () => '`' + parts.map((p, i) => i % 2
          ? (p.endsWith('!') ? '' : '${' + render(node.expressions[+p].start, node.expressions[+p].end) + '}')
          : p.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')).join('') + '`'
      });
    }
  };
  walk.ancestor(ast, {
    Literal(node, anc) { if (typeof node.value === 'string') consider(node, anc, node.value, 'lit'); },
    TemplateLiteral(node, anc) {
      const key = node.quasis.map((q, i) => q.value.cooked + (i < node.expressions.length ? `{${i}}` : '')).join('');
      consider(node, anc, key, 'tpl');
    },
  });
  edits.sort((a, b) => a.s - b.s || b.e - a.e);
  function render(start, end) {
    let out = '', pos = start;
    for (const ed of edits) {
      if (ed.s < pos || ed.e > end) continue;   // fora ou dentro de outro já tratado
      out += src.slice(pos, ed.s) + ed.fn();
      pos = ed.e;
    }
    return out + src.slice(pos, end);
  }
  return render(0, src.length);
}

/* ---------- HTML: texto, atributos e scripts em linha ---------- */
const INLINE = new Set(['a', 'b', 'strong', 'em', 'i', 'small', 'span', 'br', 'abbr', 'sup', 'sub', 'time', 'u', 'mark', 'code', 's', 'q', 'wbr', 'kbd']);
const VOID = new Set(['br', 'wbr']);
const META_TXT = /^(description|og:title|og:description|og:image:alt|og:site_name|twitter:title|twitter:description|twitter:image:alt|apple-mobile-web-app-title|application-name)$/;
const norm = s => s.replace(/\s+/g, ' ').trim();
/* uma tradução é texto, ou {r:[[pt,tradução],...]} para trocar só pedaços (útil em blocos com muita marcação) */
function resolveTr(key, v) {
  if (v === undefined || v === null) return null;
  if (typeof v === 'string') return v;
  if (v.r) { let s = key; for (const [a, b] of v.r) { if (!s.includes(a)) console.warn(`  ! pedaço «${a.slice(0, 50)}» não existe em «${key.slice(0, 50)}»`); s = s.split(a).join(b); } return s; }
  return null;
}
const look = (dict, seen, key) => { seen.add(key); return dict && Object.prototype.hasOwnProperty.call(dict, key) ? resolveTr(key, dict[key]) : null; };

function htmlTranslate(html, dict, seen, where) {
  const re = /<!--[\s\S]*?-->|<(script|style|textarea)\b[^>]*>[\s\S]*?<\/\1\s*>|<svg\b[\s\S]*?<\/svg\s*>|<\/?[a-zA-Z][^>]*>|[^<]+|</g;
  const toks = []; let m;
  while ((m = re.exec(html))) toks.push(m[0]);
  const out = [];
  let run = [];
  const tagName = t => (t.match(/^<\/?([a-zA-Z0-9-]+)/) || [])[1]?.toLowerCase();
  const isInline = t => t[0] === '<' && !t.startsWith('<!') && INLINE.has(tagName(t));
  const flush = () => {
    if (!run.length) return;
    const txtIdx = run.map((t, i) => (t[0] !== '<' && t.trim()) ? i : -1).filter(i => i >= 0);
    if (!txtIdx.length) { out.push(...run.map(t => t[0] === '<' ? attrTranslate(t, dict, seen) : t)); run = []; return; }
    let a = txtIdx[0], b = txtIdx[txtIdx.length - 1];
    while (a > 0 && (isInline(run[a - 1]) && !run[a - 1].startsWith('</') || (run[a - 1][0] !== '<' && !run[a - 1].trim() && a - 1 > 0 && isInline(run[a - 2]) && !run[a - 2].startsWith('</')))) a--;
    while (b < run.length - 1 && isInline(run[b + 1]) && run[b + 1].startsWith('</')) b++;
    // equilíbrio das etiquetas dentro do segmento
    const st = []; let ok = true;
    for (let i = a; i <= b; i++) {
      const t = run[i]; if (t[0] !== '<') continue; const n = tagName(t); if (VOID.has(n)) continue;
      if (t.startsWith('</')) { if (st.pop() !== n) { ok = false; break; } } else if (!t.endsWith('/>')) st.push(n);
    }
    if (st.length) ok = false;
    const seg = run.slice(a, b + 1).map(t => t[0] === '<' ? attrTranslate(t, dict, seen) : t).join('');
    const lead = run[a][0] !== '<' ? run[a].match(/^\s*/)[0] : '';
    const trail = run[b][0] !== '<' ? run[b].match(/\s*$/)[0] : '';
    const key = norm(seg);
    out.push(...run.slice(0, a).map(t => t[0] === '<' ? attrTranslate(t, dict, seen) : t));
    if (ok && prose(key)) {
      const tr = look(dict, seen, key);
      out.push(tr !== null ? lead + tr + trail : seg);
    } else {
      // segmento desequilibrado ou sem texto: traduz pedaço a pedaço
      for (let i = a; i <= b; i++) {
        const t = run[i];
        if (t[0] === '<') { out.push(attrTranslate(t, dict, seen)); continue; }
        const k = norm(t);
        if (!k || !prose(k)) { out.push(t); continue; }
        const tr = look(dict, seen, k);
        out.push(tr !== null ? t.match(/^\s*/)[0] + tr + t.match(/\s*$/)[0] : t);
      }
    }
    out.push(...run.slice(b + 1).map(t => t[0] === '<' ? attrTranslate(t, dict, seen) : t));
    run = [];
  };
  for (const t of toks) {
    if (t[0] !== '<' || isInline(t)) { run.push(t); continue; }
    flush();
    if (/^<script\b/i.test(t)) {
      const open = t.match(/^<script\b[^>]*>/i)[0], body = t.slice(open.length, t.length - '</script>'.length);
      if (/src=/.test(open) || !body.trim()) out.push(t);
      else if (/application\/ld\+json/.test(open)) out.push(open + jsonldTranslate(body, dict, seen) + '</script>');
      else out.push(open + jsTranslate(body, dict, seen, where + ' (script)') + '</script>');
    } else if (/^<(style|svg|!--)/i.test(t)) out.push(t);
    else if (/^<title\b/i.test(t)) out.push(t);
    else out.push(attrTranslate(t, dict, seen));
  }
  flush();
  // <title>texto</title> é tratado como texto normal porque <title> não é inline: o segmento já foi traduzido acima
  return out.join('');
}

function attrTranslate(tag, dict, seen) {
  if (tag[0] !== '<' || tag.startsWith('</')) return tag;
  const isMeta = /^<meta\b/i.test(tag);
  const metaName = isMeta ? ((tag.match(/\b(?:name|property)="([^"]+)"/) || [])[1] || '') : '';
  return tag.replace(/(\s)(alt|title|aria-label|placeholder|content|data-tip|data-label)="([^"]*)"/g, (all, sp, at, val) => {
    if (at === 'content' && !(isMeta && META_TXT.test(metaName))) return all;
    if (val.includes('${') || !prose(val)) return all;
    const tr = look(dict, seen, val);
    return tr !== null ? `${sp}${at}="${tr}"` : all;
  });
}

function jsonldTranslate(body, dict, seen) {
  let o; try { o = JSON.parse(body); } catch { return body; }
  const visit = v => {
    if (Array.isArray(v)) return v.map(visit);
    if (v && typeof v === 'object') { for (const k of Object.keys(v)) v[k] = (k === 'description' || k === 'alternateName' || k === 'name') && typeof v[k] === 'string' && prose(v[k]) ? (look(dict, seen, v[k]) ?? v[k]) : visit(v[k]); return v; }
    return v;
  };
  return '\n' + JSON.stringify(visit(o), null, 1) + '\n';
}

/* ---------- ficheiros ---------- */
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const write = (f, s) => fs.writeFileSync(path.join(ROOT, f), s);
/* data de hoje (Lisboa) no sitemap e no dateModified da página portuguesa */
const HOJE = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Lisbon' });
{ const ix = read('index.html'), nx = ix.replace(/"dateModified": "[0-9-]+"/, `"dateModified": "${HOJE}"`); if (nx !== ix) write('index.html', nx); }
const hash8 = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 8);
const JSNAME = /\b([A-Za-z0-9_-]+(?:\.min)?)\.([0-9a-f]{8})\.js\b/g;

function jsFilesOf(text) { const s = new Set(); for (const m of text.matchAll(JSNAME)) if (fs.existsSync(path.join(ROOT, 'js', m[0]))) s.add(m[0]); return s; }

function main() {
  loadCorpus();
  // todos os scripts usados pelas páginas (e os que os scripts carregam)
  const all = new Set();
  const queue = [...PAGES.flatMap(p => [...jsFilesOf(read(p.src))])];
  while (queue.length) { const f = queue.shift(); if (all.has(f)) continue; all.add(f); for (const g of jsFilesOf(read('js/' + f))) queue.push(g); }
  const vendor = f => /\.min\./.test(f);
  const ours = [...all].filter(f => !vendor(f));

  if (ONLY_KEYS) {
    const keys = new Map();
    const add = (where, set) => { for (const k of set) { if (!keys.has(k)) keys.set(k, []); keys.get(k).push(where); } };
    for (const f of ours) { const s = new Set(); jsTranslate(read('js/' + f), null, s, f); add(f, s); }
    for (const p of PAGES) { const s = new Set(); htmlTranslate(read(p.src), null, s, p.src); add(p.src, s); }
    const obj = {}; for (const [k, w] of keys) obj[k] = [...new Set(w)].join(' ');
    write('i18n/chaves.json', JSON.stringify(obj, null, 1));
    console.log(`${keys.size} textos em i18n/chaves.json`);
    return;
  }

  // limpa saídas antigas
  for (const f of fs.readdirSync(path.join(ROOT, 'js'))) if (/\.(en|de|fr)\.[0-9a-f]{8}\.js$/.test(f)) fs.unlinkSync(path.join(ROOT, 'js', f));

  const report = {};
  for (const [lang, L] of Object.entries(LANGS)) {
    const dictFile = path.join(__dirname, `${lang}.json`);
    const dict = fs.existsSync(dictFile) ? JSON.parse(fs.readFileSync(dictFile, 'utf8')) : {};
    const seen = new Set();
    const post = s => s
      .replace(/(?<!lang=)(["'])pt-PT\1/g, JSON.stringify(L.loc))   // não mexe em lang="pt-PT"/hreflang="pt-PT" (links para o português)
      .replace(/(["'])pt_PT\1/g, JSON.stringify(L.og))
      .replace(/href=(\\?["'])ar\1/g, `href=$1ar-${lang}$1`)
      .replace(/href=(\\?["'])\.\/\1/g, `href=$1/${lang}$1`)
      .replace(/https:\/\/www\.ipma\.pt\/pt\//g, 'https://www.ipma.pt/en/')
      // seletores que usam o texto de um aria-label: acompanham a tradução
      .replace(/\[aria-label=(\\?")([^"\\]+)\1\]/g, (m, q, t) => typeof dict[t] === 'string' ? `[aria-label=${q}${dict[t]}${q}]` : m)
      .split('["N","NE","E","SE","S","SO","O","NO"]').join(JSON.stringify(RUMOS[lang]))
      // dias da semana abreviados usados como chave (w:"Ter", {Dom:..}): troca-se em todo o lado de uma vez
      .replace(/\bw:"(Dom|Seg|Ter|Qua|Qui|Sex|Sáb)"/g, (m, a) => `w:${JSON.stringify(DIAS[lang][a])}`)
      .replace(/([{,])(Dom|Seg|Ter|Qua|Qui|Sex|Sáb):/g, (m, p, a) => `${p}${JSON.stringify(DIAS[lang][a])}:`)
      .replace(lang === 'en' ? /\.replace\((["'])\.\1,\s*(["']),\2\)/g : /^\b$/, '.replace(".",".")');
    // traduz scripts, depois troca nomes (as dependências primeiro, para os hashes ficarem certos)
    const body = {}; for (const f of ours) body[f] = post(jsTranslate(read('js/' + f), dict, seen, f));
    const name = {}; for (const f of all) if (vendor(f)) name[f] = f;
    const done = new Set();
    const resolve = (f, stack = []) => {
      if (done.has(f) || vendor(f)) return; if (stack.includes(f)) throw new Error('ciclo ' + stack.join(' > '));
      for (const g of jsFilesOf(body[f])) if (g !== f) resolve(g, [...stack, f]);
      let s = body[f]; for (const g of jsFilesOf(s)) if (name[g]) s = s.split(g).join(name[g]);
      body[f] = s; const base = f.replace(/\.[0-9a-f]{8}\.js$/, '');
      name[f] = `${base}.${lang}.${hash8(s)}.js`; write('js/' + name[f], s); done.add(f);
    };
    ours.forEach(f => resolve(f));

    for (const p of PAGES) {
      let h = htmlTranslate(read(p.src), dict, seen, p.src);
      h = post(h);
      for (const f of all) h = h.split(f).join(name[f]);
      h = h.replace(/<html lang="[^"]*"/, `<html lang="${lang}"`)
        .replace(/"inLanguage":\s*"pt-PT"/, `"inLanguage": "${L.loc}"`)
        .replace(/(<link rel="canonical" href=")[^"]*"/, `$1${SITE}${p.url(lang)}"`)
        .replace(/(<meta property="og:url" content=")[^"]*"/, `$1${SITE}${p.url(lang)}"`)
        .replace(/"url":\s*"https:\/\/zambujeira\.pt\/"/, `"url": "${SITE}${p.url(lang)}"`)
        .replace(/href="\/"(\s+id="arBack"|\s+class="back")/g, `href="/${lang}"$1`);
      write(p.out(lang), h);
    }
    const falta = [...seen].filter(k => !(k in dict));
    write(`i18n/falta-${lang}.json`, JSON.stringify(Object.fromEntries(falta.map(k => [k, ''])), null, 1));
    report[lang] = { textos: seen.size, traduzidos: seen.size - falta.length, falta: falta.length };
  }

  // páginas-guia geradas a partir dos dados já traduzidos
  const guias = PAG.gerar();
  console.log(`${guias.length} páginas-guia (marés, pesca, trilho)`);

  // sitemap com as línguas
  const alt = loc => ['pt-PT:/', 'pt:/', ...Object.keys(LANGS).map(l => `${l}:/${l}`), 'x-default:/'].map(x => { const [hl, u] = x.split(':'); return `<xhtml:link rel="alternate" hreflang="${hl}" href="${SITE}${u}"/>`; }).join('');
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">` +
    ['/', ...Object.keys(LANGS).map(l => '/' + l)].map(u => `<url><loc>${SITE}${u}</loc><lastmod>${HOJE}</lastmod><changefreq>daily</changefreq>${alt()}</url>`).join('') + PAG.sitemap(HOJE) + '</urlset>\n');

  // service worker: versão nova sempre que algo muda; as páginas das outras línguas guardam-se quando são visitadas
  const sw = read('sw.js');
  const core = JSON.parse(sw.match(/CORE=(\[[\s\S]*?\]);/)[1]).filter(u => !/^\/(en|de|fr|ar-(en|de|fr))$/.test(u));
  const pages = ['/', '/ar', ...Object.keys(LANGS).flatMap(l => [`/${l}`, `/ar-${l}`]), ...PAG.caminhos()];
  const coreNew = [...new Set(['/', '/ar', ...core.filter(u => !pages.includes(u)).filter(u => !u.startsWith('/js/') || fs.existsSync(path.join(ROOT, u)))])];
  for (const p of PAGES) for (const f of jsFilesOf(read(p.src))) if (!coreNew.includes('/js/' + f)) coreNew.push('/js/' + f);
  const ver = hash8(coreNew.join() + Object.keys(LANGS).map(l => PAGES.map(p => read(p.out(l))).join()).join() + PAGES.map(p => read(p.src)).join());
  write('sw.js', `/* Zambuja · modo sem rede. Gerado por i18n/build.js em cada publicação. */
const V="zambuja-${ver}",CORE=${JSON.stringify(coreNew)};
const PAGES=${JSON.stringify(pages)};
const pageKey=p=>{p=p.replace(/\\.html$/,"").replace(/\\/$/,"")||"/";if(p==="/index")p="/";return PAGES.includes(p)?p:null};
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(CORE.map(u=>c.add(new Request(u,{cache:"reload"})).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith("zambuja-")&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);if(u.origin!==location.origin||u.pathname.startsWith("/api/")||u.pathname.startsWith("/_vercel/"))return;
  /* ficheiros com impressão digital no nome nunca mudam: primeiro a cópia guardada */
  if(/^\\/(js|img|fonts)\\//.test(u.pathname)){e.respondWith(caches.match(r,{ignoreVary:!0}).then(m=>m||fetch(r).then(x=>{if(x.ok){const c=x.clone();caches.open(V).then(k=>k.put(r,c))}return x})));return}
  /* páginas: primeiro a rede (para chegar sempre a versão nova), com 3 s de espera; sem rede, a cópia guardada da mesma página */
  const key=pageKey(u.pathname)||(r.mode==="navigate"?"/":null);
  if(key){e.respondWith(new Promise(ok=>{let done=!1;const cached=()=>caches.match(key,{ignoreSearch:!0});
    const t=setTimeout(()=>cached().then(m=>{m&&!done&&(done=!0,ok(m))}),3000);
    fetch(r).then(x=>{clearTimeout(t);if(x.ok&&!x.redirected&&pageKey(u.pathname)){const c=x.clone();caches.open(V).then(k=>k.put(key,c))}done||(done=!0,ok(x))}).catch(()=>{clearTimeout(t);cached().then(m=>{done||(done=!0,ok(m||Response.error()))})})}));return}
  e.respondWith(caches.match(r).then(m=>m||fetch(r)));
});
`);
  console.table(report);
}
main();
