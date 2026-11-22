// Cargador (decisión D003): trae las partes listadas en src/parts.json, las concatena en orden
// y las ejecuta como un único módulo. Mismo comportamiento que tener todo en un archivo,
// pero cada cuadra o sistema vive en su propio archivo para trabajar en paralelo.
// Los errores en consola apuntan a "plaza.js:<línea>": `node tools/where.mjs <línea>` dice en qué archivo está.
const base = new URL('./', import.meta.url);
const parts = await (await fetch(new URL('parts.json', base), { cache: 'no-store' })).json();
const texts = await Promise.all(parts.map(p => fetch(new URL(p, base), { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('No se pudo cargar src/' + p); return r.text(); })));
const code = parts.map((p, i) => `// ==== src/${p} ====\n${texts[i].replace(/\r\n/g, '\n').replace(/\n$/, '')}`).join('\n') + '\n//# sourceURL=plaza.js\n';
await import(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
