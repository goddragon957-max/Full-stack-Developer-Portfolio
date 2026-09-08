import {copyFileSync,mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const sharp=require(process.env.SHARP_MODULE_PATH||'sharp');
const root='public/assets/farmhouse-frontage-v1';
mkdirSync(`${root}/source`,{recursive:true});
if(process.argv[2])copyFileSync(process.argv[2],`${root}/source/entrance.png`);
// Only crop, nearest-neighbor normalize and enforce the existing binary-alpha
// contract. The terrain/stone drawing comes from the saved generated source.
const {data,info}=await sharp(`${root}/source/entrance.png`).trim().resize(96,54,{fit:'fill',kernel:'nearest'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
for(let i=0;i<data.length;i+=4){data[i+3]=data[i+3]>=128?255:0;if(!data[i+3])data[i]=data[i+1]=data[i+2]=0;}
await sharp(data,{raw:info}).png({compressionLevel:9}).toFile(`${root}/entrance.png`);
console.log(`${root}/entrance.png: 96x54, nearest-neighbor, binary alpha`);
