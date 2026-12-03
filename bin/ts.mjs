// Node se niega a quitar los tipos de los .ts que están dentro de node_modules,
// que es donde vive mini-git tras `npm install -g`. Este gancho los quita él.
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// stripTypeScriptTypes avisa de que es experimental: ese aviso no le sirve a quien usa mini-git.
const emitWarning = process.emitWarning;
process.emitWarning = function (warning, ...rest) {
  if (String(warning?.message ?? warning).includes('stripTypeScriptTypes')) return;
  return emitWarning.call(this, warning, ...rest);
};

registerHooks({
  load(url, context, next) {
    if (!url.startsWith('file:') || !url.endsWith('.ts')) return next(url, context);
    const source = stripTypeScriptTypes(readFileSync(fileURLToPath(url), 'utf8'));
    return { format: 'module', source, shortCircuit: true };
  },
});
