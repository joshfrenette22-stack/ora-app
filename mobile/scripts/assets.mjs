// Draw the store icons, the phone icons and the launch picture from the website's own
// icon (src/app/pwIcon.tsx), so the phone, the car and the website always show the same one.
import { createElement as h } from 'react';
import { ImageResponse } from 'next/og.js';
import sharp from 'sharp';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
const ts = createRequire(resolve('../package.json'))('typescript');
const drawn = resolve('scripts/.pwIcon.mjs');
writeFileSync(drawn, ts.transpileModule(readFileSync('../src/app/pwIcon.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
const { IconArt, PAPER } = await import(drawn).finally(() => rmSync(drawn));
const fonts = [{name:'Uncial Antiqua',data:readFileSync('../src/app/picture-parts/UncialAntiqua-Regular.ttf'),weight:400,style:'normal'}];
/** The icon on a square of paper, `scale` of its width. */
async function render(width,scale,props) {
  const art = h('div',{style:{width:'100%',height:'100%',display:'flex',alignItems:'center',justifyContent:'center',background:PAPER}},h(IconArt,{size:Math.round(width*scale),...props}));
  return Buffer.from(await new ImageResponse(art,{width,height:width,fonts}).arrayBuffer());
}
const ios = 'ios/App/App/Assets.xcassets';
const android = 'android/app/src/main/res';
mkdirSync('store/icons',{recursive:true});
const app = await render(1024,1);
// Android cuts these two to a circle or another shape: the letter stands alone, as on the board.
const round = await render(512,1,{border:false});
const adaptive = await render(512,2/3,{border:false});
for (const [size, path] of [[1024,ios+'/AppIcon.appiconset/AppIcon-512@2x.png'],[1024,'store/icons/apple.png'],[512,'store/icons/galaxy.png']])
  await sharp(app).resize(size).removeAlpha().png().toFile(path);
const splash = await sharp(await render(2732,0.19,{border:false})).removeAlpha().png().toBuffer();
for(const name of readdirSync(ios+'/Splash.imageset')) if(name.endsWith('.png')) writeFileSync(ios+'/Splash.imageset/'+name,splash);
for(const [density,size] of Object.entries({mdpi:48,hdpi:72,xhdpi:96,xxhdpi:144,xxxhdpi:192})) {
  const dir = android+'/mipmap-'+density;
  await sharp(app).resize(size).png().toFile(dir+'/ic_launcher.png');
  await sharp(round).resize(size).composite([{input:Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${size/2}" cy="${size/2}" r="${size/2}"/></svg>`),blend:'dest-in'}]).png().toFile(dir+'/ic_launcher_round.png');
  await sharp(adaptive).resize(Math.round(size*2.25)).png().toFile(dir+'/ic_launcher_foreground.png');
}
