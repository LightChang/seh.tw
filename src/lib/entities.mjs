// HTML 實體 → 字元。資料清理層（transform/normalize/_lib.mjs 的 stripHtml、transform/emit-md.mjs 的
// htmlToText）與卡片摘要（inspire.mjs 的 blurbOf）共用同一份。
//
// 來源的說明文字常是 HTML 片段，原本只解 nbsp／lt／gt／quot／amp 五種，
// 「1952&ndash;2023」數字編碼的引號就原樣印在頁面上（2026-12-24 實測 398 個檔）。
// 認不得的名稱原樣保留：寧可留著看得出來，也不要猜。

const NAMED = {
  nbsp: ' ', ensp: ' ', emsp: ' ', thinsp: ' ', lt: '<', gt: '>', quot: '"', apos: "'",
  shy: '', zwj: '‍', zwnj: '', lrm: '', rlm: '',
  ndash: '–', mdash: '—', hellip: '…', middot: '·', bull: '•', times: '×', divide: '÷', plusmn: '±',
  lsquo: '‘', rsquo: '’', sbquo: '‚', ldquo: '“', rdquo: '”', bdquo: '„', laquo: '«', raquo: '»', lsaquo: '‹', rsaquo: '›',
  larr: '←', uarr: '↑', rarr: '→', darr: '↓', harr: '↔', rArr: '⇒',
  copy: '©', reg: '®', trade: '™', deg: '°', sect: '§', para: '¶', dagger: '†', Dagger: '‡', permil: '‰',
  prime: '′', Prime: '″', oline: '‾', frasl: '⁄', minus: '−', infin: '∞', ne: '≠', le: '≤', ge: '≥', asymp: '≈', radic: '√', loz: '◊',
  hearts: '♥', spades: '♠', clubs: '♣', diams: '♦',
  cent: '¢', pound: '£', yen: '¥', euro: '€', curren: '¤', brvbar: '¦', uml: '¨', macr: '¯', acute: '´', cedil: '¸', not: '¬', micro: 'µ',
  ordf: 'ª', ordm: 'º', sup1: '¹', sup2: '²', sup3: '³', frac14: '¼', frac12: '½', frac34: '¾', iexcl: '¡', iquest: '¿', circ: 'ˆ', tilde: '˜',
  szlig: 'ß', AElig: 'Æ', aelig: 'æ', OElig: 'Œ', oelig: 'œ', Oslash: 'Ø', oslash: 'ø', Aring: 'Å', aring: 'å',
  ETH: 'Ð', eth: 'ð', THORN: 'Þ', thorn: 'þ', fnof: 'ƒ',
};
// 帶符號的拉丁字母（&eacute; &Ouml; &scaron;…）：字母＋附加符號合成，不必逐一列
const MARK = { grave: '̀', acute: '́', circ: '̂', tilde: '̃', uml: '̈', caron: '̌', cedil: '̧' };
const GREEK = 'Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda Mu Nu Xi Omicron Pi Rho Sigma Tau Upsilon Phi Chi Psi Omega'.split(' ');
GREEK.forEach((n, i) => {
  const c = 0x391 + i + (i >= 17 ? 1 : 0);   // U+03A2 是空號
  NAMED[n] = String.fromCodePoint(c);
  NAMED[n.toLowerCase()] = String.fromCodePoint(c + 32);
});

function one(m, body) {
  if (body[0] === '#') {
    const n = /^#x/i.test(body) ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
    if (!(n > 0 && n <= 0x10ffff) || (n >= 0xd800 && n <= 0xdfff)) return m;
    if (n === 160) return ' ';
    return n < 32 && n !== 9 && n !== 10 ? '' : String.fromCodePoint(n);
  }
  if (Object.hasOwn(NAMED, body)) return NAMED[body];
  const l = body.match(/^([A-Za-z])(grave|acute|circ|tilde|uml|caron|cedil)$/);
  return l ? (l[1] + MARK[l[2]]).normalize('NFC') : m;
}

const RE = /&(#\d{1,7}|#x[0-9a-f]{1,6}|[A-Za-z][A-Za-z0-9]{1,11});/gi;

/** 解一次；`&amp;` 最後才解，之後再補一輪，處理來源重複編碼的「&amp;ndash;」。&amp;lt; 只還原成 &lt; 的字面，不會變成標籤。 */
export function decodeEntities(input) {
  const s = String(input ?? '');
  if (!s.includes('&')) return s;
  return s.replace(RE, (m, b) => (b === 'amp' ? m : one(m, b)))
    .replace(/&amp;/g, '&')
    .replace(RE, (m, b) => (/^(lt|gt|amp|#0*(60|62|38)|#x0*(3c|3e|26))$/i.test(b) ? m : one(m, b)));
}
