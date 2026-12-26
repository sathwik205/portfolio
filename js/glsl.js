/* Shaders. One room, one material, one light. */
window.GLSL = (function () {
  const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
`;
  const VERT = `#version 300 es
in vec2 a; out vec2 v; void main(){ v=a; gl_Position=vec4(a,0.,1.); }`;

  const COMMON = `
const float PI=3.14159265;
uniform vec2 uRes; uniform float uTime, uSeed, uGain;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec3 film(vec3 x){ // filmic curve with a long shoulder and an open toe
  x=max(x,0.); return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
vec3 hmix(vec3 a, vec3 b, float t){ a/=1.+a; b/=1.+b; a=mix(a,b,t); return a/max(1.-a,1e-3); } // edge mix in display-like space
vec3 finish(vec3 c, vec2 px, float g){
  c=pow(film(c),vec3(1./2.2));
  float l=dot(c,vec3(.33)); float n=hash(px+uSeed*vec2(37.,17.))+hash(px*1.31+uSeed*vec2(11.,53.))-1.;
  c+=n*(.010+.030*sqrt(max(l,0.))*(1.-l*.75))*g + (hash(px+91.7+uSeed)-.5)/255.;
  return c; }
// a part comes and goes by exposure, like a lamp on a dimmer
vec3 develop(vec3 c){ return finish(c*pow(uGain,1.6),gl_FragCoord.xy,1.)*smoothstep(0.,.30,uGain); }
`;

  // ---- the wall with openings -------------------------------------------------
  // tMask: signed distance, used for soft shadows. tPoly: the real outline, used for everything the eye sees.
  const ROOM = `
uniform vec3 uCam, uL; uniform vec2 uTan, uShift; uniform float uT, uSun, uSky, uR, uFog, uPhase;
uniform vec4 uBox; uniform sampler2D tMask, tPerson, tNoise; uniform vec4 uMan; // man: x, y, z, scale
const vec3 SUN=vec3(1.,.945,.865), SKY=vec3(.93,.972,1.);
float sdf(vec2 p){ vec2 u=vec2((p.x-uBox.x)/(uBox.y-uBox.x),1.-(p.y-uBox.z)/(uBox.w-uBox.z));
  vec2 o=max(vec2(0.),abs(u-.5)-.5); if(o.x+o.y>0.) return -1.; return textureLod(tMask,u,0.).r*2.-1.; }
float manAt(vec2 p, float soft){ vec2 u=(p-uMan.xy)/uMan.w; u=vec2(u.x+.5,1.-(u.y+.05)/2.); if(abs(u.x-.5)>.5||abs(u.y-.5)>.5) return 0.;
  float s=(textureLod(tPerson,u,0.).r*2.-1.)*.15*uMan.w; return smoothstep(-soft,soft,s); }
float cut(vec3 P, float z){ float a=(P.z-z)/(P.z-uL.z); vec3 Q=mix(P,uL,a); float w=uR*a+.02; return smoothstep(-w,w,sdf(Q.xy)); }
float man(vec3 P){ if(uMan.w<=0.||P.z<uMan.z) return 1.; float a=(P.z-uMan.z)/(P.z-uL.z); vec3 Q=mix(P,uL,a); return 1.-manAt(Q.xy,uR*a*.55+.015); }
// the haze beyond the wall: bright near the light, falling away along the row
vec3 haze(vec3 n, vec3 l){ float c=max(dot(n,l),0.); return SKY*uSky*(.40+.34*pow(c,4.)) + SUN*uSun*(.105*pow(c,9.)+.34*pow(c,60.)); }
// what lies outside: a flat wet plain, two far ridges, low mist, the light itself
vec3 beyond(vec3 d){ vec3 n=normalize(d), l=normalize(uL-uCam); float c=max(dot(n,l),0.); float az=n.x/max(-n.z,.05);
  vec3 h=haze(normalize(vec3(n.x,max(n.y,0.)*.8+.02,n.z)),l); vec3 col;
  if(n.y<0.){ float t=-uCam.y/n.y; vec3 G=uCam+n*t; float far=smoothstep(4.,150.,-G.z);
    float rip=textureLod(tNoise,vec2(G.x*.021,G.z*.085)+vec2(uTime*.0024,uTime*.0011),0.).r*.6+textureLod(tNoise,vec2(G.x*.075,G.z*.31)-vec2(uTime*.003,0.),0.).r*.4;
    vec3 r=normalize(vec3(n.x+(rip-.5)*.05,-n.y+(rip-.5)*.16,n.z)); float s=max(dot(normalize(vec3(r.x,r.y*.45,r.z)),normalize(vec3(l.x,l.y*.45,l.z))),0.);
    vec3 wet=h*(.50+.36*(rip-.5))+SUN*uSun*(.30*pow(s,36.)+.9*pow(s,420.)*smoothstep(.40,.70,rip)); col=mix(wet,h*.98,far); }
  else { float r1=.020+.030*textureLod(tNoise,vec2(az*.16+.3,.37),0.).r+.006*textureLod(tNoise,vec2(az*.9,.71),0.).r, r2=.006+.052*textureLod(tNoise,vec2(az*.11+.8,.13),0.).r+.004*textureLod(tNoise,vec2(az*1.3,.9),0.).r; float mist=1.-exp(-n.y*42.);
    float k1=smoothstep(.0022,-.0022,n.y-r1), k2=smoothstep(.003,-.003,n.y-r2); col=h*(1.10-.62*n.y); col*=1.-.085*k2*mist; col*=1.-.15*k1*mist; }
  return col+SUN*uSun*(.55*pow(c,260.)+5.*pow(c,5200.)); }
`;
  const VOLUME = HEAD + COMMON + ROOM + `
in vec2 v; out vec4 o; uniform int uSteps;
void main(){
  vec3 d=vec3(uShift+v*uTan,-1.); float tF=d.y<0.?-uCam.y/d.y:1e5, tMax=min(uCam.z,tF); float dl=length(d);
  float N=float(uSteps), j=ign(gl_FragCoord.xy), t0=.6, acc=0.; vec3 dn=d/dl; float ds=(tMax-t0)/N;
  for(int i=0;i<uSteps;i++){ float t=t0+(float(i)+j)*ds; vec3 P=uCam+d*t; vec3 l=uL-P; float r2=dot(l,l);
    float vis=cut(P,0.); if(vis<.003) continue; vis*=cut(P,-uT); if(vis<.003) continue; vis*=man(P);
    float mu=dot(dn,l/sqrt(r2)); float g=uPhase, ph=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.25;
    vec2 q=P.xz*.031+vec2(uTime*.006,P.y*.021); float den=.45+1.1*textureLod(tNoise,q,0.).r*textureLod(tNoise,vec2(P.y,P.x)*.05-uTime*.004+P.z*.017,0.).r*2.;
    acc+=vis*ph*den*(900./r2)*exp(-uFog*1.3*t*dl)*ds*dl; }
  o=vec4(acc*uFog*uSun,0.,0.,1.); }`;

  const WALL = HEAD + COMMON + ROOM + `
in vec2 v; out vec4 o;
uniform sampler2D tVol, tDiff, tGloss, tSunI, tWall, tFloor, tRough, tBloom, tPoly;
uniform vec3 uRef; uniform vec2 uRTan, uRShift; uniform float uGTop, uSMax, uLu, uN, uBloom, uWhite, uBounce, uVig, uDirect; uniform vec3 uShade; uniform vec4 uBBox; uniform float uBMax; uniform vec2 uGrid, uTile, uVolPx; uniform int uGroups, uTaps;
vec2 bake(vec3 P){ vec3 q=P-uRef; vec2 s=q.xy/-q.z; vec2 n=(s-uRShift)/uRTan; return clamp(vec2(n.x*.5+.5,.5-n.y*.5),.001,.999); }
float sunTile(float i, vec2 u){ vec2 c=vec2(mod(i,uGrid.x),floor(i/uGrid.x)); vec2 h=vec2(.6)/uTile; return textureLod(tSunI,(c+clamp(u,h,1.-h))/uGrid,0.).r; }
float sunInd(vec2 u){ float x=clamp(uLu,0.,1.)*(uN-1.), i=min(floor(x),uN-2.), f=x-i; float a=mix(sunTile(i,u),sunTile(i+1.,u),smoothstep(0.,1.,f)); return pow(a,2.6)*uSMax*900.; }
float bloomAt(vec2 p){ vec2 u=vec2((p.x-uBBox.x)/(uBBox.y-uBBox.x),1.-(p.y-uBBox.z)/(uBBox.w-uBBox.z)); float b=textureLod(tBloom,clamp(u,0.,1.),0.).r; return b*b*uBMax; }
vec3 pack(vec3 c){ return c/(1.+c); } vec3 open(vec3 c){ return c/max(1.-c,1e-3); }
// one look at the outline: signed distance at p, and where the ray first meets the side of the cut
void look(vec2 p, vec2 dir, ivec2 g, out float sd, out float hit, out vec2 n){ float d2=1e9, s=1.; hit=1e9; n=vec2(0.,1.);
  for(int i=0;i<g.y;i++){ vec4 q=texelFetch(tPoly,ivec2(g.x+i,0),0); vec2 e=q.zw-q.xy, w=p-q.xy; vec2 b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.); d2=min(d2,dot(b,b));
    bvec3 c=bvec3(p.y>=q.y,p.y<q.w,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s=-s;
    float den=dir.x*e.y-dir.y*e.x; if(abs(den)>1e-7){ float z=(e.x*w.y-e.y*w.x)/den, k=(dir.x*w.y-dir.y*w.x)/den; if(z>0.&&z<hit&&k>=-1e-4&&k<=1.0001){ hit=z; n=normalize(vec2(e.y,-e.x))*-sign(den); } } }
  sd=s<0.?sqrt(d2):-sqrt(d2); }
vec3 side(vec3 P, vec2 n){ vec2 u=bake(P); float alb=pow(texture(tWall,vec2(P.z+P.x*.3,-P.y)/15.).r,2.2); float dif=pow(textureLod(tDiff,u,0.).r,2.6)*.5/.42;
  vec3 P2=P+vec3(n*.06,0.), l=uL-P2; float r2=dot(l,l); l/=sqrt(r2); float vis=cut(P2,mix(P.z,-uT,.35))*cut(P2,mix(P.z,-uT,.7))*cut(P2,-uT); vis=smoothstep(0.,.45,vis);
  return alb*(SKY*uSky*dif*(1.+.5*smoothstep(0.,-uT,P.z))+SUN*uSun*(900./r2*max(dot(n,l.xy),0.)*vis/PI*2.2+sunInd(u)*uBounce)); }
// polished wet concrete, on both sides of the threshold
vec3 ground(vec3 P, vec3 d){ vec2 u=bake(P), w=P.xz/16.*vec2(1.,-1.); float alb=pow(texture(tFloor,w).r,2.2), ro=texture(tRough,w).r;
  float dif=pow(textureLod(tDiff,u,0.).r,2.6)*.5/.30; float gy=(u.y-uGTop)/(1.-uGTop); float gl=pow(textureLod(tGloss,vec2(u.x,clamp(gy,.004,1.)),0.).r,2.4);
  vec3 vd=normalize(-d), l=uL-P; float r2=dot(l,l); l/=sqrt(r2);
  float vis=P.z>0.?cut(P,0.)*cut(P,-uT*.5)*cut(P,-uT)*man(P):cut(P,-uT);
  if(uMan.w>0.){ vec3 rd=vec3(d.x,-d.y,-1.); float k=P.z-uMan.z; if(k>0.) gl*=1.-.92*manAt((P+rd*k).xy,.02+k*.02*ro*4.);
    vec2 f=(P.xz-vec2(uMan.x,uMan.z))/vec2(.55,.35); dif*=1.-.6*exp(-dot(f,f)); }
  vec3 h=normalize(l+vd); float a=max(ro*ro,.006); a=a*1.6+.004; float nh=h.y; float D=a*a/(PI*pow(nh*nh*(a*a-1.)+1.,2.)); float F=.04+.96*pow(1.-max(dot(h,vd),0.),5.); float V=.25/max(max(vd.y,.05)*max(l.y,.05)+.02,.02);
  float E=900./r2; float spec=min(D*F*V*.25,60.); vec3 mir=haze(normalize(vec3(d.x,-d.y,d.z)),normalize(uL-uCam));
  return SKY*uSky*alb*dif+mir*gl*1.7+SUN*uSun*E*l.y*vis*(alb/PI*uDirect+spec*.5)+SUN*uSun*alb*sunInd(u)*uBounce; }
vec3 through(vec3 d, float tF){ return tF<uCam.z+uT?ground(uCam+d*tF,d):beyond(d); }
void main(){
  vec2 px=gl_FragCoord.xy; vec3 d=vec3(uShift+v*uTan,-1.); float pix=2.*uTan.y/uRes.y;
  vec3 col; float tF=d.y<0.?-uCam.y/d.y:1e5; float tW=uCam.z; float t=min(tF,tW);
  if(tF<tW) col=ground(uCam+d*tF,d);
  else {
    vec3 Q=uCam+d*tW; float s=sdf(Q.xy), fw=pix*uCam.z; float lat=length(d.xy)*uT;
    vec2 u=bake(vec3(Q.xy,0.)); float alb=pow(texture(tWall,Q.xy/15.*vec2(1.,-1.)).r,2.2);
    float dif=pow(textureLod(tDiff,u,0.).r,2.6)*.5/.42; vec3 face=alb*(SKY*uSky*dif+SUN*uSun*sunInd(u)*uBounce); col=face;
    if(s>min(lat+fw*2.+.03,.96)) col=through(d,tF);
    else if(s>-fw*2.-.03){
      int g=-1; for(int i=0;i<uGroups;i++){ vec4 b=texelFetch(tPoly,ivec2(i*2,1),0); if(Q.x>b.x&&Q.x<b.z&&Q.y>b.y&&Q.y<b.w){ g=i; break; } }
      if(g>=0){ vec4 b=texelFetch(tPoly,ivec2(g*2+1,1),0); ivec2 rg=ivec2(b.xy); vec3 sum=vec3(0.); vec3 far=through(d,tF);
        for(int k=0;k<uTaps;k++){ vec2 j=uTaps==1?vec2(0.):uTaps==2?(k==0?vec2(.25,.25):vec2(-.25,-.25)):(k==0?vec2(.125,.375):k==1?vec2(-.375,.125):k==2?vec2(.375,-.125):vec2(-.125,-.375));
          vec3 dk=d+vec3(j*pix*1.15,0.); vec2 q=uCam.xy+dk.xy*uCam.z; float sd,hz; vec2 n; look(q,dk.xy,rg,sd,hz,n); vec3 c=face;
          if(sd>0.){ vec3 P=vec3(q+dk.xy*hz,-hz); if(hz<uT&&P.y>0.){ if(b.z>.5){ const float e=.06; vec2 m=vec2(sdf(P.xy+vec2(e,0.))-sdf(P.xy-vec2(e,0.)),sdf(P.xy+vec2(0.,e))-sdf(P.xy-vec2(0.,e))); n=dot(m,m)>1e-6?normalize(m):n; } c=side(P,n); } else c=far; }
          sum+=pack(c); }
        col=open(sum/float(uTaps)); } }
  }
  float clear=1.;
  if(uMan.w>0.){ float tm=uCam.z-uMan.z; if(tm<t+.01||tF>tW){ vec3 M=uCam+d*tm; if(M.y>-.1&&tm<=tF+.05){ float a=manAt(M.xy,pix*tm*.9), in2=manAt(M.xy+normalize(uL.xy-M.xy)*.016,.014); float lk=cut(M,0.)*cut(M,-uT); vec3 c=vec3(.004)+SUN*uSun*(.006+.09*lk)*(1.-in2); col=hmix(col,c,a); clear=1.-.45*a; } } }
  float dist=t*length(d); vec2 e=uVolPx, vu=v*.5+.5; float vol=(textureLod(tVol,vu,0.).r*4.+(textureLod(tVol,vu+vec2(e.x,0.),0.).r+textureLod(tVol,vu-vec2(e.x,0.),0.).r+textureLod(tVol,vu+vec2(0.,e.y),0.).r+textureLod(tVol,vu-vec2(0.,e.y),0.).r)*2.+textureLod(tVol,vu+e,0.).r+textureLod(tVol,vu-e,0.).r+textureLod(tVol,vu+vec2(e.x,-e.y),0.).r+textureLod(tVol,vu+vec2(-e.x,e.y),0.).r)/16.;
  vec3 Qb=uCam+d*uCam.z; float bl=bloomAt(Qb.xy); vec3 hz=haze(normalize(vec3(d.xy,-1.)),normalize(uL-uCam));
  col=col*exp(-uFog*.5*dist)+SUN*vol*clear+min(hz,vec3(2.2))*bl*uBloom*clear;
  col+=uWhite*(bl*3.2+.12*uWhite)*vec3(1.,.985,.96);
  float vg=1.-uVig*dot(v*vec2(.62,.8),v*vec2(.62,.8)); col*=mix(1.,vg*(1.-uShade.z*smoothstep(-.1,1.15,dot(v,uShade.xy))),1.-clamp(uWhite,0.,1.));
  o=vec4(develop(col),1.); }`;
  return { HEAD, VERT, COMMON, ROOM, VOLUME, WALL };
})();
