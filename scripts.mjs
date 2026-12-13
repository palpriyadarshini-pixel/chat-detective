import {cpSync, mkdirSync} from 'node:fs';
mkdirSync('dist',{recursive:true}); for (const f of ['index.html','styles.css','vendor']) cpSync(f,'dist/'+f,{recursive:true});
