import {copyFileSync,mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),sharp=require(process.env.SHARP_MODULE_PATH||'sharp');
const root='public/assets/village-expansion-v1';
mkdirSync(`${root}/source`,{recursive:true});mkdirSync(`${root}/props`,{recursive:true});
if(process.argv[2])copyFileSync(process.argv[2],`${root}/source/bell.png`);
const {data,info}=await sharp(`${root}/source/bell.png`).trim().resize(80,112,{fit:'contain',position:'bottom',kernel:'nearest',background:{r:0,g:0,b:0,alpha:0}}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
for(let i=0;i<data.length;i+=4){data[i+3]=data[i+3]>=128?255:0;if(!data[i+3])data[i]=data[i+1]=data[i+2]=0;}
await sharp(data,{raw:info}).png({compressionLevel:9}).toFile(`${root}/props/bell.png`);
console.log('Bell source preserved; runtime 80x112, binary alpha');
