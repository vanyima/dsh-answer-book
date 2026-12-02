import fs from 'node:fs';

const source = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8');

function grab(name) {
  const head = `const ${name} = [`;
  const start = source.indexOf(head) + head.length;
  const end = source.indexOf('\n    ];', start);
  return source.slice(start, end);
}

const zh = Function(`return [${grab('ANSWERS_ZH')}];`)();
const en = Function(`return [${grab('ANSWERS_EN')}];`)();

const problems = [];
for (const [label, list] of [['ZH', zh], ['EN', en]]) {
  const seen = new Set();
  for (const item of list) {
    if (!item.t) problems.push(`${label}: empty answer`);
    if (item.hl && !item.t.includes(item.hl)) {
      problems.push(`${label}: highlight "${item.hl}" is not in "${item.t}"`);
    }
    const key = `${item.who || ''}\u0000${item.t}`;
    if (seen.has(key)) problems.push(`${label}: duplicate "${item.t}"`);
    seen.add(key);
  }
}

const voices = new Set(zh.map((item) => item.who || '它说'));
console.log(`zh ${zh.length} · en ${en.length} · voices ${voices.size}`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
} else {
  console.log('answers ok');
}
