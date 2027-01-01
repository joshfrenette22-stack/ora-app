// Render the web app's existing icon theme at platform-specific dimensions.
import { createElement as h } from 'react';
import { ImageResponse } from 'next/og.js';
import sharp from 'sharp';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
const file = readFileSync('../public/illustrations/app-icon-crucifix.png');
async function render(width,height,scale) {
  const size = Math.round(Math.min(width,height)*scale);
  const icon = h('img',{src:'data:image/png;base64,'+file.toString('base64'),width:size,height:size,style:{filter:'invert(1) brightness(1.05) sepia(0.08)'}});
  const art = h('div',{style:{width:'100%',height:'100%',display:'flex',alignItems:'center',justifyContent:'center',background:'radial-gradient(circle at 50% 40%, #2A2410 0%, #1B1916 72%)'}},icon);
  return Buffer.from(await new ImageResponse(art,{width,height}).arrayBuffer());
}
const ios = 'ios/App/App/Assets.xcassets';
const android = 'android/app/src/main/res';
mkdirSync('store/icons',{recursive:true});
const app = await render(1024,1024,0.78);
const adaptive = await render(512,512,0.59);
for (const [size, path] of [[1024,ios+'/AppIcon.appiconset/AppIcon-512@2x.png'],[1024,'store/icons/apple.png'],[512,'store/icons/galaxy.png']])
  await sharp(app).resize(size).removeAlpha().png().toFile(path);
const splash = await sharp(await render(2732,2732,0.19)).removeAlpha().png().toBuffer();
for(const name of readdirSync(ios+'/Splash.imageset')) if(name.endsWith('.png')) writeFileSync(ios+'/Splash.imageset/'+name,splash);
for(const [density,size] of Object.entries({mdpi:48,hdpi:72,xhdpi:96,xxhdpi:144,xxxhdpi:192})) {
  const dir = android+'/mipmap-'+density;
  for (const name of ['ic_launcher','ic_launcher_round']) await sharp(app).resize(size).png().toFile(dir+'/'+name+'.png');
  await sharp(adaptive).resize(Math.round(size*2.25)).png().toFile(dir+'/ic_launcher_foreground.png');
}
