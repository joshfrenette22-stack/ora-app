import { readFileSync, writeFileSync, cpSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
const dir=resolve(process.argv[2]||'artifacts/handoff');
mkdirSync(dir,{recursive:true});
for(const f of ['store','artifacts/previews','artifacts/screens.png','../public/mobile','README.md'])cpSync(f,dir+'/'+f.split('/').at(-1),{recursive:true});
const l=JSON.parse(readFileSync('store/listing.json','utf8'));
const contact=JSON.parse(readFileSync('store/contact.json','utf8'));
writeFileSync(dir+'/Store copy.txt',[
'PRAYER WARRIOR  /  ENGLISH LISTING DRAFT',l.name,l.subtitle,'Suggested category — '+l.category,'Support — '+contact.email,
'APPLE KEYWORDS',l.keywords,'APPLE PROMOTIONAL TEXT',l.promotionalText,
'DESCRIPTION (FOR GOOGLE PLAY, LEAVE OUT THE CARPLAY PART)',l.description,'PRIVATE REVIEW NOTES',l.reviewNotes
].join('\n\n')+'\n');
