// Normalize the original black-and-white engravings for native template tinting.
// Some hatching uses grey pixels rather than transparency (notably Compline).
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const output = fileURLToPath(new URL('../widget-plates/', import.meta.url));
await mkdir(output,{recursive:true});
for (const name of ['lectern','angelus','mercy','compline']) {
  const src = fileURLToPath(new URL('../../public/plates/' + name + '.webp',import.meta.url));
  const {data, info:{width,height}} = await sharp(src).resize({width:600,withoutEnlargement:true})
    .toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  for (let i=0; i<data.length; i+=4) {
    const grey = .2126*data[i] + .7152*data[i+1] + .0722*data[i+2];
    data[i+3] = Math.round(data[i+3]*(1-grey/255));
    data[i] = data[i+1] = data[i+2] = 0;
  }
  await sharp(data,{raw:{width,height,channels:4}}).png({compressionLevel:9}).toFile(output+name+'.png');
}
