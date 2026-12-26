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
  float lod=log2(max(foot,coc*.55)/uTexel), e=lod-1.; float ve=0.; vec3 mk=vec3(0.); vec2 g=vec2(0.); float rg=0.;
  if(coc>foot*1.2){ for(int i=0;i<8;i++){ vec2 s=uvOf(p+M*DISC[i]*coc); ve+=textureLod(tVein,s,max(lod,0.)).r; } ve*=.125; } else ve=textureLod(tVein,uvOf(p),max(log2(foot/uTexel),0.)).r;
  vec2 s=uvOf(p); mk=textureLod(tMarks,s,max(e,0.)).rgb; rg=textureLod(tRing,s,max(lod-2.,0.)).r;
  float hs=max(foot*1.5,.0009)+coc*.6, hl=max(log2(hs*2048.),0.); g=vec2(textureLod(tRelief,uvOf(p+vec2(hs,0.)),hl).r-textureLod(tRelief,uvOf(p-vec2(hs,0.)),hl).r,textureLod(tRelief,uvOf(p+vec2(0.,hs)),hl).r-textureLod(tRelief,uvOf(p-vec2(0.,hs)),hl).r)/(2.*hs)*.0040;
  float inside=smoothstep(.5-clamp((foot+coc)*22.,.02,.45),.5+clamp((foot+coc)*22.,.02,.45),mk.r); vec2 b=step(vec2(0.),s)*step(s,vec2(1.)); inside*=b.x*b.y*step(abs(P.z-bend(p)),.02);
  vec3 l=uLamp-P; float D=-uLamp.z, r2=dot(l,l); vec2 ld=l.xy/sqrt(r2); float E=pow(D*D/r2,1.5)*uSun;
  float rel=clamp(1.-dot(g,ld)*2.6,.25,2.2);
  float core=mk.g, kk=mk.b*(1.-core); float dens=(1.-ve)*2.5+.34;
  vec3 tr=exp(-dens*vec3(1.50,.90,2.75)*(1.-kk*vec3(.74,.46,.22))); tr*=1.-core*(1.-vec3(.115,.040,.010)*(1.+1.8*rg));
  vec3 n=normalize(vec3(-g*2.2,1.)); vec3 hv=normalize(normalize(vec3(-.5,.6,.55))+normalize(-d)); float sp=pow(max(dot(n,hv),0.),38.);
  vec3 front=SKY*uSky*(mix(mix(vec3(.030,.048,.018),vec3(.085,.10,.055),ve),vec3(.050,.026,.012),core)*(.35+.65*max(dot(n,normalize(vec3(-.5,.6,.55))),0.))+sp*.050);
  vec3 col=SUN*tr*E*rel*1.15+front;
  vec3 P0=uEye+d*(-uEye.z/min(d.z,-1e-3)); float hd=length(P0.xy-uLamp.xy); vec3 bg=SUN*uSun*(.010/(1.+hd*hd*30.)+.022/(1.+hd*hd*200.))+vec3(.0030);
  col=mix(bg,col,inside)+SUN*uSun*.010/(1.+hd*hd*60.);
  col*=1.-.30*dot(v*vec2(.7,.8),v*vec2(.7,.8)); col*=1.-uShade.z*smoothstep(-.35,1.05,dot(v,uShade.xy));
  o=vec4(finish(col,gl_FragCoord.xy,1.)*uGain,1.); }`;

  G.AIR = H + `
uniform sampler2D tDiff, tWall, tFloor, tPerson, tNoise; uniform vec3 uCam, uRef, uRoom, uDir; uniform vec2 uTan, uShift, uRTan, uRShift; uniform vec3 uHole; uniform float uFog, uSun, uSky, uDMax, uSmog; uniform vec4 uMan; uniform int uSteps;
vec2 bake(vec3 P){ vec3 q=P-uRef; vec2 s=q.xy/min(q.z*-1.,1e4); vec2 n=(s-uRShift)/uRTan; return clamp(vec2(n.x*.5+.5,.5-n.y*.5),.003,.997); }
float manAt(vec2 p, float soft){ vec2 u=(p-uMan.xy)/uMan.w; u=vec2(u.x+.5,1.-(u.y+.05)/2.); if(abs(u.x-.5)>.5||abs(u.y-.5)>.5) return 0.; float s=(textureLod(tPerson,u,0.).r*2.-1.)*.15*uMan.w; return smoothstep(-soft,soft,s); }
vec2 off(vec3 P, float y){ return P.xz-uDir.xz/uDir.y*(P.y-y)-uHole.xy; }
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
      float de=.35+1.3*textureLod(tNoise,X.xz*.055+vec2(uTime*.005,-X.y*.05),0.).r*textureLod(tNoise,X.yx*.08-vec2(uTime*.012,X.z*.03),0.).r*2.2; acc+=lit(X)*mix(1.,de,.75)*exp(-uFog*x*dl)*st*dl; } } }
  float tr=exp(-uFog*t*dl); vec3 smog=mix(vec3(1.,.985,.965),vec3(1.,.90,.74),uSmog); vec2 cl=A+B*clamp(-qb/qa,0.,t); float nr=length(cl); float glow=.022/(1.+nr*nr*.09)+.0052; 
  col=col*tr*mix(vec3(1.),vec3(1.,.95,.87),uSmog)+smog*uSun*((1.-tr)*glow*(1.6+.5*d.y)+acc*min(uFog,.10)*.36+acc*.0016);
  col*=1.-.32*dot(v*vec2(.7,.8),v*vec2(.7,.8));
  o=vec4(finish(col,gl_FragCoord.xy,1.)*uGain,1.); }`;

  G.STONES = H + `
uniform sampler2D tStones, tSoft, tWall, tFloor; uniform vec3 uEye, uAim, uUp3, uLight; uniform vec2 uTan, uShift; uniform float uSun, uSky, uFront, uH, uSoft; uniform vec3 uShade;
const vec2 GR=vec2(64.,40.); const float S=.335;
float hOf(ivec2 c){ if(c.x<0||c.y<0||c.x>63||c.y>39) return 0.; vec3 s=texelFetch(tStones,c,0).rgb; float q=clamp((uFront-(float(c.x)/64.*.62+s.b*.20))/.22,0.,1.); float a=1.-smoothstep(0.,.5,q), b=smoothstep(.5,1.,q); return (s.r*a+s.g*b)*uH; }
float around(vec2 g,float l){ vec3 s=textureLod(tSoft,g/GR,l).rgb; float q=smoothstep(0.,1.,(uFront-g.x/64.*.62-.1)/.22); return mix(s.r,s.g,q)*uH; }
float shade(vec3 P, vec3 l){ // walk the grid towards the light, keep the narrowest gap
  vec2 g=P.xz, dir=l.xz; float len=length(dir); vec2 st=sign(dir), inv=1./max(abs(dir),vec2(1e-5)); ivec2 c=ivec2(floor(g)); vec2 nx=(st*(floor(g)-g+.5)+.5)*inv; float res=1., t=0.;
  for(int i=0;i<34;i++){ float h=hOf(c); if(h>0.){ vec2 ce=vec2(c)+.5; vec2 a=(ce-S-g)*st*inv, b=(ce+S-g)*st*inv; vec2 lo=min(a,b), hi=max(a,b); float t0=max(max(lo.x,lo.y),.002), t1=min(hi.x,hi.y); float w=uSoft*max(t0,.0)+.012; float gap=t1-t0; if(gap>-w*.7){ float clear=(P.y+l.y*max(t0,0.))-h; float side=smoothstep(-w*.7,w*.7,gap); float over=smoothstep(w,-w,clear); res=min(res,1.-side*over); if(res<.01) return 0.; } }
    if(nx.x<nx.y){ t=nx.x; nx.x+=inv.x; c.x+=int(st.x);} else { t=nx.y; nx.y+=inv.y; c.y+=int(st.y);} if(P.y+l.y*t>uH) break; }
  return res; }
void main(){
  vec3 f=normalize(uAim-uEye), r=normalize(cross(f,uUp3)), u=cross(r,f); vec2 q=uShift+v*uTan; vec3 d=normalize(f+r*q.x+u*q.y);
  float ty=(uH-uEye.y)/d.y; vec3 A=uEye+d*max(ty,0.); vec2 off=GR*.5; A.xz+=off; float tf=-A.y/d.y;
  vec2 st=sign(d.xz), inv=1./max(abs(d.xz),vec2(1e-5)); ivec2 c=ivec2(floor(A.xz)); vec2 nx=(st*(floor(A.xz)-A.xz+.5)+.5)*inv; float th=tf; vec3 n=vec3(0.,1.,0.); float top=0., hh=0.; ivec2 hc=ivec2(-9); 
  for(int i=0;i<22;i++){ float h=hOf(c); float t=0.; if(h>.001){ vec2 ce=vec2(c)+.5; vec2 a0=(ce-S-A.xz)*st*inv, b0=(ce+S-A.xz)*st*inv, a=min(a0,b0), b=max(a0,b0); float tt=(h-A.y)/d.y; float t0=max(max(a.x,a.y),tt), t1=min(b.x,b.y); if(t0<t1&&t0<th&&A.y+d.y*t0>-.0001){ th=t0; hh=h; hc=c; if(tt>=max(a.x,a.y)) { top=1.; n=vec3(0.,1.,0.);} else { top=0.; n=a.x>a.y?vec3(-st.x,0.,0.):vec3(0.,0.,-st.y);} break; } }
    if(nx.x<nx.y){ t=nx.x; nx.x+=inv.x; c.x+=int(st.x);} else { t=nx.y; nx.y+=inv.y; c.y+=int(st.y);} if(t>th) break; }
  vec3 P=A+d*th; bool stone=hc.x>-9; vec3 l=uLight; float tone=stone?.82+.36*hash(vec2(hc)+3.):1.; float alb;
  if(!stone) alb=pow(texture(tFloor,P.xz/22.).r,2.2)*.95; else if(top>.5) alb=pow(texture(tWall,P.xz/7.+vec2(hc)*.137).r,2.2)*1.12; else alb=pow(texture(tWall,vec2(P.x+P.z,-P.y)/7.+vec2(hc)*.091).r,2.2);
  vec3 bn=n; if(stone&&top>.5){ vec2 e=P.xz-(vec2(hc)+.5); vec2 k=smoothstep(S-.05,S,abs(e))*sign(e); bn=normalize(vec3(k.x*.9,1.,k.y*.9)); }
  float nl=max(dot(bn,l),0.); float vis=nl>0.?shade(P+n*.004,l):0.;
  float av=around(P.xz,1.6), av2=around(P.xz,3.); float occ=1./(1.+1.5*max(av-P.y,0.)+.7*max(av2-P.y,0.)); if(!stone||top<.5) occ*=mix(.62,1.,smoothstep(0.,.55,P.y+(stone?0.:.45-.45*smoothstep(0.,.25,av))));
  vec3 col=alb*tone*(SUN*uSun*nl*vis*2.4+SKY*uSky*occ*(.35+.65*n.y)+SUN*uSun*.05*occ);
  float far=length((P.xz-off)/vec2(44.,32.)); col*=1.-.75*smoothstep(.45,1.15,far); col*=1.-.28*dot(v*vec2(.7,.8),v*vec2(.7,.8)); col*=1.-uShade.z*smoothstep(-.25,1.0,dot(v,uShade.xy));
  o=vec4(finish(col,gl_FragCoord.xy,1.)*uGain,1.); }`;

  G.FACE = H + `
uniform sampler2D tFace, tMatte, tWall, tNoise; uniform vec4 uFit; uniform vec4 uBand; uniform float uSun, uSky, uAsp; // uFit: centre x,y  height  unused. uBand: x, slope, half width, softness
float band(vec2 p, float soft){ float s=p.x-uBand.x+p.y*uBand.y; return smoothstep(uBand.z+soft,uBand.z-soft,abs(s)); }
void main(){
  vec2 p=v*vec2(uAsp,1.); vec2 q=(p-uFit.xy)/uFit.z; vec2 u=vec2(q.x+.5,.5-q.y); vec2 fc=vec2(q.x+.018,q.y-.16);
  vec2 in2=step(vec2(0.),u)*step(u,vec2(1.)); float ok=in2.x*in2.y; float t=textureLod(tFace,u,0.).r, a=textureLod(tMatte,u,0.).r*ok*smoothstep(-.5,-.40,q.y);
  // the wall behind, a little out of the light's focus
  vec2 w=vec2(p.x,p.y)*2.6; float wa=pow(texture(tWall,vec2(w.x,-w.y)/15.+vec2(.21,.33),.8).r,2.2);
  vec2 su=vec2(u.x+.115,u.y+.02); float sh=textureLod(tMatte,clamp(su,0.,1.),4.6).r*step(0.,su.y); 
  float wl=band(p+vec2(-.10,0.),uBand.w*2.4); vec3 col=wa*(SUN*uSun*wl*.34*(1.-.94*sh)+SKY*uSky*.05);
  // the drawing itself is only graded and masked
  float lum=pow(t,1.9); vec3 nn=normalize(vec3(fc.x*2.6,fc.y*1.5,.62)); float side=clamp(dot(nn,normalize(vec3(-.75,.35,.62))),0.,1.); vec2 rq=(q-vec2(-.01,.15))*vec2(1.55,1.02); float fall=smoothstep(uFit.w,uFit.w*.4,length(rq));
  float key=band(p,uBand.w)*(.25+.95*side)*mix(.035,1.,fall); vec3 fcx=lum*(SUN*uSun*key*1.55+SKY*uSky*.075*(.08+.92*fall));
  col=mix(col,fcx,a);
  float hz=band(p,uBand.w*3.2); float nz=textureLod(tNoise,p*.35+vec2(uTime*.006,0.),0.).r*textureLod(tNoise,p*.9-vec2(0.,uTime*.01),0.).r*2.; col+=SUN*uSun*hz*.020*(.4+nz)*smoothstep(-1.2,1.2,p.y);
  col*=1.-.25*dot(v*vec2(.7,.8),v*vec2(.7,.8));
  o=vec4(finish(col,gl_FragCoord.xy,1.)*uGain,1.); }`;

  // the wall is gone: one person, a floor and daylight
  G.WHITE = H + `
uniform sampler2D tPerson; uniform vec3 uCam, uL; uniform vec2 uTan, uShift; uniform vec4 uMan;
float manAt(vec2 p, float soft){ vec2 u=(p-uMan.xy)/uMan.w; u=vec2(u.x+.5,1.-(u.y+.05)/2.); if(abs(u.x-.5)>.5||abs(u.y-.5)>.5) return 0.; float s=(textureLod(tPerson,u,0.).r*2.-1.)*.15*uMan.w; return smoothstep(-soft,soft,s); }
void main(){
  vec3 d=vec3(uShift+v*uTan,-1.); vec3 n=normalize(d), l=normalize(uL-uCam); float c=max(dot(n,l),0.); float hz=exp(-abs(n.y+.02)*5.);
  vec3 col=mix(vec3(.875,.866,.850),vec3(.985,.980,.970),clamp(.35+.55*pow(c,3.)+.25*hz,0.,1.));
  if(d.y<0.){ vec3 P=uCam+d*(-uCam.y/d.y); float k=P.z-uMan.z; if(k>0.&&P.z<uCam.z){ float a=k/(P.z-uL.z); vec3 Q=mix(P,uL,a); float soft=.02+a*.42; col*=1.-.52*manAt(Q.xy,soft)*exp(-k*.055); 
      vec3 M=P+vec3(d.x,-d.y,-1.)*k; col*=1.-.10*manAt(M.xy,.03+k*.03); }
    vec2 f=(P.xz-uMan.xz)/vec2(.55,.32); col*=1.-.5*exp(-dot(f,f)); }
  float tm=uCam.z-uMan.z; vec3 M=uCam+d*tm; float a=manAt(M.xy,tm*2.*uTan.y/uRes.y*.9); float rim=1.-manAt(M.xy+normalize(uL.xy-M.xy)*.02,.02); col=mix(col,vec3(.075,.070,.065)+rim*.5,a);
  float g=hash(gl_FragCoord.xy+uSeed*31.)+hash(gl_FragCoord.xy*1.3+uSeed*17.)-1.; o=vec4((col+g*.012)*uGain,1.); }`;
})(window.GLSL);
