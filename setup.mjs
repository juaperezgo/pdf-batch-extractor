import {mkdir,copyFile,cp} from 'node:fs/promises';
await mkdir('vendor',{recursive:true});
for(const f of ['pdf.mjs','pdf.worker.mjs']) await copyFile('node_modules/pdfjs-dist/build/'+f,'vendor/'+f);
for(const f of ['cmaps','standard_fonts']) await cp('node_modules/pdfjs-dist/'+f,'vendor/'+f,{recursive:true});
await copyFile('node_modules/pdfjs-dist/LICENSE','vendor/LICENSE');
console.log('PDF.js preparado localmente.');
