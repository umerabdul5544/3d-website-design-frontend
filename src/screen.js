// The scene is drawn into a picture of its own first, then laid on the page by one light pass that smooths the edges.
// That costs about half of what the graphics chip's own edge smoothing does here, and it lets the size of the picture
// follow the speed of the computer from one frame to the next, without anything having to be set up again.
import * as T from 'three';

const vert = `varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const frag = /* glsl */`
precision highp float; varying vec2 vU; uniform sampler2D tIn; uniform vec2 uPx,uPart,uMax; uniform float uAA,uSharp,uMix;
vec4 at(vec2 p){ return textureLod(tIn,min(p,uMax),0.); }
float lu(vec2 p){ return dot(at(p).rgb,vec3(.299,.587,.114)); }
void main(){
  vec2 p=vU*uPart; vec4 M=at(p); vec3 c=M.rgb;
  if(uMix<1.){ gl_FragColor=vec4(c,uMix); return; }
  if(uSharp>0.){                                       // enlarging: a smooth curve through sixteen dots, so slanted lines stay lines
    vec2 s=p/uPx-.5, f=fract(s), o=(floor(s)+.5)*uPx, w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w12=w1+w2, o0=o-uPx, o3=o+2.*uPx, o12=o+uPx*w2/w12;
    vec3 q=at(vec2(o12.x,o0.y)).rgb*w12.x*w0.y+at(vec2(o0.x,o12.y)).rgb*w0.x*w12.y+at(o12).rgb*w12.x*w12.y+at(vec2(o3.x,o12.y)).rgb*w3.x*w12.y+at(vec2(o12.x,o3.y)).rgb*w12.x*w3.y; float t=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y;
    gl_FragColor=vec4(clamp(q/t,0.,1.),1.); return; }
  if(uAA>.5){
    float m=dot(c,vec3(.299,.587,.114)), n=lu(p+vec2(0.,uPx.y)), s=lu(p-vec2(0.,uPx.y)), e=lu(p+vec2(uPx.x,0.)), w=lu(p-vec2(uPx.x,0.));
    float hi=max(m,max(max(n,s),max(e,w))), lo=min(m,min(min(n,s),min(e,w))), span=hi-lo;
    if(M.a>.5&&span>max(.030,hi*.09)){                 // alpha 0 marks printed numbers and screens: they are smooth already and must stay crisp
      float ne=lu(p+uPx), sw=lu(p-uPx), nw=lu(p+uPx*vec2(-1.,1.)), se=lu(p+uPx*vec2(1.,-1.));
      float soft=clamp(abs((2.*(n+s+e+w)+ne+nw+se+sw)/12.-m)/span,0.,1.); soft=soft*soft*(3.-2.*soft); soft*=soft*.55;
      bool flat_=abs(nw+sw-2.*w)+2.*abs(n+s-2.*m)+abs(ne+se-2.*e)>=abs(nw+ne-2.*n)+2.*abs(w+e-2.*m)+abs(sw+se-2.*s);
      float a=flat_?s:w, b=flat_?n:e, ga=abs(a-m), gb=abs(b-m), st=flat_?uPx.y:uPx.x; bool lower=ga>=gb; float g=.25*max(ga,gb), mid=.5*((lower?a:b)+m); if(lower) st=-st;
      vec2 q=p+(flat_?vec2(0.,st*.5):vec2(st*.5,0.)), d=flat_?vec2(uPx.x,0.):vec2(0.,uPx.y), q0=q-d, q1=q+d;
      float d0=lu(q0)-mid, d1=lu(q1)-mid; bool k0=abs(d0)>=g, k1=abs(d1)>=g; float jump=1.;
      for(int i=0;i<7;i++){ if(k0&&k1) break; if(i>2) jump+=.7; if(!k0){ q0-=d*jump; d0=lu(q0)-mid; k0=abs(d0)>=g; } if(!k1){ q1+=d*jump; d1=lu(q1)-mid; k1=abs(d1)>=g; } }
      float r0=flat_?p.x-q0.x:p.y-q0.y, r1=flat_?q1.x-p.x:q1.y-p.y; bool near0=r0<r1; float o=.5-min(r0,r1)/(r0+r1); if(((near0?d0:d1)<0.)==(m-mid<0.)) o=0.;
      o=max(o,soft)*st; c=at(p+(flat_?vec2(0.,o):vec2(o,0.))).rgb;
    }
  }
  gl_FragColor=vec4(c,1.);
}`;

export function makeScreen(renderer) {
  const make = (type) => new T.WebGLRenderTarget(4, 4, { type, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, depthBuffer: type === T.UnsignedByteType });
  const view = make(T.UnsignedByteType), clean = new T.WebGLRenderTarget(4, 4, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, depthBuffer: false }), sumUp = make(T.HalfFloatType), full = new T.Vector2(), size = new T.Vector2(1, 1), cam = new T.Camera(), scene = new T.Scene();
  const u = { tIn: { value: null }, uPx: { value: new T.Vector2() }, uPart: { value: new T.Vector2(1, 1) }, uMax: { value: new T.Vector2(1, 1) }, uAA: { value: 1 }, uSharp: { value: 0 }, uMix: { value: 1 } };
  const mat = new T.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: u, depthTest: false, depthWrite: false, transparent: true });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; scene.add(quad);
  const pass = (from, to, part, aa, mixIn, big = 0) => { u.uSharp.value = big; const a = renderer.autoClear; renderer.autoClear = false; u.tIn.value = from.texture; u.uPx.value.set(1 / from.width, 1 / from.height); u.uPart.value.copy(part); u.uMax.value.set(part.x - .5 / from.width, part.y - .5 / from.height); u.uAA.value = aa ? 1 : 0; u.uMix.value = mixIn; renderer.setRenderTarget(to); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.autoClear = a; };
  let small = false; const part = new T.Vector2(1, 1), one = new T.Vector2(1, 1);
  return {
    view, size,
    get fine() { return view.samples > 0; }, set fine(on) { const n = on ? 4 : 0; if (view.samples !== n) { view.samples = n; view.dispose(); } },
    // k: how much of the full size to draw at, 0..1
    begin(k) { renderer.getDrawingBufferSize(full); if (view.width !== full.x || view.height !== full.y) view.setSize(full.x, full.y); size.set(Math.max(1, Math.round(full.x * k)), Math.max(1, Math.round(full.y * k))); part.set(size.x / full.x, size.y / full.y); view.viewport.set(0, 0, size.x, size.y); view.scissor.set(0, 0, size.x, size.y); small = size.x < full.x; renderer.setRenderTarget(view); },
    show() { if (!small) return pass(view, null, part, !this.fine, 1); let from = view; if (!this.fine) { if (clean.width !== full.x || clean.height !== full.y) clean.setSize(full.x, full.y); clean.viewport.copy(view.viewport); clean.scissor.copy(view.scissor); pass(view, clean, part, true, 1); from = clean; } pass(from, null, part, false, 1, 1); },
    // standing still: the same picture several times, each a fraction of a pixel aside, averaged
    gather(n) { if (sumUp.width !== full.x || sumUp.height !== full.y) sumUp.setSize(full.x, full.y); pass(view, sumUp, one, false, n ? 1 / (n + 1) : .99999); },
    showGathered() { pass(sumUp, null, one, false, 1); },
  };
}
