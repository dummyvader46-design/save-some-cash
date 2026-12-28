// The example call beside the product box, and the story's entrance. Nothing here is a real call.
const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const inr = n => '₹' + n.toLocaleString('en-IN');
const CALLS = [
  ['Sharma Electronics', [['us', 'नमस्ते जी, mixer grinder stock में है?'], ['them', 'हाँ जी, 4,200 का है।', 4200], ['us', '3,600 में दे देंगे?'], ['them', 'चलो, 3,650 last price.', 3650]]],
  ['Velachery Mobiles', [['us', 'வணக்கம், power bank இருக்கா?'], ['them', 'இருக்கு. 1,800 ஆகும்.', 1800], ['us', '1,500-க்கு தர முடியுமா?'], ['them', 'சரி, 1,550-க்கு எடுத்துக்கோங்க.', 1550]]],
  ['Jayanagar Home Store', [['us', 'ನಮಸ್ಕಾರ, pressure cooker ಇದೆಯಾ?'], ['them', 'ಇದೆ. 2,400 ಆಗುತ್ತೆ.', 2400], ['us', '2,000-ಕ್ಕೆ ಕೊಡ್ತೀರಾ?'], ['them', 'ಆಯ್ತು, 2,100 ಕೊಡಿ.', 2100]]],
];
const card = document.querySelector('.live-call');
let seen = !('IntersectionObserver' in window);
const wait = ms => new Promise(r => setTimeout(r, ms));
// no point playing to nobody
const watched = async () => { while (document.hidden || !seen) await wait(500); };
function line([who, text, price]) {
  const p = document.createElement('p');
  p.className = who;
  p.textContent = text;
  $('liveLines').append(p);
  if ($('liveLines').children.length > 5) $('liveLines').firstChild.remove();
  if (!price) return;
  if ($('liveNow').textContent !== '–') $('liveWas').textContent = $('liveNow').textContent;
  $('liveNow').textContent = inr(price);
  $('liveNow').classList.remove('pop');
  void $('liveNow').offsetWidth;
  $('liveNow').classList.add('pop');
}
function open(name) {
  card.classList.remove('done');
  $('liveShop').textContent = name;
  $('liveState').textContent = 'Calling…';
  $('liveLines').replaceChildren();
  $('liveWas').textContent = '';
  $('liveNow').textContent = '–';
}
const close = lines => {
  card.classList.add('done');
  const said = lines.map(l => l[2]).filter(Boolean);
  $('liveState').textContent = `Done. ${inr(said[0] - said.at(-1))} bargained off`;
};
(async () => {
  if (still) { open(CALLS[0][0]); CALLS[0][1].forEach(line); return close(CALLS[0][1]); }
  for (let i = 0; ; i = (i + 1) % CALLS.length) {
    const [name, lines] = CALLS[i];
    open(name);
    await wait(1500);
    $('liveState').textContent = 'On the call';
    for (const l of lines) { await watched(); line(l); await wait(l[0] === 'us' ? 1700 : 1900); }
    close(lines);
    await wait(2800);
    await watched();
  }
})();
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe($('live'));
  // the button in the corner waits until the same choice in the box has scrolled away
  new IntersectionObserver(([e]) => $('chatOpen').classList.toggle('aside', e.isIntersecting)).observe(document.querySelector('.tell'));
  const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && (e.target.classList.add('in'), io.unobserve(e.target))), { threshold: 0.2 });
  document.querySelectorAll('.step').forEach(s => io.observe(s));
} else document.body.classList.add('still');
