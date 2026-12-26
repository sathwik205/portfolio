// Shaders. The mountain views are relit live: each picture stores its colour under plain sky light, its direct sun,
// and, for every pixel, the sun height at which the light first reaches it.
export const VS = `#version 300 es
out vec2 q; void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); q=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;

const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 q; out vec4 o;
`;

export const TONE = `
vec3 agx(vec3 c){
  c=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*max(c,0.);
  c=clamp((log2(max(c,1e-7))+12.47393)/16.5,0.,1.);
  vec3 a=c*c,b=a*a;
  c=15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;
  float l=dot(c,vec3(.2126,.7152,.0722)); c=pow(max(c,0.),vec3(1.30)); l=pow(max(l,0.),1.30); c=l+(c-l)*1.12;
  c=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c;
  return clamp(c,0.,1.);
}
float hash(vec2 p){ vec3 a=fract(vec3(p.xyx)*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
`;

// tileable cloud noise, made once on the GPU
export const NOISE = HEAD + `
vec2 h2(vec2 p,float n,float s){ p=mod(p,n); vec3 a=fract(vec3(p.xyx+s*17.3)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.xx+a.yz)*a.zy); }
float pn(vec2 p,float n,float s){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); float r=0.;
  for(int y=0;y<2;y++)for(int x=0;x<2;x++){ vec2 e=vec2(x,y),g=h2(i+e,n,s)*2.-1.; r+=dot(g,f-e)*(x==1?u.x:1.-u.x)*(y==1?u.y:1.-u.y);} return r; }
float wn(vec2 p,float n,float s){ vec2 i=floor(p),f=fract(p); float d=1.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 e=vec2(x,y),g=e+h2(i+e,n,s)-f; d=min(d,dot(g,g)); } return 1.-sqrt(d); }
float fb(vec2 p,float n,float s){ float a=.5,r=0.; for(int i=0;i<6;i++){ r+=a*pn(p*n,n,s+float(i)); n*=2.; a*=.53; } return r; }
float fw(vec2 p,float n,float s){ float a=.55,r=0.; for(int i=0;i<4;i++){ r+=a*wn(p*n,n,s+float(i)); n*=2.; a*=.5; } return r; }
void main(){ float a=fb(q,4.,1.)*1.25+.5, b=fw(q,5.,11.); 
  o=vec4(a, clamp(b*1.05-.12+(a-.5)*.7,0.,1.), fb(q,14.,31.)*1.3+.5, fb(q+.37,3.,51.)*1.3+.5); }`;

export const SKYF = `
uniform vec3 skyT,skyH,glow,sunD; uniform float expo; uniform vec4 cirrus,belt; uniform sampler2D tN;
vec3 skyc(vec3 d,vec2 fc){
  float h=max(d.y,0.); vec3 c=mix(skyH,skyT,1.-exp(-h*5.2)); c=mix(c,skyT*.72,smoothstep(.2,.9,h));
  float m=max(dot(normalize(d.xz+1e-5),normalize(sunD.xz)),0.);
  float away=.35+.65*max(dot(normalize(d.xz+1e-5),-normalize(sunD.xz)),0.);
  float bw=(h-belt.w)/(h<belt.w?belt.w*.55+.02:.17); c+=belt.rgb*exp(-bw*bw)*away; c*=1.-.30*away*exp(-pow(h/(belt.w*.8+.01),2.))*step(1e-4,belt.r);
  c+=glow*(pow(m,3.)*.55+.12)*exp(-h*9.);
  float ca=max(dot(d,sunD),0.); c+=glow*(.35*pow(ca,24.)+.9*pow(ca,400.));
  if(cirrus.x>0.){ vec2 u=d.xz/(d.y+.16); float n=texture(tN,u*vec2(.10,.045)+cirrus.yz).r*.65+texture(tN,u*vec2(.31,.11)-cirrus.zy).b*.35;
    float w=smoothstep(.50,.80,n)*smoothstep(.02,.2,h)*cirrus.x; c=mix(c,mix(skyH*1.05,glow+skyH,.35),w*.5);} 
  return c;
}`;

export const SKY = HEAD + TONE + SKYF + `
uniform vec2 tn; uniform mat3 cam; uniform float stars;
void main(){ vec2 n=q*2.-1.; vec3 d=normalize(cam*vec3(n*tn,1.)); vec3 c=skyc(d,gl_FragCoord.xy);
  c=agx(c*expo); o=vec4(c+(hash(gl_FragCoord.xy)-.5)/170.,1.); }`;

// ---- one relit, re-projected mountain view ----
const VIEW = `
uniform sampler2D tA,tS,tD,tN;
uniform vec2 tn, ts;          // half tangents: output, source picture
uniform mat3 rot;             // output camera -> source camera
uniform vec3 T;               // camera shift, source space, metres
uniform mat3 base; uniform vec3 pos;   // source camera -> world
uniform float near; uniform vec2 yR; uniform int steps;
float disp(vec2 u){ return pow(texture(tD,vec2(u.x*.5,.5+u.y*.5)).r,1.66667); }
float dA(vec2 u,vec2 c){ u=clamp(u,vec2(.001),vec2(.999)); return texture(tD,vec2(c.x+u.x*.5,c.y+u.y*.5)).r; }
bool march(vec3 O,vec3 rd,out vec2 uv,out float dist){
  float km=1./max(near*.985-max(O.z,0.),near*.02); float a=km,b=km; bool hit=false;
  for(int i=0;i<steps;i++){
    a=km*(1.-float(i+1)/float(steps)); vec3 p=O*a+rd; if(p.z<1e-3) break; vec2 u=p.xy/(p.z*ts)*.5+.5;
    if(a>0. && disp(clamp(u,vec2(.001),vec2(.999)))>=near*a/p.z){ hit=true; break; }
    b=a;
  }
  if(hit){ for(int i=0;i<5;i++){ float m=.5*(a+b); vec3 p=O*m+rd; vec2 u=p.xy/(p.z*ts)*.5+.5; if(disp(clamp(u,vec2(.001),vec2(.999)))>=near*m/p.z) a=m; else b=m; }
    float k=.5*(a+b); vec3 p=O*k+rd; uv=p.xy/(p.z*ts)*.5+.5; dist=length(rd)/k; }
  else { uv=rd.xy/(max(rd.z,1e-3)*ts)*.5+.5; dist=1e6; }
  return hit;
}
bool find(vec2 n,out vec2 uv,out float dist,out vec3 rdw){ vec3 rd=rot*vec3(n*tn,1.); rdw=normalize(base*rd); return march(T,rd,uv,dist); }`;

const FOG = `
uniform vec3 hazeC,hazeG,sunD; uniform vec2 hazeL; uniform vec4 mist; uniform vec3 mistC; uniform float time,mscale;
vec4 air(vec3 ro,vec3 rd,float dist){   // rgb, transmittance
  float t=exp(-max(dist-hazeL.y,0.)/hazeL.x);
  float m=pow(max(dot(rd,sunD),0.),5.); vec3 c=mix(hazeC,hazeG,m*.8+.0);
  if(mist.z>0.){ vec3 p=ro+rd*dist; float n=texture(tN,p.xz/(5200.*mscale)+time*vec2(.0016,.0009)).r*.7+texture(tN,p.xz/(1500.*mscale)-time*vec2(.002,.003)).a*.3;
    float y0=mist.x+(n-.5)*mist.w; float a=(ro.y-y0)/mist.y,b=(p.y-y0)/mist.y; float d=b-a; if(abs(d)<1e-3) d=1e-3;
    float I=mist.z*dist*(exp(-a)-exp(-b))/d; float tm=exp(-clamp(I,0.,30.)); vec3 mc=mix(mistC,hazeG,m*.5); float T2=t*tm;
    c=(c*(1.-t)*tm+mc*(1.-tm))/max(1.-T2,1e-4); t=T2; }
  return vec4(c,t);
}`;

export const SEA = HEAD + TONE + VIEW + SKYF.replace('uniform sampler2D tN;','') + `
uniform vec4 sea; uniform vec3 seaL,seaS; uniform float time,seaD; uniform vec2 hazeL; uniform vec3 hazeC,hazeG;
float top(vec2 p){ vec2 w=time*vec2(.0011,.0006); return (texture(tN,p/9500.+w).g*.62+texture(tN,p/3300.-w*1.7).g*.30+texture(tN,p/1150.+w*2.3).b*.12-.5)*sea.y; }
void main(){
  vec2 n=q*2.-1.,uv; float dist; vec3 rd; find(n,uv,dist,rd); if(textureLod(tA,clamp(uv,vec2(.001),vec2(.999)),1.).a<.5) dist=1e6; vec3 ro=pos+base*T;
  float hi=sea.x+sea.y*.55, lo=sea.x-sea.y*1.1; vec3 acc=vec3(0.); float tr=1.;
  float t0=0.,t1=min(dist,60000.);
  if(ro.y>hi){ if(rd.y>=-1e-4){ o=vec4(0.,0.,0.,1.); return; } t0=(hi-ro.y)/rd.y; }
  if(rd.y<0.) t1=min(t1,(lo-ro.y)/rd.y+1500.); 
  if(t1<=t0){ o=vec4(0.,0.,0.,1.); return; }
  float N=30.; float j=ign(gl_FragCoord.xy); float pt=t0;
  for(float i=0.;i<N;i++){
    float f=(i+j)/N; float t=t0+(t1-t0)*f*f*(1.+0.*f); float dt=t-pt; pt=t; if(dt<=0.) continue;
    vec3 p=ro+rd*t; float h=sea.x+top(p.xz); float e=(h-p.y);
    float dn=smoothstep(-sea.z,sea.z*1.6,e+(texture(tN,p.xz/620.+vec2(p.y/900.,time*.004)).b-.5)*sea.z*1.7);
    if(dn>.002){
      float h2=sea.x+top(p.xz+sunD.xz*340.); float l=clamp(.52+(h-h2)/(sea.y*.42),0.,1.)*clamp(1.+(-e)/(sea.y*.9)+.35,.25,1.);
      l*=l; float ph=.75+.9*pow(max(dot(rd,sunD),0.),6.);
      vec3 c=seaS*(.72+.5*clamp(.6-e/sea.y,0.,1.))+seaL*l*ph;
      float at=exp(-max(t-hazeL.y,0.)/(hazeL.x*1.15)); vec3 hc=mix(hazeC,hazeG,.8*pow(max(dot(rd,sunD),0.),5.)); hc=mix(hc,skyc(normalize(vec3(rd.x,.012,rd.z)),q),smoothstep(9000.,42000.,t)); c=mix(hc,c,at*(1.-smoothstep(30000.,58000.,t)));
      float a=1.-exp(-dn*dt*seaD); acc+=c*a*tr; tr*=1.-a; if(tr<.01) break;
    }
  }
  o=vec4(sqrt(acc*.25),tr);
}`;

export const WORLD = HEAD + TONE + VIEW + SKYF.replace('uniform sampler2D tN;','') + FOG.replace('hazeG,sunD;','hazeG;') + `
uniform sampler2D tC; uniform vec3 amb,sunC,scl; uniform float el,lod,seaOn,skyOn,veil,warm,lake,rip; uniform vec3 veilC,watC; uniform vec2 res,sway; uniform vec4 drop;
vec4 land(vec2 uv,bool hit,float dist,vec3 ro,vec3 rd,float lo){
  vec2 cu=clamp(uv,vec2(.0008),vec2(.9992)); vec4 a=textureLod(tA,cu,lo); if(a.a<.003) return vec4(0.);
  vec3 A=a.rgb*a.rgb*scl.x; float S=textureLod(tS,cu,lo).r; S*=S*scl.y; float B=dA(cu,vec2(.5,0.)); B*=B*scl.z;
  float H=dA(cu,vec2(.5,.5)); H=H*H*44.-4.;
  float lum=dot(A,vec3(.3,.59,.11))+1e-4; vec3 ch=A/lum;
  float pen=.55+max(el,0.)*.05; float lit=smoothstep(-pen,pen,el-H);
  vec3 c=A*amb+ch*(S*lit+B*.9*smoothstep(-1.5,7.,el))*sunC+ch*S*glow*warm;
  if(!hit) dist=near/max(disp(cu),.02);
  vec4 f=air(ro,rd,dist); return vec4(c*f.a+f.rgb*(1.-f.a),a.a);
}
vec3 far(vec3 ro,vec3 rd){ vec3 sk=skyc(rd,gl_FragCoord.xy); vec4 f=air(ro,rd,60000.); 
  float w=mist.z>0.?(1.-f.a)*smoothstep(.16,-.02,rd.y):0.; float hz=(1.-exp(-9000./hazeL.x))*exp(-max(rd.y,0.)*7.); return mix(mix(sk,f.rgb,w),hazeC,hz*.65); }
float ring(vec2 p){ float r=length(p-drop.xy),h=0.; for(int i=0;i<3;i++){ float age=mod(drop.z,2.6)+float(i)*2.6; float R=age*drop.w*6.,w=drop.w*(1.6+age*1.1); float e=(r-R)/w; h+=sin(e*5.2)*exp(-e*e)*exp(-age*.42)*smoothstep(0.,.5,age); } return h; }
void main(){
  vec2 n=q*2.-1.,uv; float dist; vec3 rd; bool hit=find(n,uv,dist,rd); vec3 ro=pos+base*T;
  vec4 L=land(uv,hit,dist,ro,rd,lod); vec3 c=L.rgb; float al=L.a,cover=al;
  if(skyOn>.5){
    vec3 bk;
    if(lake>-1e3 && rd.y<-.0005 && al<.999){
      float t=(lake-ro.y)/rd.y; vec3 p=ro+rd*t; float lodW=clamp(t/900.,0.,1.);
      vec2 w1=p.xz/61.+time*vec2(.010,.006),w2=p.xz/19.-time*vec2(.013,.017),w3=p.xz/310.+time*vec2(.002,.001);
      float gust=smoothstep(.42,.75,textureLod(tN,w3,0.).r);
      vec2 s=((textureLod(tN,w1,lodW*3.).ba-.5)*.016+(textureLod(tN,w2,1.+lodW*4.).ab-.5)*.012)*(.35+1.5*gust)*rip;
      if(drop.w>0.){ float e=.35*drop.w; float h=ring(p.xz); s+=vec2(ring(p.xz+vec2(e,0.))-h,ring(p.xz+vec2(0.,e))-h)*.085; }
      s*=1./(1.+t/2600.); vec3 nrm=normalize(vec3(-s.x,1.,-s.y)); vec3 r=reflect(rd,nrm); r.y=max(r.y,.004); r=normalize(r);
      vec2 u2; float d2; vec3 O=transpose(base)*(p-pos); vec3 rs=transpose(base)*r; bool h2=march(O,rs,u2,d2);
      vec4 R=land(u2,h2,d2,p,r,lod+.6); vec3 rf=mix(far(p,r),R.rgb,R.a);
      float F=.02+.98*pow(1.-max(dot(-rd,nrm),0.),5.); F=mix(F,1.,.10);
      bk=mix(watC*(amb+sunC*.10*smoothstep(0.,14.,el)),rf*.96,clamp(F*1.25,0.,1.)); vec4 f=air(ro,rd,t); bk=bk*f.a+f.rgb*(1.-f.a);
    } else bk=far(ro,rd);
    c=mix(bk,c,al); cover=1.;
  } else c*=al;
  if(seaOn>.5){ vec4 s=texture(tC,q); s.rgb*=s.rgb*4.; c=c*s.a+s.rgb; cover=1.-(1.-cover)*s.a; }
  if(veil>0.){
    vec2 v=(q-.5)*vec2(res.x/res.y,1.); 
    float n1=texture(tN,v*.23/(1.+veil*.35)+sway*.5+time*.002).r, n2=texture(tN,v*.55/(1.+veil*.8)+sway+.3-time*.004).a, n3=texture(tN,v*1.3/(1.+veil*1.4)+sway*1.7).b;
    float m=n1*.55+n2*.32+n3*.13; float w=smoothstep(1.02-veil*1.25,1.42-veil*1.25,m+.18*(1.-q.y)); w=mix(w,1.,smoothstep(.72,1.,veil));
    c=mix(c,veilC*(.80+.42*m),w); cover=mix(cover,1.,w);
  }
  vec2 vg=q-.5; c*=1.-dot(vg,vg)*.34;
  if(cover>0.) { vec3 t=agx(c/max(cover,1e-3)*expo); t+=(hash(gl_FragCoord.xy+fract(time)*61.)-.5)*.022; o=vec4(clamp(t,0.,1.)*cover,cover); } else o=vec4(0.);
}`;
