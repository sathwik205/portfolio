// node shot.cjs URL OUTPREFIX WxH[@dpr] pos[,pos...]  pos = scroll in screens (0, 1.5 ...) or selector. Saves OUTPREFIX-0.png ...
const {chromium}=require('playwright');
(async()=>{const [url,out,size,list='0']=process.argv.slice(2);const [wh,dpr='1']=size.split('@');const [W,H]=wh.split('x').map(Number);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:+dpr,hasTouch:W<700,isMobile:W<700,reducedMotion:process.env.RM?'reduce':'no-preference'});
p.on('console',m=>['error','warning'].includes(m.type())&&!/GPU stall|swiftshader|GL Driver/i.test(m.text())&&console.log('CONSOLE',m.text()));
p.on('pageerror',e=>console.log('PAGEERROR',e.message));p.on('requestfailed',r=>console.log('FAILED',r.url()));
await p.goto(url);await p.waitForTimeout(+(process.env.INTRO||4500));let i=0;
for(const pos of list.split(',')){await p.evaluate(v=>{const y=isNaN(v)?document.querySelector(v).getBoundingClientRect().top+scrollY:v*innerHeight;window.lenis?window.lenis.scrollTo(y,{immediate:true,force:true}):scrollTo(0,y)},pos);
await p.waitForTimeout(+(process.env.WAIT||2000));await p.screenshot({path:`${out}-${i++}.png`,timeout:90000})}
console.log('width',await p.evaluate(()=>document.documentElement.scrollWidth),'of',W,'height',await p.evaluate(()=>document.documentElement.scrollHeight));await b.close()})()
