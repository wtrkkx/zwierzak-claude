// Zamienia cyfry na polskie słowa, bo głos czyta je niepewnie ("2026" jako "2006").
const ONES = ['zero', 'jeden', 'dwa', 'trzy', 'cztery', 'pięć', 'sześć', 'siedem', 'osiem', 'dziewięć', 'dziesięć', 'jedenaście', 'dwanaście', 'trzynaście', 'czternaście', 'piętnaście', 'szesnaście', 'siedemnaście', 'osiemnaście', 'dziewiętnaście'];
const TENS = ['', '', 'dwadzieścia', 'trzydzieści', 'czterdzieści', 'pięćdziesiąt', 'sześćdziesiąt', 'siedemdziesiąt', 'osiemdziesiąt', 'dziewięćdziesiąt'];
const HUNDREDS = ['', 'sto', 'dwieście', 'trzysta', 'czterysta', 'pięćset', 'sześćset', 'siedemset', 'osiemset', 'dziewięćset'];
const GROUPS = [null, ['tysiąc', 'tysiące', 'tysięcy'], ['milion', 'miliony', 'milionów'], ['miliard', 'miliardy', 'miliardów']];
const HOURS = ['zero', 'pierwsza', 'druga', 'trzecia', 'czwarta', 'piąta', 'szósta', 'siódma', 'ósma', 'dziewiąta', 'dziesiąta', 'jedenasta', 'dwunasta', 'trzynasta', 'czternasta', 'piętnasta', 'szesnasta', 'siedemnasta', 'osiemnasta', 'dziewiętnasta', 'dwudziesta', 'dwudziesta pierwsza', 'dwudziesta druga', 'dwudziesta trzecia'];

function form(n, [one, few, many]) {
  if (n === 1) return one;
  return n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? few : many;
}
function below1000(n) {
  const rest = n % 100;
  return [HUNDREDS[Math.floor(n / 100)], ...(rest < 20 ? [rest ? ONES[rest] : ''] : [TENS[Math.floor(rest / 10)], rest % 10 ? ONES[rest % 10] : ''])].filter(Boolean).join(' ');
}
function words(n) {
  if (n === 0) return ONES[0];
  const out = [];
  for (let i = GROUPS.length - 1; i >= 0; i--) {
    const part = Math.floor(n / 1000 ** i) % 1000;
    if (!part) continue;
    if (!i) out.push(below1000(part));
    else out.push(part === 1 ? GROUPS[i][0] : `${below1000(part)} ${form(part, GROUPS[i])}`);
  }
  return out.join(' ');
}
const digits = (s) => [...s].map((d) => ONES[d]).join(' ');
// Długie numery i te z zerem na początku czyta się cyfra po cyfrze.
const whole = (s) => (s.length > 12 || (s.length > 1 && s[0] === '0') ? digits(s) : words(Number(s)));

function readNumbers(text) {
  return text
    .replace(/(?<![\d.:,])([01]?\d|2[0-3]):([0-5]\d)(?![\d:])/g, (_, h, m) => `${HOURS[Number(h)]}${m === '00' ? '' : ` ${m[0] === '0' ? digits(m) : words(Number(m))}`}`)
    .replace(/(?<=\d)[  ](?=\d{3}(?!\d))/g, '')
    // Wersje, np. 5.6 albo 1.3.0
    .replace(/(?<![\d,])\d+(?:\.\d+)+(?![\d,])/g, (v) => v.split('.').map(whole).join(' kropka '))
    .replace(/(\d+),(\d+)/g, (_, a, b) => `${whole(a)} przecinek ${whole(b)}`)
    .replace(/(^|[\s(])-(?=\d)/g, '$1minus ')
    .replace(/(\p{L})?(\d+)(\p{L})?/gu, (_, a, n, b) => `${a ? `${a} ` : ''}${whole(n)}${b ? ` ${b}` : ''}`);
}

module.exports = { readNumbers };
