/* The leaf, the still air, the stones and the portrait. */
(function (G) {
  const H = G.HEAD + G.COMMON + "const vec3 SUN=vec3(1.,.945,.865), SKY=vec3(.94,.975,1.);\nin vec2 v; out vec4 o;\n";

  G.LEAF = H + `
uniform sampler2D tVein, tRelief, tMarks, tRing; uniform vec3 uEye, uAim, uLamp; uniform vec2 uUp, uTan, uShift; uniform float uFocus, uAp, uSun, uSky, uBend, uTexel; uniform vec3 uShade;
const vec2 DISC[8]=vec2[8](vec2(.0,.38),vec2(-.62,.31),vec2(.55,-.42),vec2(-.35,-.70),vec2(.86,.28),vec2(.30,.88),vec2(-.93,-.18),vec2(.05,-.96));
float bend(vec2 p){ return uBend*(1.55*p.y*p.y+.10*abs(p.y)-.20*(p.x-.45)*(p.x-.45)); }
vec2 uvOf(vec2 p){ return vec2(p.x,(p.y+.25)*2.); }
void main(){
  vec3 f=normalize(uAim-uEye), up=vec3(uUp,0.), r=normalize(cross(f,up)), u=cross(r,f); vec2 q=uShift+v*uTan; vec3 d=f+r*q.x+u*q.y;
  float t=-uEye.z/min(d.z,-1e-3); vec3 P=uEye+d*t; for(int i=0;i<4;i++){ t=(bend(clamp(P.xy,vec2(-.2,-.3),vec2(1.2,.3)))-uEye.z)/min(d.z,-1e-3); P=uEye+d*t; }
  float foot=t*2.*uTan.y/uRes.y, coc=uAp*abs(t-uFocus)/uFocus; vec2 p=P.xy;
  float rot=hash(gl_FragCoord.xy+uSeed)*6.283; mat2 M=mat2(cos(rot),sin(rot),-sin(rot),cos(rot));
  float lod=log2(max(foot,coc*.55)/uTexel), e=lod-1.; float ve=0.; vec3 mk=vec3(0.); vec2 g=vec2(0.); vec3 rg=vec3(0.);
  if(coc>foot*1.2){ for(int i=0;i<8;i++){ vec2 s=uvOf(p+M*DISC[i]*coc); ve+=textureLod(tVein,s,max(lod,0.)).r; } ve*=.125; } else ve=textureLod(tVein,uvOf(p),max(log2(foot/uTexel),0.)).r;
  vec2 s=uvOf(p); mk=textureLod(tMarks,s,max(e,0.)).rgb; rg=textureLod(tRing,s,max(e,0.)).rgb;
  float hs=max(foot*1.5,.0009)+coc*.6, hl=max(log2(hs*2048.),0.); g=vec2(textureLod(tRelief,uvOf(p+vec2(hs,0.)),hl).r-textureLod(tRelief,uvOf(p-vec2(hs,0.)),hl).r,textureLod(tRelief,uvOf(p+vec2(0.,hs)),hl).r-textureLod(tRelief,uvOf(p-vec2(0.,hs)),hl).r)/(2.*hs)*.0040;
  float inside=smoothstep(.5-clamp((foot+coc)*22.,.02,.45),.5+clamp((foot+coc)*22.,.02,.45),mk.r); vec2 b=step(vec2(0.),s)*step(s,vec2(1.)); inside*=b.x*b.y*step(abs(P.z-bend(p)),.02);
  vec3 l=uLamp-P; float D=-uLamp.z, r2=dot(l,l); vec2 ld=l.xy/sqrt(r2); float E=pow(D*D/r2,1.5)*uSun;
  float rel=clamp(1.-dot(g,ld)*2.6,.25,2.2);
  // light through living tissue: thin parts go yellow, thick parts deep green; dead tissue lets through a little brown
  float core=mk.g, kk=mk.b*(1.-core), age=rg.g*2.-1.; float dens=((1.-ve)*2.15+.26)*(1.+.30*age);
  vec3 tr=exp(-dens*mix(vec3(1.02,.74,2.05),vec3(1.62,.98,2.30),clamp(.5+.8*age,0.,1.))*(1.-kk*vec3(.62,.34,.02))); tr=mix(tr,vec3(dot(tr,vec3(.33,.50,.17))),.13);
  tr=mix(tr,mix(vec3(.040,.017,.007),vec3(.36,.215,.095),rg.r)*(.62+1.0*ve),core);
  vec3 n=normalize(vec3(-g*2.2,1.)); vec3 hv=normalize(normalize(vec3(-.5,.6,.55))+normalize(-d)); float sp=pow(max(dot(n,hv),0.),38.);
  vec3 front=SKY*uSky*(mix(mix(vec3(.030,.048,.018),vec3(.085,.10,.055),ve),vec3(.050,.026,.012),core)*(.35+.65*max(dot(n,normalize(vec3(-.5,.6,.55))),0.))+sp*.050);
  vec3 col=SUN*tr*E*rel*1.15+front;
  vec3 P0=uEye+d*(-uEye.z/min(d.z,-1e-3)); float hd=length(P0.xy-uLamp.xy); vec3 bg=SUN*uSun*(.010/(1.+hd*hd*30.)+.022/(1.+hd*hd*200.))+vec3(.0030);
  col=mix(bg,col,inside)+SUN*uSun*.010/(1.+hd*hd*60.);
  col*=1.-.30*dot(v*vec2(.7,.8),v*vec2(.7,.8)); col*=1.-uShade.z*smoothstep(-.35,1.05,dot(v,uShade.xy));
  o=vec4(develop(col),1.); }`;

  G.AIR = H + `
uniform sampler2D tDiff, tWall, tFloor, tPerson, tNoise; uniform vec3 uCam, uRef, uRoom, uDir; uniform vec2 uTan, uShift, uRTan, uRShift; uniform vec3 uHole; uniform float uFog, uSun, uSky, uDMax, uSmog; uniform vec4 uMan; uniform int uSteps;
vec2 bake(vec3 P){ vec3 q=P-uRef; vec2 s=q.xy/min(q.z*-1.,1e4); vec2 n=(s-uRShift)/uRTan; return clamp(vec2(n.x*.5+.5,.5-n.y*.5),.003,.997); }
float manAt(vec2 p, float soft){ vec2 u=(p-uMan.xy)/uMan.w; u=vec2(u.x+.5,1.-(u.y+.05)/2.); if(abs(u.x-.5)>.5||abs(u.y-.5)>.5) return 0.; float s=(textureLod(tPerson,u,0.).r*2.-1.)*.15*uMan.w; return smoothstep(-soft,soft,s); }
vec2 off(vec3 P, float y){ return P.xz-uDir.xz/uDir.y*(P.y-y)-uHole.xy; }
float lit(vec3 P);
// slow dust: a few loose sheets of specks, seen only where the light strikes them
float dust(vec3 d, float t){ float a=0.; for(int i=0;i<6;i++){ float fi=float(i), tz=uCam.z-(-6.2+fi*2.05); if(tz>t||tz<1.) continue; vec3 X=uCam+d*tz; vec2 g=X.xy*(1.55+.22*fi)+vec2(uTime*(.020+.006*fi),uTime*(.013-.005*fi))+fi*7.3; vec2 c=floor(g), f=g-c-.5; float h=hash(c+fi*13.1), k=hash(c+fi*5.7+40.);
    vec2 o=(vec2(h,k)-.5)*.62+.10*vec2(sin(uTime*.21+k*40.),cos(uTime*.17+h*40.)); float r=(.007+.016*k*k)*(i>3?2.6:1.)*(1.55+.22*fi), px=tz*2.*uTan.y/uRes.y*(1.55+.22*fi); r=max(r,px*.8); float s=smoothstep(r,r*.15,length(f-o)); if(s>0.) a+=s*lit(X)*(.35+.65*h)*(i>3?.30:1.); } return a; }
float lit(vec3 P){ float w=.05+.016*(uRoom.y-P.y); return smoothstep(w,-w,length(off(P,uRoom.y))-uHole.z)*smoothstep(w,-w,length(off(P,uRoom.y+1.2))-uHole.z); }
void main(){
  vec3 d=vec3(uShift+v*uTan,-1.); vec3 inv=1./(d+vec3(1e-6)); vec3 a=(vec3(-uRoom.x,0.,-uRoom.z)-uCam)*inv, b=(vec3(uRoom.x,uRoom.y,uRoom.z)-uCam)*inv, m=max(a,b); float t=min(m.x,min(m.y,m.z)); vec3 P=uCam+d*t; float dl=length(d);
  vec3 n; float alb; vec2 u=bake(P); vec3 col;
  if(t==m.y&&d.y<0.){ n=vec3(0.,1.,0.); alb=pow(texture(tFloor,P.xz/16.*vec2(1.,-1.)).r,2.2); }
  else if(t==m.y){ n=vec3(0.,-1.,0.); alb=pow(texture(tWall,P.xz/15.).r,2.2)*.9; }
  else if(t==m.x){ n=vec3(-sign(d.x),0.,0.); alb=pow(texture(tWall,vec2(P.z,-P.y)/15.).r,2.2); }
  else { n=vec3(0.,0.,1.); alb=pow(texture(tWall,vec2(P.x,-P.y)/15.+.5).r,2.2); }
  float ir=pow(textureLod(tDiff,u,0.).r,2.6)*uDMax/.36; float ld=max(dot(n,-normalize(uDir)),0.);
  col=alb*(mix(SKY,SUN,.6)*uSky*ir*3.4+SUN*uSun*ld*lit(P)*2.6);
  if(t==m.y&&d.y>0.){ vec2 h=P.xz-uHole.xy; float hs=length(h)-uHole.z, fw=t*2.*uTan.y/uRes.y*2.5; if(hs<fw){ vec3 Q=P+d*(1.2/d.y); float back=length(Q.xz-uHole.xy)-uHole.z; vec2 rn=-normalize(h); 
      float rv=.42*(.9+uSun*3.2*max(dot(normalize(vec3(rn.x,0.,rn.y)),-normalize(uDir)),0.)); vec3 in1=hmix(SUN*rv,SKY*5.+SUN*uSun*3.,smoothstep(fw,-fw,back)); col=hmix(col,in1,smoothstep(fw,-fw,hs)); } }
  vec2 ft=(P.xz-uMan.xz)/vec2(.6,.38); if(t==m.y&&d.y<0.) col*=1.-.65*exp(-dot(ft,ft));
  float tm=(uCam.z-uMan.z); if(tm<t){ vec3 M=uCam+d*tm; float al=manAt(M.xy,tm*2.*uTan.y/uRes.y*.9); float k=lit(vec3(M.xy,uMan.z)); float rim=1.-manAt(M.xy-vec2(uDir.x,uDir.y)*.030,.03); vec3 c=vec3(.004)+SUN*(uSun*k*.9*rim); col=hmix(col,c,al); if(al>.5) t=tm; }
  // light held by the air: exact entry and exit of the slanted shaft, then a few samples inside it
  vec2 k=uDir.xz/uDir.y, A=uCam.xz-k*(uCam.y-uRoom.y)-uHole.xy, B=d.xz-k*d.y; float R=uHole.z+.22, qa=dot(B,B), qb=dot(A,B), qc=dot(A,A)-R*R, ds=qb*qb-qa*qc; float acc=0.;
  if(ds>0.){ float s=sqrt(ds), t0=max((-qb-s)/qa,.05), t1=min((-qb+s)/qa,t); if(t1>t0){ float N=float(uSteps), j=ign(gl_FragCoord.xy+uSeed*13.), st=(t1-t0)/N; for(int i=0;i<uSteps;i++){ float x=t0+(float(i)+j)*st; vec3 X=uCam+d*x; if(X.y>uRoom.y) continue; 
      float de=.35+1.3*textureLod(tNoise,X.xz*.055+vec2(uTime*.005,-X.y*.05),0.).r*textureLod(tNoise,X.yx*.08-vec2(uTime*.012,X.z*.03),0.).r*2.2; vec2 bx=off(X,uRoom.y); float st2=.45+1.1*textureLod(tNoise,bx*.24+uTime*.004,0.).r; acc+=lit(X)*mix(1.,de,.75)*st2*exp(-uFog*x*dl)*st*dl; } } }
  // thick air rolls: three sheets of haze at different depths, slower and lower the further away
  float roll=0.; for(int i=0;i<3;i++){ float fi=float(i); vec3 X=uCam+d*(uCam.z-(-7.+fi*5.5)); vec2 w=X.xy*vec2(.026,.040)*(1.+.25*fi)+vec2(-uTime*(.0050+.004*fi),uTime*.0014)+fi*.37; float n=textureLod(tNoise,w,2.).r, m=textureLod(tNoise,w*2.3+n*.45-vec2(uTime*.005,0.),1.5).r; roll+=(n*1.45+m*.55-.55)*(1.15-.07*clamp(X.y,0.,9.)); } roll=max(roll/3.,0.);
  float tr=exp(-uFog*t*dl); vec3 smog=mix(vec3(1.,.985,.965),vec3(1.,.865,.67),uSmog); vec2 cl=A+B*clamp(-qb/qa,0.,t); float nr=length(cl); float glow=.026/(1.+nr*nr*.09)+.0050; float body=mix(1.,.30+1.55*roll,clamp(uSmog*1.1,0.,1.));
  col=col*tr*mix(vec3(1.),vec3(1.,.93,.82),uSmog)+smog*uSun*((1.-tr)*glow*body*(1.6+.5*d.y)+acc*min(uFog,.10)*.38*mix(1.,body,.6)+acc*.0030)+SUN*uSun*dust(d,t)*.42*(1.-uSmog*.8);
  col*=1.-.32*dot(v*vec2(.7,.8),v*vec2(.7,.8));
  o=vec4(develop(col),1.); }`;

  G.STONES = H + `
uniform sampler2D tStones, tSoft, tWall, tFloor; uniform vec3 uEye, uAim, uUp3, uLight; uniform vec2 uTan, uShift; uniform float uSun, uSky, uFront, uH, uSoft, uMist; uniform vec3 uShade;
const vec2 GR=vec2(80.,48.); const float S=.335;
float hOf(ivec2 c){ if(c.x<0||c.y<0||c.x>79||c.y>47) return 0.; vec3 s=texelFetch(tStones,c,0).rgb; float q=clamp((uFront-(float(c.x)/80.*.62+s.b*.20))/.22,0.,1.); float a=1.-smoothstep(0.,.5,q), b=smoothstep(.5,1.,q); return (s.r*a+s.g*b)*uH; }
float around(vec2 g,float l){ vec3 s=textureLod(tSoft,g/GR,l).rgb; float q=smoothstep(0.,1.,(uFront-g.x/80.*.62-.1)/.22); return mix(s.r,s.g,q)*uH; }
float shade(vec3 P, vec3 l){ // walk the grid towards the light, keep the narrowest gap
  vec2 g=P.xz, dir=l.xz; float len=length(dir); vec2 st=sign(dir), inv=1./max(abs(dir),vec2(1e-5)); ivec2 c=ivec2(floor(g)); vec2 nx=(st*(floor(g)-g+.5)+.5)*inv; float res=1., t=0.;
  for(int i=0;i<56;i++){ float h=hOf(c); if(h>0.){ vec2 ce=vec2(c)+.5; vec2 a=(ce-S-g)*st*inv, b=(ce+S-g)*st*inv; vec2 lo=min(a,b), hi=max(a,b); float t0=max(max(lo.x,lo.y),.002), t1=min(hi.x,hi.y); float w=uSoft*max(t0,.0)+.012; float gap=t1-t0; if(gap>-w*.7){ float clear=(P.y+l.y*max(t0,0.))-h; float side=smoothstep(-w*.7,w*.7,gap); float over=smoothstep(w,-w,clear); res=min(res,1.-side*over); if(res<.01) return 0.; } }
    if(nx.x<nx.y){ t=nx.x; nx.x+=inv.x; c.x+=int(st.x);} else { t=nx.y; nx.y+=inv.y; c.y+=int(st.y);} if(P.y+l.y*t>uH) break; }
  return res; }
uniform int uTaps;
vec3 look(vec2 v){
  vec3 f=normalize(uAim-uEye), r=normalize(cross(f,uUp3)), u=cross(r,f); vec2 q=uShift+v*uTan; vec3 d=normalize(f+r*q.x+u*q.y); d.y=min(d.y,-.02);
  float ty=(uH-uEye.y)/d.y; vec3 A=uEye+d*max(ty,0.); vec2 off=GR*.5; A.xz+=off; float tf=-A.y/d.y;
  vec2 st=sign(d.xz), inv=1./max(abs(d.xz),vec2(1e-5)); ivec2 c=ivec2(floor(A.xz)); vec2 nx=(st*(floor(A.xz)-A.xz+.5)+.5)*inv; float th=tf; vec3 n=vec3(0.,1.,0.); float top=0., hh=0.; ivec2 hc=ivec2(-9); 
  for(int i=0;i<72;i++){ float h=hOf(c); float t=0.; if(h>.001){ vec2 ce=vec2(c)+.5; vec2 a0=(ce-S-A.xz)*st*inv, b0=(ce+S-A.xz)*st*inv, a=min(a0,b0), b=max(a0,b0); float tt=(h-A.y)/d.y; float t0=max(max(a.x,a.y),tt), t1=min(b.x,b.y); if(t0<t1&&t0<th&&A.y+d.y*t0>-.0001){ th=t0; hh=h; hc=c; if(tt>=max(a.x,a.y)) { top=1.; n=vec3(0.,1.,0.);} else { top=0.; n=a.x>a.y?vec3(-st.x,0.,0.):vec3(0.,0.,-st.y);} break; } }
    if(nx.x<nx.y){ t=nx.x; nx.x+=inv.x; c.x+=int(st.x);} else { t=nx.y; nx.y+=inv.y; c.y+=int(st.y);} if(t>th) break; }
  vec3 P=A+d*th; bool stone=hc.x>-9; vec3 l=uLight; float tone=stone?.82+.36*hash(vec2(hc)+3.):1.; float alb;
  if(!stone) alb=pow(texture(tFloor,P.xz/22.).r,2.2)*.95; else if(top>.5) alb=pow(texture(tWall,P.xz/7.+vec2(hc)*.137).r,2.2)*1.12; else alb=pow(texture(tWall,vec2(P.x+P.z,-P.y)/7.+vec2(hc)*.091).r,2.2);
  vec3 bn=n; if(stone&&top>.5){ vec2 e=P.xz-(vec2(hc)+.5); vec2 k=smoothstep(S-.05,S,abs(e))*sign(e); bn=normalize(vec3(k.x*.9,1.,k.y*.9)); }
  float nl=max(dot(bn,l),0.); float vis=nl>0.?shade(P+n*.004,l):0.;
  float av=around(P.xz,1.6), av2=around(P.xz,3.); float occ=1./(1.+1.5*max(av-P.y,0.)+.7*max(av2-P.y,0.)); if(!stone||top<.5) occ*=mix(.62,1.,smoothstep(0.,.55,P.y+(stone?0.:.45-.45*smoothstep(0.,.25,av))));
  vec3 col=alb*tone*(SUN*uSun*nl*vis*2.4+SKY*uSky*occ*(.35+.65*n.y)+SUN*uSun*.05*occ);
  float far=length((P.xz-off)/vec2(58.,42.)); col*=1.-.94*smoothstep(.42,1.25,far); col+=SUN*uSun*uMist*.010*(1.-exp(-th*.011)); col*=1.-.28*dot(v*vec2(.7,.8),v*vec2(.7,.8)); col*=1.-uShade.z*smoothstep(-.25,1.0,dot(v,uShade.xy));
  return col; }
void main(){ vec3 c; if(uTaps<2) c=look(v); else { vec2 h=.5/uRes; vec3 a=look(v+h*vec2(.5,1.)), b=look(v-h*vec2(.5,1.)); c=(a/(1.+a)+b/(1.+b))*.5; c/=max(1.-c,1e-3); } o=vec4(develop(c),1.); }`;

  G.FACE = H + `
uniform sampler2D tFace, tMatte, tWall, tNoise; uniform vec3 uFit, uKey; uniform float uSun, uSky, uAsp, uBack, uFade; // uFit: centre x, y and height. uKey: where the light stands
void main(){
  vec2 p=v*vec2(uAsp,1.), q=(p-uFit.xy)/uFit.z, u=vec2(q.x+.5,.5-q.y); vec2 b=step(vec2(0.),u)*step(u,vec2(1.)); vec3 k=normalize(uKey);
  // the drawing is only lit, never changed. Its cut-out edge is kept inside the figure and melts into the shadow
  float body=smoothstep(.02,-.20,q.y), t=textureLod(tFace,u,0.).r, m=textureLod(tMatte,u,mix(1.6,4.6,body)).r*b.x*b.y, a=smoothstep(mix(.50,.42,body),.99,m);
  vec2 f=vec2(q.x+.012,q.y-.20)/vec2(.215,.315); vec3 head=normalize(vec3(f,sqrt(max(1.-dot(f,f)*.80,.07)))), chest=normalize(vec3(q.x*1.7,.28,.80)); vec3 n=normalize(mix(chest,head,smoothstep(-.09,.05,q.y)));
  float lam=clamp(dot(n,k)*.90+.10,0.,1.); vec2 r=(q-vec2(-.02,.20))/vec2(.40,.40), w=vec2(q.x/mix(.235,.40,smoothstep(.2,.47,uFade)),min(q.y+.03,0.)/uFade); float pool=exp(-dot(r,r))*mix(1.,exp(-w.x*w.x),body)*exp(-w.y*w.y); float lum=pow(t,1.85);
  vec3 fig=lum*(SUN*uSun*pow(lam,1.7)*pool*1.75+SKY*uSky*.10*pool);
  // the wall behind: the same light, further on, with his shadow thrown across it
  float wa=pow(texture(tWall,vec2(p.x,-p.y)*2.6/15.+vec2(.21,.33),.8).r,2.2); vec2 c=p-uFit.xy-uFit.z*vec2(.10-k.x*.26,.16); vec2 e=c/(uFit.z*vec2(.40,.44)); float spot=exp(-dot(e,e));
  vec2 su=u+vec2(k.x*.13,.03+k.y*.05); float sh=textureLod(tMatte,clamp(su,0.,1.),5.2).r*step(0.,su.y);
  vec3 col=wa*(SUN*uSun*spot*uBack*(1.-.86*sh)+SKY*uSky*(.030+.05*spot));
  a*=mix(1.,smoothstep(.0,.10,pool)*smoothstep(.5,.34,abs(q.x)),body); col=mix(col,fig,a);
  float nz=textureLod(tNoise,p*.35+vec2(uTime*.006,0.),0.).r*textureLod(tNoise,p*.9-vec2(0.,uTime*.01),0.).r*2.; vec2 hz=(p-uFit.xy-uFit.z*vec2(k.x*.42,.36))/(uFit.z*vec2(.50,.60)); col+=SUN*uSun*exp(-dot(hz,hz))*.011*(.35+nz);
  col*=1.-.25*dot(v*vec2(.7,.8),v*vec2(.7,.8));
  o=vec4(develop(col),1.); }`;

  // bare concrete and one slab of light, for any project without a scene of its own
  G.PANEL = H + `
uniform sampler2D tWall, tFloor, tRough, tNoise; uniform vec3 uCam, uDir; uniform vec2 uTan, uShift, uPlace; uniform vec4 uSlab; uniform float uSun, uSky, uSide;
float slab(vec2 p, float soft){ float s=p.x-uSlab.x+(p.y-2.5)*uSlab.y; return smoothstep(uSlab.z+soft,uSlab.z-soft,abs(s)); }
float tex(vec2 p, float b){ return pow(texture(tWall,vec2(p.x,-p.y)/17.+uPlace,b).r,2.2); }
float high(float y){ return mix(.05,1.,smoothstep(7.2,2.6,y)); } // the light reaches further down than up
void main(){
  vec3 d=vec3(uShift+v*uTan,-1.); float tf=d.y<0.?-uCam.y/d.y:1e5, t=min(tf,uCam.z); vec3 P=uCam+d*t, l=normalize(uDir), col; float pix=t*2.*uTan.y/uRes.y;
  if(tf<uCam.z){ // floor: the slab lies down and runs towards us
    vec2 w=P.xz/14.*vec2(1.,-1.)+uPlace; float alb=pow(texture(tFloor,w).r,2.2), ro=texture(tRough,w).r; float x=P.x-P.z*uSlab.y*1.5, lit=slab(vec2(x,0.),uSlab.w+.05*P.z);
    float k=.06+.30*ro*P.z; vec2 r=vec2(P.x+d.x*P.z,-d.y*P.z); float mir=slab(r,uSlab.w+k)*high(r.y+k); float fr=.06+.55*pow(1.-max(-normalize(d).y,0.),4.); fr*=mix(1.5,.25,smoothstep(.25,.75,ro));
    col=alb*(SUN*uSun*lit*.95*exp(-P.z*.10)+SKY*uSky*.7*exp(-P.z*.10))+SUN*uSun*mir*fr*.42;
    col+=alb*SUN*uSun*.10*exp(-abs(P.x-uSlab.x)*.45-P.z*.25); col*=mix(.40,1.,smoothstep(0.,.40,P.z));
  } else {
    float alb=tex(P.xy,0.), e=max(.012,pix); float dh=tex(P.xy+l.xy*e*2.,.4)-tex(P.xy-l.xy*e*2.,.4), rel=clamp(1.-dh*3.2,.30,2.1);
    float s=abs(P.x-uSlab.x+(P.y-2.5)*uSlab.y), lit=slab(P.xy,uSlab.w+.035*max(P.y,0.));
    col=alb*(SUN*uSun*lit*high(P.y)*rel+SKY*uSky*(.35+.65*smoothstep(8.,0.,P.y))+SUN*uSun*.075*exp(-max(s-uSlab.z,0.)*.62)*high(P.y*.7));
    col*=mix(.50,1.,smoothstep(0.,.55,P.y));
  }
  // air in the beam
  vec2 q=v*vec2(uTan.x/uTan.y,1.); float n=textureLod(tNoise,q*.30+vec2(uTime*.006,uTime*.003),0.).r*textureLod(tNoise,q*.7-vec2(uTime*.004,uTime*.007),0.).r*2.; vec3 Q=uCam+d*uCam.z; col+=SUN*uSun*slab(Q.xy-vec2(.5,0.),1.1)*high(Q.y)*.016*(.25+n);
  col*=1.-.32*dot(v*vec2(.7,.8),v*vec2(.7,.8)); col*=1.-.60*uSide*smoothstep(.25,-1.0,v.x);
  o=vec4(develop(col),1.); }`;

  // the wall is gone: pale concrete in daylight, then a floor and one person
  G.WHITE = H + `
uniform sampler2D tPerson, tWall, tNoise; uniform vec3 uCam, uL, uEdge; uniform vec2 uTan, uShift; uniform vec4 uMan; uniform float uBack, uDrift;
float manAt(vec2 p, float soft){ vec2 u=(p-uMan.xy)/uMan.w; u=vec2(u.x+.5,1.-(u.y+.05)/2.); if(abs(u.x-.5)>.5||abs(u.y-.5)>.5) return 0.; float s=(textureLod(tPerson,u,0.).r*2.-1.)*.15*uMan.w; return smoothstep(-soft,soft,s); }
float bars(float s, float w){ float a=abs(fract(s/11.3)-.5)*11.3, b=abs(fract(s/11.3+.31)-.5)*11.3, c=abs(fract(s/29.+.17)-.5)*29.; return max(max(smoothstep(-w,w,1.55-a),smoothstep(-w,w,.62-b)),smoothstep(-w*1.6,w*1.6,3.4-c)); }
void main(){
  vec3 d=vec3(uShift+v*uTan,-1.); float tw=uCam.z-uBack, tf=d.y<0.?-uCam.y/d.y:1e5, t=min(tf,tw); bool low=tf<tw; vec3 P=uCam+d*t, l=normalize(vec3(-uL.x,uL.y,uL.z));
  // sun through tall openings somewhere behind us
  vec2 q=P.xy-l.xy/l.z*(P.z-10.); float s=q.x+q.y*.46+uDrift*11.3+uCam.y*.10; float sun=bars(s,.42+.03*(10.-P.z));
  float mot=texture(tWall,low?P.xz/18.:vec2(P.x,-P.y)/18.,.6).r-.52; float big=textureLod(tNoise,(low?P.xz:P.xy)*.021,0.).r-.5;
  float shade=.885+mot*.11+big*.05; vec3 col=vec3(shade)*mix(vec3(1.),mix(vec3(.895,.893,.888),vec3(1.075,1.068,1.052),sun),mix(.62,1.,smoothstep(15.,3.,uCam.y)));
  if(low){ col*=1.-.10*exp((uBack-P.z)*.9); float k=uMan.z-P.z; if(uMan.w>0.&&k>-.2){ vec3 Q=P+l*(k/l.z); float far=length(Q-P); col*=1.-.55*manAt(Q.xy,.012+far*.040)*exp(-far*.10); }
    vec3 M=P+vec3(d.x,-d.y,-1.)*(P.z-uMan.z); if(uMan.w>0.&&P.z>uMan.z) col*=1.-.09*manAt(M.xy,.03+(P.z-uMan.z)*.03);
    vec2 f=(P.xz-uMan.xz)/vec2(.55,.30); if(uMan.w>0.) col*=1.-.55*exp(-dot(f,f)); }
  else { col*=1.-.06*exp(-P.y*.8); float k=uMan.z-P.z; vec3 Q=P+l*(k/l.z); if(uMan.w>0.) col*=1.-.22*manAt(Q.xy,.30); }
  if(uMan.w>0.){ float tm=uCam.z-uMan.z; vec3 M=uCam+d*tm; float a=manAt(M.xy,tm*2.*uTan.y/uRes.y*.9), rim=1.-manAt(M.xy+normalize(l.xy)*.022,.022); col=mix(col,vec3(.070,.066,.062)+vec3(.42,.40,.37)*rim,a); }
  float k=smoothstep(-.36,.06,uEdge.x-v.y+.05*v.x)*smoothstep(-.36,.06,v.y-uEdge.y); col*=mix(.30,1.,k); float al=smoothstep(0.,.55,k)*uEdge.z;
  float g=hash(gl_FragCoord.xy+uSeed*31.)+hash(gl_FragCoord.xy*1.3+uSeed*17.)-1.; o=vec4((col+g*.011)*al*uGain,al*uGain); }`;
})(window.GLSL);
