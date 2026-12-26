// runs the corn network on a 128x128 rgb raw file and writes every layer's maps
const fs=require('fs');global.window={};eval(fs.readFileSync('/home/user/portfolio/live-data/corn-model.js','utf8'));const Net=require('/home/user/portfolio/js/net.js');
const n=new Net(window.LIVE_CORN);const raw=fs.readFileSync(process.argv[2]);const x=new Float32Array(128*128*3);for(let i=0;i<x.length;i++)x[i]=raw[i]/255;
const s=n.run(x);console.log(window.LIVE_CORN.labels.map((l,i)=>l+' '+s[i].toFixed(4)).join(' | '));
n.blocks.forEach((b,i)=>fs.writeFileSync(process.argv[3]+'/act'+(i+1)+'.f32',Buffer.from(b.out.buffer)));
