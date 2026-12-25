// One sky function lights everything: the dome, the paint, the glass and the road all read the same light,
// so the car really does take the colour of the day.
export const ENV = /* glsl */`
uniform vec3 uHor, uZen, uGnd, uSunCol, uSunDir; uniform float uStrip, uStars;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
vec3 env(vec3 d, float r){
  float s = mix(.012,.75,r);
  float up = clamp(d.y,0.,1.);
  vec3 sky = mix(uHor,uZen,pow(up,.55));
  float sd = max(dot(d,uSunDir),0.);
  sky += uSunCol*(pow(sd,mix(900.,3.,sqrt(r)))*mix(5.,.35,sqrt(r)) + pow(sd,7.)*.22);
  vec3 gnd = mix(uHor*.38+uGnd*.4,uGnd,clamp(-d.y*2.6,0.,1.));
  vec3 c = mix(gnd,sky,smoothstep(-s,s,d.y+.01));
  if(d.y>.02){                                   // two long soft clouds of light: they draw the body's lines
    vec2 q=d.xz/d.y; float b=.05+r*1.2;
    float a=smoothstep(.46+b,.46-b,abs(q.y-1.5))+smoothstep(.34+b,.34-b,abs(q.y+1.7))*.8;
    a*=smoothstep(5.+b*3.,3.,abs(q.x));
    c+=a*uStrip*(uHor*.5+.5)*(1.-r*.6);
  }
  return c;
}
vec3 finish(vec3 c){ c=max(c,0.); c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=clamp(c,0.,1.);
  return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
`;

// every material's colour and finish, looked up once per corner of a shape instead of once per pixel: r g b rough, spec metal grain special
const MATS = { 1: [.021, .021, .021, .62, .03, 0, 0, 1], 2: [.72, .73, .75, .22, .045, 1], 3: [.016, .016, .016, .35], 5: [.50, .505, .515, .40, .045, 1, 0, 1], 6: [0, 0, 0, .5, 0, 0, 0, 1], 7: [0, 0, 0, .4, .045, 0, 0, 1], 8: [.045, .046, .05, .75, .03], 9: [.16, .165, .17, .42, .045, 1], 10: [.60, .016, .012, .25], 11: [.80, .62, .33, .24, .045, 1], 12: [.74, .40, .24, .30, .045, 1], 13: [.72, .72, .70, .22], 14: [.66, .67, .69, .20, .045, 1, 0, 1], 15: [.80, .81, .83, .30, .045, .5], 16: [.7, .7, .7, .08, .06, 0, 0, 1], 17: [.085, .088, .094, .38, .06], 18: [0, 0, 0, .28, .05, 0, 0, 1], 19: [.86, .50, .04, .35], 20: [.66, .505, .325, .62, .035], 23: [.026, .027, .030, .46, .045], 28: [.42, .47, .50, .30, .05],
  21: [.01, .01, .01, .12, .04, 0, 0, 1], 24: [.60, .66, .72, .06, .045, 1], 25: [0, 0, 0, .30, .03, 0, 0, 1], 26: [.5, .05, .02, .4, .045, 0, 0, 1], 27: [.006, .006, .006, .15, .045, 0, 0, 1], 29: [.040, .039, .040, .95, .01, 0, 0, 1], 30: [.60, .53, .42, .95, .01, 0, 0, 1], 31: [.62, .63, .65, .36, .045, .45], 32: [.082, .085, .092, .66, .035, 0, 520], 33: [.70, .565, .375, .62, .035, 0, 620], 34: [.036, .037, .040, .46, .045, 0, 760] };
const list = (k) => Array.from({ length: 35 }, (_, i) => { const m = MATS[i] || [-1, 0, 0, .05], v = [m[k] ?? 0, m[k + 1] ?? 0, m[k + 2] ?? 0, m[k + 3] ?? 0]; if (k && m.length < 5) v[0] = .045; return `vec4(${v.map((n) => n.toFixed(4)).join()})`; }).join();

export const carVert = /* glsl */`
#ifdef USE_BATCHING
attribute vec4 tags; uniform highp sampler2D batchingTexture;      // tags: material, region, number of the part, body panel
#else
attribute float mat; attribute float region;
#endif
varying vec3 vP,vN,vW; varying float vM,vR,vPt; varying vec4 vA,vB; uniform vec3 uPaint; invariant gl_Position;
const vec4 MA[35]=vec4[35](${list(0)}); const vec4 MB[35]=vec4[35](${list(4)});
void main(){
#ifdef USE_BATCHING
 float mat=tags.x, region=tags.y/255.; vPt=tags.w; int id=int(tags.z+.5); mat4 place=mat4(texelFetch(batchingTexture,ivec2(0,id),0),texelFetch(batchingTexture,ivec2(1,id),0),texelFetch(batchingTexture,ivec2(2,id),0),texelFetch(batchingTexture,ivec2(3,id),0));
#else
 mat4 place=modelMatrix; vPt=0.;
#endif
 vP=position; vM=mat; vR=region; int i=int(mat+.5);
#ifdef INSIDE
 if(i==20) i=33; else if(i==23) i=34;
#endif
 vA=MA[i]; vB=MB[i]; if(vA.r<0.) vA.rgb=uPaint; vec4 p=vec4(position,1.); vec3 n=normal;
#ifdef USE_INSTANCING
 p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
#endif
 vec4 w=place*p; vW=w.xyz; vN=normalize(mat3(place)*n); gl_Position=projectionMatrix*viewMatrix*w; }`;

export const carFrag = /* glsl */`
precision highp float; varying vec3 vP,vN,vW; varying float vM,vR,vPt; varying vec4 vA,vB; uniform float uCut;
uniform sampler2D tMask,tEmit,tPlate;
#ifdef INSIDE
uniform sampler2D tDash,tDial,tLive; uniform vec3 uDial; uniform float uNight,uShade; uniform highp sampler3D tCells;   // uDial: light, rpm 0..1, red-line glow
#endif
 uniform float uHead,uTail,uMirror; uniform vec4 uAxle; uniform sampler2D tPart; uniform float uGlass; uniform vec3 uPaint, uFog; uniform float uDim;
${ENV}
#ifdef INSIDE
float cell(vec3 p,float l){ return textureLod(tCells,(p-vec3(-.42,.22,-.80))/vec3(1.52,1.28,1.60),l).r; }
vec3 grain(vec3 n,float f,float k){ vec3 a=abs(n); vec2 q=(a.x>a.y&&a.x>a.z?vP.zy:a.y>a.z?vP.xz:vP.xy)*f; float near=1.-smoothstep(.25,.9,length(fwidth(q))); if(near<.02) return n; float g=noise(q); vec2 d=vec2(noise(q+vec2(.5,0.))-g,noise(q+vec2(0.,.5))-g)*k*near; return normalize(n+(a.x>a.y&&a.x>a.z?vec3(0.,d.y,d.x):a.y>a.z?vec3(d.x,0.,d.y):vec3(d,0.))); }
#endif
void main(){
  float keepA=1.-smoothstep(0.,.9,uDim);
#ifndef SOLID
  if(keepA<.01) discard; float cut=uGlass>.5||uDim>.001||uMirror>.5?.05:uCut;
#endif
#if defined(PRE)&&defined(SOLID)
  gl_FragColor=vec4(0.);
#else
  vec3 n=normalize(vN); vec3 V=normalize(cameraPosition-vW); bool ff=gl_FrontFacing!=(uMirror>.5); if(!ff) n=-n;
  vec3 alb=vA.rgb; float rough=vA.a, spec=vB.x, metal=vB.y, ao=1., alpha=1.; vec3 glow=vec3(0.); vec2 lit=vec2(0.);
  int m=int(vM+.5);
#ifndef SOLID
  if(m==0){
    vec2 uv; float az=abs(vP.z); int uPart=int(vPt+.5);
    vec3 on=n;
    bool nose=vP.x>1.95&&on.x>(vP.x>2.185?.34:.60); if(nose) uv=vec2(az*1684.,2064.+(1.1-vP.y)*1684.);
    else if(vP.x<-1.98&&on.x<-.62) uv=vec2(2088.+az*1684.,2064.+(1.1-vP.y)*1684.);
    else if(vR>.5) uv=vec2((vP.x+2.35)*871.5,1306.+az*871.);
    else uv=vec2((vP.x+2.35)*871.5,(1.47-vP.y)*871.);
    uv/=4096.; uv.y=1.-uv.y;
    vec2 gx=vec2(length(dFdx(vP)),length(dFdy(vP)))*871./4096.;      // smooth footprint, no seams between views
    vec3 pt=textureGrad(tPart,uv,vec2(gx.x,0.)*.5,vec2(0.,gx.y)*.5).rgb; int vw=nose?2:(vP.x<-1.98&&on.x<-.62)?3:vR>.5?1:0;
    float A=vw==0?pt.r:0., B=vw==0?pt.g:0., H=vw==1&&vP.x>0.?pt.r:0., T=(vw==1||vw==3)&&vP.x<0.?pt.g:0., U=vw!=1?pt.b:0., free=1.-max(max(max(A,B),max(H,T)),U), fr=(vP.x>1.19||(vP.x>.80&&vP.y<.965))?1.:0.;
    float keep=uPart==1?A:uPart==2?B:uPart==3?H:uPart==4?T:uPart==5?(vP.x>0.?U:0.):uPart==6?(vP.x<0.?U:0.):uPart==7?free*fr:free*(1.-fr);
    alpha=clamp((keep-.12)/max(fwidth(keep),.03)+.5,0.,1.); vec3 k=textureGrad(tMask,uv,vec2(gx.x,0.),vec2(0.,gx.y)).rgb, e=vec3(0.); float gw=max(fwidth(k.r),.03); if(alpha<cut||keep<.004) discard;   // edges one pixel wide at any distance
    if(abs(vP.x)>1.45) e=textureGrad(tEmit,uv,vec2(gx.x,0.),vec2(0.,gx.y)).rgb;      // lamps live at the two ends only
    float lens=(vP.x>0.&&vP.y>.6)?k.b:0.; vec3 halo=vec3(0.);
    if(lens>.01&&ff){                                      // look through the cover: what is inside sits a few centimetres deeper and shifts with the view
      vec3 q=vP-V*(.026/max(dot(n,V),.35)); vec2 u2=vw==2?vec2(q.z*sign(vP.z)*1684.,2064.+(1.1-q.y)*1684.):vec2((q.x+2.35)*871.5,(1.47-q.y)*871.); u2/=4096.; u2.y=1.-u2.y;
      e=mix(e,textureGrad(tEmit,u2,vec2(gx.x,0.),vec2(0.,gx.y)).rgb,lens); halo=(textureLod(tEmit,u2,4.5).r*.34+textureLod(tEmit,u2,6.).r*.75)*vec3(.80,.90,1.)*uHead*lens; }
    bool lampy=vw>=2||(vw==0&&abs(vP.x)>1.75); float gl=lampy?0.:k.r; alpha*=clamp((uGlass>.5?gl-.5:.5-gl)/gw+.5,0.,1.); if(alpha<cut) discard;
#ifdef PRE
    if(alpha<.6||(az>.5&&min(distance(vP.xy,uAxle.xy),distance(vP.xy,uAxle.zw))<.372)) discard; gl_FragColor=vec4(0.); return;
#endif
    alb=mix(alb,vec3(.012,.013,.015),k.r); spec=mix(spec,.05,k.r); rough=mix(rough,.015,k.r);
    alb=mix(alb,vec3(.018),k.g); rough=mix(rough,.5,k.g); spec=mix(spec,.03,k.g);
    float rib=.5+.5*sin((vw==2?vP.z:vP.x)*420.); alb=mix(alb,vec3(.018,.020,.024)+.014*rib,k.b); rough=mix(rough,.02,k.b); spec=mix(spec,.045,k.b);
    alb=mix(alb,vec3(.70,.73,.77),e.b); glow+=halo*.55+e.b*lens*(.05+halo*.9); 
    alb=mix(alb,vec3(.30,.006,.012),e.g); alb=mix(alb,vec3(.75),e.r*.8);
    lit=e.rg;
    if(vP.x<-1.6&&lampy) glow+=(textureLod(tEmit,uv,4.5).g*.35+textureLod(tEmit,uv,6.).g*.5)*k.r*vec3(1.,.02,.02)*uTail;   // red light spilling inside the smoked cover
    if(az>.5){ float dA=min(distance(vP.xy,uAxle.xy),distance(vP.xy,uAxle.zw)); float fw=fwidth(dA);
      alpha*=smoothstep(.372-fw,.372+fw,dA); ao*=mix(.55,1.,smoothstep(.372,.388,dA)); if(alpha<min(cut,.5)*.99) discard; }
    ao*=mix(.42,1.,smoothstep(.12,.62,vP.y)); if(!ff){ alb=mix(alb,vec3(.25),.6); rough=.5; ao*=.55; lit=vec2(0.); glow=vec3(0.); }
  } else
#endif
  if(vB.w>.5){
  if(m==1){ float r=length(vP.xy), a=atan(vP.y,vP.x)*r/.32; float tr=smoothstep(.309,.3165,r);
    float gz=min(abs(abs(vP.z)-.026),abs(abs(vP.z)-.064)); float g=smoothstep(.0055,.0035,gz), sp=smoothstep(.10,.03,abs(fract(a*15.+sign(vP.z)*vP.z*5.)-.5))*step(.030,abs(vP.z)); alb*=1.-.8*tr*max(g,sp*.8);
    float side=1.-tr; alb*=1.+side*(.35*smoothstep(.3,.7,noise(vec2(r*420.,1.)))+.6*step(.5,fract(a*52.))*smoothstep(.0035,.002,abs(r-.300))); }
  else if(m==5){ float near=1.-smoothstep(.25,.9,length(fwidth(vP))*520.), q=mix(.5,noise(vP.xy*520.)*.5+noise(vP.zy*520.+7.)*.5,near); alb=vec3(.50,.505,.515)*(.84+.3*q); rough=.40+.16*q; ao=.86; n=normalize(n+(q-.5)*.16); }
  else if(m==16) lit.x=.85;
  else if(m==18){ alb=pow(texture2D(tPlate,vec2(.5-(vP.z+(vP.x>0.?.012:.03))/(vP.x>0.?.250:.262),mix(.100,.500,vR))).rgb,vec3(2.2)); }
#ifdef INSIDE
  else if(m==29) alb*=.75+.5*noise(vP.xz*700.);        // carpet
  else if(m==30) alb*=.93+.14*noise(vP.xz*900.);       // roof cloth
  else if(m==21){ vec2 u; float z=vP.z, y=vP.y;      // which lit panel is this? each has its own patch on the sheet
    if(y>.935) u=vec2(717.+292.*(z+.071)/.062,1024.-78.*(y-.9445)/.022);
    else if(y>.85&&z>.085) u=vec2(78.*(z-.090)/.022,1024.-78.*(y-.873)/.022);
    else if(y>.755) u=vec2(1024.*(z+.165)/.234,616.*(1.-(y-.759)/.138));
    else if(y>.66){ float i=clamp(floor((z+.1505)/.067),0.,2.); u=vec2(160.+310.*i+(z+.117-.067*i)/.029*150.,782.-(y-.7045)/.029*150.); }
    else u=vec2(975.+(z-.019)/.013*34.,784.-(vP.x-.3416)/.0578*150.);
    u=vec2(u.x,1024.-u.y)/1024.;
    glow=pow(texture2D(tDash,u).rgb,vec3(2.2))*1.15*(1.-.985*uNight); }
  else if(m==25){ vec2 u=vec2((vP.z-.20)/.34,(vP.y-.911)/.108); vec3 t=pow(texture2D(tDial,u).rgb,vec3(2.2)); alb=t*.10+.004; glow=t*2.3*uDial.x;
    vec2 q=vec2(vP.z-.278,vP.y-.965); float d=length(q), a=mod(atan(-q.y,q.x)-2.35619+6.28318,6.28318)/4.71239, w=fwidth(d);      // a ring of light that follows the rev needle
    float ring=smoothstep(.0482-w,.0482,d)*smoothstep(.0496+w,.0496,d), on=step(a,uDial.y)*step(.004,uDial.y); glow+=mix(vec3(.55,.80,1.),vec3(1.,.07,.04),smoothstep(.55,.82,a))*ring*on*2.6*uDial.x;
    glow+=vec3(1.,.05,.03)*uDial.z*(smoothstep(.052,.0,d)*.055+smoothstep(.62,.9,a)*step(a,1.)*smoothstep(.030,.048,d)*smoothstep(.0505,.049,d)*.30);
    vec2 q2=vec2(vP.z-.462,q.y); glow+=vec3(.30,.55,.80)*uDial.x*.030*(smoothstep(.05,.0,d)+smoothstep(.05,.0,length(q2))); }
  else if(m==26){ glow=vec3(1.,.15,.06)*(.05+3.1*uDial.x); }
  else if(m==27){ vec2 u=vec2((vP.z-.337)/.066,(vP.y-.940)/.054); glow=pow(texture2D(tLive,u).rgb,vec3(2.2))*2.0*uDial.x; }
#endif
  else if(m==14){ float near=1.-smoothstep(.25,.9,length(fwidth(vP))*1500.), q=mix(.5,noise(vec2(length(vP.xy)*1500.,3.)),near); alb=vec3(.66,.67,.69)*(.90+.16*q); rough=.20+.12*q; }
  else if(m==6){ gl_FragColor=vec4(finish(uGnd*.03+.0015),1.)*(uMirror>.5?.6:1.); return; }
  else if(m==7){ vec2 u=vec2(vP.x>0.?-vP.z:vP.z,vP.y-(vP.x>0.?.585:.80)); u=u/vec2(.50,.112)+.5; u.y=.547+clamp(u.y,0.,1.)*.453; alb=pow(texture2D(tPlate,u).rgb,vec3(2.2)); }
  }
#ifdef INSIDE
  if(vB.z>1.) n=grain(n,vB.z,vB.z>700.?.42:vB.z>600.?.35:.26);
#endif
  if(m!=0) ao*=mix(.55,1.,smoothstep(.0,.6,abs(vW.y)));
  vec3 N=n, R=reflect(-V,N); vec3 W=vec3(1.);
  float f=pow(1.-max(dot(n,V),0.),5.); float F=spec+(1.-spec)*f*(1.-rough);
  float occ=smoothstep(-.35,.15,R.y+abs(vW.y)*.35);          // the car blocks the light just above the road
  vec3 dif=env(N,1.)*alb*ao*1.22; vec3 re=env(R,rough)*mix(.35,1.,occ);
#ifdef ENGINE
  { float g=dot(re,vec3(.3,.6,.1)); re=mix(re,vec3(g)*vec3(1.02,1.,.98),.62)*1.12; float gd=dot(dif,vec3(.3,.6,.1)); dif=mix(dif,vec3(gd),.35)*1.1; if(m==5) re*=.86+.28*(noise(vP.xy*900.)*.5+noise(vP.zy*900.+3.)*.5); }   // metal reads as metal, whatever the room's colour
#endif
  vec3 sunN=uSunCol*max(dot(N,uSunDir),0.)*alb*.55*ao;
#ifdef INSIDE
  if(uMirror<.5&&uNight<.98){ vec3 p=vP; float A=cell(p+n*.045,.5)*.60+cell(p+n*.125,2.)*1.15;
#ifndef LITE
    vec3 l=normalize(vec3(-.42,.80,.36)); float sh=cell(p+n*.03+l*.065,1.)*1.45+cell(p+n*.03+l*.21,2.1)*1.7; sunN*=exp(-sh*2.2*uShade); dif*=mix(1.,exp(-sh*.75),uShade);
    float ro=cell(p+n*.022+R*.11,1.6)*2.6; re*=exp(-ro*1.7*uShade);
#endif
    float o=exp(-A*1.9*uShade); dif*=o; re*=mix(1.,o,.5); }
  { float g=dot(re,vec3(.3,.6,.1)); re=mix(re,vec3(g),.55)*1.05; dif=mix(dif,alb*dot(dif/max(alb,vec3(.002)),vec3(.3,.6,.1))*vec3(1.05,1.,.93),.72)*1.75; sunN*=1.8; if(metal>.9) re=max(re,vec3(.035+.42*pow(clamp(R.y*.5+.5,0.,1.),4.))); }      // daylight through the windows, so beige stays beige
  { float k=1.-(metal>.9&&vP.y>.86?.55:.93)*uNight; dif*=k; sunN*=k; re*=k; vec3 dl=vW-vec3(.66,.965,.37); float fall=.0045/(.006+dot(dl*vec3(1.,1.,1.5),dl*vec3(1.,1.,1.5))); dif+=alb*mix(vec3(.45,.68,.90),vec3(1.,.16,.10),uDial.z)*uDial.x*uNight*fall*.55; if(metal>.9) re+=vec3(.30,.42,.55)*uDial.x*uNight*fall*(.25+.75*max(n.y,0.)); }   // the dials light what is around them
#endif
  vec3 c=mix(dif+sunN+re*F,re*alb*ao,metal)+glow;
  if(uGlass>.5&&m==0) alpha*=clamp(.46+f*.6+dot(re*F,vec3(.5)),0.,.95);
  c=finish(c); c=mix(c,finish(vec3(.96,.98,1.)*(.16+uHead*5.5)),lit.x); c=mix(c,finish(vec3(1.,.022,.02)*(.05+uTail*2.6)),lit.y);   // lamps are laid over the finished colour, so their edges stay smooth
  alpha*=keepA;
  if(uMirror>.5){ float fade=exp(-abs(vW.y)*1.9)*(1.-uDim); gl_FragColor=vec4(c*fade,fade); return; }
#ifdef INSIDE
  if(uDim<.001&&(m==25||m==27||m==21)) alpha=0.;      // tells the edge smoothing to leave printed numbers alone
#endif
  gl_FragColor=vec4(c,alpha);
#endif
}`;

export const domeVert = `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;
// The studio: a dark wall with one pool of coloured light, and a line of display type hung behind the car.
// The type is an outline that the scroll fills with light. The floor shares the wall's colour, so there is no horizon.
const ROOM = /* glsl */`
uniform vec2 uRes; uniform vec3 uBgA,uBgB,uGlA,uGlB; uniform sampler2D tWA,tWB; uniform vec4 uRA,uRB; uniform float uWipe,uFillA,uFillB;
vec2 word(vec2 s, sampler2D t, vec4 r, float fill){ vec2 u=vec2((s.x-r.x)/r.z,((1.-s.y)-r.y)/r.w); if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) return vec2(0.);
  vec2 k=texture2D(t,vec2(u.x,1.-u.y)).rg; float lit=smoothstep(fill*1.25,fill*1.25-.25,u.x); return vec2(k.r*lit*mix(1.,.10,smoothstep(.05,1.,u.y)),k.g*mix(.62,.20,u.y)*(1.-lit*.6)); }
vec3 backdrop(){
  vec2 s=gl_FragCoord.xy/uRes; float ar=uRes.x/uRes.y; vec2 q=(s-vec2(.5,.56))*vec2(ar,1.); float f=uWipe;
  vec3 bg=mix(uBgA,uBgB,f), gl=mix(uGlA,uGlB,f);
  float pool=exp(-dot(q*vec2(.72,1.25),q*vec2(.72,1.25))*3.4), top=exp(-pow((s.y-1.08)*2.2,2.))*exp(-q.x*q.x*.55);
  float facet=smoothstep(-.0015,.0015,(s.x-.70+f*.2)*ar-(s.y-.5)*.62)*.035;
  vec3 c=bg+gl*(pool*.44+top*.12)+gl*facet; c*=1.-.55*smoothstep(.45,1.35,length(q));
  vec2 a=word(s,tWA,uRA,uFillA)*(1.-smoothstep(0.,.55,f)), b=word(s,tWB,uRB,uFillB)*smoothstep(.45,1.,f); vec3 ink=mix(vec3(1.),gl*1.6+.35,.22);
  c=mix(c,ink,clamp(max(a.x,b.x)*.92+max(a.y,b.y),0.,1.)); return c+(hash(gl_FragCoord.xy)-.5)*.010;
}`;
export const domeFrag = `precision highp float; varying vec3 vD; ${ENV}${ROOM} void main(){ gl_FragColor=vec4(backdrop(),1.); }`;
export const roadVert = `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const roadFrag = /* glsl */`
precision highp float; varying vec3 vW; uniform vec4 uSh[16]; uniform float uWhole,uRing,uRingAz; uniform vec3 uAcc; uniform vec2 uPool; uniform float uCar; uniform sampler2D tRef; uniform float uHead,uLow; ${ENV}${ROOM}
float box(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
void main(){ vec2 p=vW.xz, s=gl_FragCoord.xy/uRes; vec3 gl=mix(uGlA,uGlB,uWipe);
  float sh=box(p-vec2(uCar,0.),vec2(2.26,.86),.45), k=1.-uWhole*(smoothstep(.06,-.34,sh)*.80+smoothstep(1.3,-.6,sh)*.45);
  for(int i=0;i<16;i++){ if(uSh[i].w<.003) continue; vec2 q=(p-uSh[i].xy)/uSh[i].z; k*=1.-uSh[i].w*exp(-dot(q,q)*1.6)*.8; }
  vec2 o=p-uPool; float lp=exp(-dot(o,o)*.13); vec3 c=backdrop()+(gl*.34+.030)*lp; c*=max(k,.05);
  vec4 r=vec4(0.); float bl=.0036; if(uLow>.5){ r=(texture2D(tRef,s)*2.+texture2D(tRef,s+vec2(bl*.4,bl*.8))+texture2D(tRef,s-vec2(bl*.4,bl*.8)))*.25; } else { for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) r+=texture2D(tRef,s+vec2(float(j)*bl*.45,float(i)*bl)); r/=9.; }
  c=c*(1.-r.a*.42)+r.rgb*.42;
  if(uHead>.01){ vec2 b=vec2(p.x-uCar-2.40,abs(p.y)-.62), w=vec2(1.25,.26+max(b.x,0.)*.34); c+=vec3(.86,.93,1.)*exp(-dot(b/w,b/w))*smoothstep(-.35,.5,b.x)*.30*uHead; }   // the lamps wash the wet floor ahead of the car
  if(uRing>.001){ float d=length(p), w=fwidth(d), a=atan(p.y,p.x); float ln=smoothstep(w*1.3,w*.3,abs(d-2.95));
    float da=abs(mod(a-uRingAz+3.14159,6.28318)-3.14159), n=a/6.28318*120., tw=fwidth(n); if(tw>.5) tw=.08; float major=step(abs(mod(n+.5,10.)-.5),.5);
    float tk=smoothstep(tw*1.2,tw*.3,abs(fract(n+.5)-.5))*smoothstep(3.02,3.03,d)*smoothstep(3.09+major*.09,3.08+major*.09,d);
    float hot=smoothstep(.62,.0,da); c+=(vec3(.62)*(ln*.5+tk*.42)+uAcc*(ln*1.3+tk*.8)*hot)*uRing; }
  gl_FragColor=vec4(c,1.); }`;

export const flareVert = `attribute vec2 off; varying vec2 vU; varying float vF; void main(){ vU=off; vec4 w=modelMatrix*vec4(position,1.); vec3 V=normalize(cameraPosition-w.xyz); vF=smoothstep(.15,.85,dot(V,normalize(vec3(1.,0.,sign(position.z)*.18)))); vec4 p=viewMatrix*w; p.xy+=off*vec2(.46,.32); p.z+=.10; gl_Position=projectionMatrix*p; }`;
export const flareFrag = `precision highp float; varying vec2 vU; varying float vF; uniform float uHead,uDim; void main(){ float d=length(vU), g=pow(max(0.,1.-d),3.2)*.27+pow(max(0.,1.-d*3.2),2.)*.10+pow(max(0.,1.-length(vU*vec2(.72,11.))),2.)*.34; gl_FragColor=vec4(vec3(.80,.90,1.)*g*vF*uHead*max(0.,1.-uDim*1.2),1.); }`;
