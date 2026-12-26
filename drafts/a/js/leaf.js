import {TONE} from './glsl.js';
// The leaf: one picture in soft shade, one with the sun behind it, and a closer one of the diseased patch, all registered.
export const LEAF=`#version 300 es
precision highp float; precision highp sampler2D; in vec2 q; out vec4 o;
`+TONE+`
uniform sampler2D tA,tB,tC,tD,tN,tG; uniform vec2 asp,ctr,res,wind,tilt,sway; uniform float zoom,sun,shade,time,expo,macro,veil,bgy; uniform vec4 box; uniform vec3 veilC,scl,sunC,skyC;
vec4 tex4(sampler2D t,vec2 u){ vec2 s=vec2(textureSize(t,0)); u=u*s-.5; vec2 f=fract(u); u-=f; vec4 r=vec4(0.); for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){ vec2 e=vec2(x,y); vec2 d=abs(e-f); vec2 w=mix((4.-6.*d*d+3.*d*d*d)/6.,(2.-d)*(2.-d)*(2.-d)/6.,step(1.,d)); r+=texture(t,(u+e+.5)/s)*w.x*w.y; } return r; }
void main(){
  vec2 p=(q-.5)*asp; vec2 u=ctr+p*zoom; 
  // it stirs a little on its stalk
  vec2 st=vec2(1.02,.80); vec2 r=u-st; float a=wind.x*(1.+.6*length(r)); u=st+vec2(r.x*1.7778*cos(a)-r.y*sin(a),r.x*1.7778*sin(a)+r.y*cos(a))/vec2(1.7778,1.);
  float d=texture(tD,clamp(u,0.,1.)).r-.5; u+=tilt*d*.045;
  vec4 A=texture(tA,u); vec3 F=A.rgb*A.rgb*scl.x; vec3 B=texture(tB,u).rgb; B*=B*scl.y;
  if(macro>0.){ vec2 m=(u-box.xy)/box.zw; if(m.x>0.&&m.y>0.&&m.x<1.&&m.y<1.){ vec2 e=smoothstep(vec2(0.),vec2(.07),m)*smoothstep(vec2(0.),vec2(.07),1.-m); vec3 C=texture(tC,m).rgb; C*=C*scl.z; B=mix(B,C,e.x*e.y*macro); } }
  // sunlight arrives across the leaf, soft edged, broken by drifting cloud
  float n=texture(tN,u*.21+vec2(time*.004,0.)).r, n2=texture(tN,u*.5-vec2(time*.007,.003*time)).a;
  float s=dot(u-vec2(.62,.45),normalize(vec2(-.72,-.52)))+(n-.5)*.22; float lit=1.-smoothstep(sun-.17,sun+.17,s); lit*=.86+.28*(n2-.35);
  vec3 c=F*skyC+B*sunC*lit; 
  vec2 gb=vec2(q.x,q.y)*vec2(min(1.,asp.x/asp.y*.5625),1.)*.86+vec2(.07,.05+bgy)+sway*.012; vec3 g=tex4(tG,gb).rgb; g*=g; 
  c=mix(g*shade,c,A.a*step(0.,u.x)*step(0.,u.y)*step(u.x,1.)*step(u.y,1.));
  if(veil>0.){ vec2 v=(q-.5)*vec2(res.x/res.y,1.); float n1=texture(tN,v*.23/(1.+veil*.35)+sway*.5+time*.002).r,m2=texture(tN,v*.55/(1.+veil*.8)+sway+.3-time*.004).a,n3=texture(tN,v*1.3/(1.+veil*1.4)+sway*1.7).b;
    float m=n1*.55+m2*.32+n3*.13; float w=smoothstep(1.02-veil*1.25,1.42-veil*1.25,m+.18*(1.-q.y)); w=mix(w,1.,smoothstep(.72,1.,veil)); c=mix(c,veilC*(.80+.42*m),w); }
  vec2 vg=q-.5; c*=1.-dot(vg,vg)*.5; vec3 t=agx(c*expo); t+=(hash(gl_FragCoord.xy+fract(time)*61.)-.5)*.02; o=vec4(t,1.);
}`;
