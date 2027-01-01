// The lifelike sitters: skin lit by the same three studio lights as the stone busts (baked per vertex, the light spread under the
// skin, red farthest), pores and fine lines from a small tiling texture made here, eyes as separate eyeballs (sclera, iris seen
// through the cornea, the window reflected in it), hair, brows and lashes as strands. Everything is drawn into the page's canvas.
import { mul, translate, ident } from './optics.js?v=67e628af'; import { unpack, unLod } from './mz.js?v=67e628af';

const KEY = rect([-1280, 750, 260], [0, -20, 0], 700, 1100);   // as build/real/bake.py
const FILL = rect([1100, 100, 1300], [0, -50, 0], 1400, 1600);
function rect(c, aim, sx, sy) { const f = norm(sub(aim, c)), u = norm(cross([0, 1, 0], f)), w = cross(f, u); return { c, u: u.map(x => x * sx / 2), w: w.map(x => x * sy / 2) }; }
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; } function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function norm(a) { const l = Math.hypot(...a); return a.map(x => x / l); }

const COMMON = `
float ggx(vec3 N,vec3 V,vec3 L,float a){vec3 H=normalize(V+L);float nh=max(dot(N,H),0.),a2=a*a,d=nh*nh*(a2-1.)+1.;float nl=max(dot(N,L),0.),nv=max(dot(N,V),.04);float k=(a+1.)*(a+1.)/8.;float g=nl/(nl*(1.-k)+k)*nv/(nv*(1.-k)+k);return a2/(3.1416*d*d)*g/(4.*nv);}
float h12(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 tone(vec3 c,float expo){c=c*expo;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
// the window: a soft rectangle where a reflected ray meets the key light's plane
float winR(vec3 p,vec3 R,vec3 C,vec3 U,vec3 W,float sz){vec3 n=normalize(cross(U,W));float dn=dot(R,n);if(abs(dn)<1e-4)return 0.;float t=dot(C-p,n)/dn;if(t<0.)return 0.;vec3 q=p+R*t-C;float u=dot(q,U)/dot(U,U),w=dot(q,W)/dot(W,W);float r=length(vec2(u,w*.8))/sz;return exp(-r*r*2.5);}
float win(vec3 p,vec3 R,vec3 C,vec3 U,vec3 W,float soft){vec3 n=normalize(cross(U,W));float dn=dot(R,n);if(abs(dn)<1e-4)return 0.;float t=dot(C-p,n)/dn;if(t<0.)return 0.;vec3 q=p+R*t-C;float u=dot(q,U)/dot(U,U),w=dot(q,W)/dot(W,W);return smoothstep(1.+soft,1.-soft,abs(u))*smoothstep(1.+soft,1.-soft,abs(w));}
`;
const LENS = `
 if(lens>0.){vec3 q=lp.xyz/lp.w*.5+.5;float s=0.;if(lp.w>0.&&all(greaterThan(q.xy,vec2(0)))&&all(lessThan(q.xy,vec2(1)))){for(int i=0;i<9;i++){vec2 d=vec2(float(i%3)-1.,float(i/3)-1.)/1024.;s+=texture(ts,vec3(q.xy+d,q.z-.0006));}s/=9.;}
  vec3 dl=normalize(eye-wp);float fc=dot(N0,dl);s*=smoothstep(-.06,.02,fc);vec3 seen=c*.34+acc*(.30+.62*max(dot(N,dl),0.))*s;vec3 not_=vec3(dot(c,vec3(.3,.6,.1)))*.42;c=mix(c,mix(not_,seen,s),lens);}
`;
// the same "what the lens sees" colouring for what is not skin (hat, collar, strands, fur): the lens's depth map holds the skin, so a
// surface in front of it is seen; N is the surface normal (useN 0: a strand, no normal)
const LENSF = `
uniform highp sampler2DShadow ts;uniform mat4 lvp;
vec3 lensSeen(vec3 c,vec3 wp,vec3 N,float useN){vec4 lp=lvp*vec4(wp,1.);vec3 q=lp.xyz/lp.w*.5+.5;float s=0.;
 if(lp.w>0.&&all(greaterThan(q.xy,vec2(0)))&&all(lessThan(q.xy,vec2(1)))){for(int i=0;i<9;i++){vec2 d=vec2(float(i%3)-1.,float(i/3)-1.)/1024.;s+=texture(ts,vec3(q.xy+d,q.z-.0012));}s/=9.;}
 vec3 dl=normalize(eye-wp);float fc=mix(1.,dot(N,dl),useN);s*=smoothstep(-.06,.02,fc);
 vec3 seen=c*.34+acc*(.30+.62*mix(.7,max(dot(N,dl),0.),useN))*s;vec3 not_=vec3(dot(c,vec3(.3,.6,.1)))*.42;return mix(c,mix(not_,seen,s),lens);}
`;
const SKIN_VS = `#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=1)in vec4 au;layout(location=2)in vec4 n;layout(location=3)in vec4 ak;layout(location=4)in vec4 af;layout(location=5)in vec4 ar;layout(location=6)in vec4 am;layout(location=7)in vec4 ax;
uniform mat4 vp,model,lvp;uniform vec3 lo,hi;uniform sampler2D tp;out vec3 wp,op,on;out vec4 vk,vf,vr,vm,vx,lp,vu,vd;
vec4 tri(vec3 p,vec3 w,float s){return textureLod(tp,p.zy*s,1.)*w.x+textureLod(tp,p.xz*s,1.)*w.y+textureLod(tp,p.xy*s,1.)*w.z;}
void main(){vec3 q=lo+p*(hi-lo);vec4 w=model*vec4(q,1.);wp=w.xyz;op=q;on=n.xyz;vu=au;vk=ak;vf=af;vr=ar;vm=am;vx=ax;lp=lvp*w;gl_Position=vp*w;
 // the slow skin detail (blotches 45 mm, fine lines 14 mm) per vertex (a vertex every 3 mm): six texture reads less per pixel
 vec3 tw=pow(abs(normalize(n.xyz)),vec3(4.));tw/=tw.x+tw.y+tw.z;vec4 d2=tri(q*1.618+3.1,tw,1./23.);vd=vec4(d2.xy,d2.a,tri(q,tw,1./45.).a);}`;
const SKIN_FS = `#version 300 es
precision highp float;in vec3 wp,op,on;in vec4 vk,vf,vr,vm,vx,lp,vu,vd;out vec4 o;
uniform sampler2D tp,tsk;uniform vec3 skt,shirtC,shw,browC;uniform float browK,lite,sock,gran;uniform vec3 eyeP;uniform vec4 ls;uniform float hcap,neck,stx;uniform vec3 bunP;uniform highp sampler2DShadow ts;uniform mat4 model;uniform vec3 eye,keyC,fillC,rimC,acc,ink,viewDir,kc,ku,kw,tint;uniform float expo,grain,ghost,ortho,lens,tr,detail,fadeY,armF;
${COMMON}
vec4 tri(vec3 p,vec3 w,float s){return texture(tp,p.zy*s)*w.x+texture(tp,p.xz*s)*w.y+texture(tp,p.xy*s)*w.z;}
void main(){
 vec3 n0=normalize(on);vec3 N0=normalize(mat3(model)*n0);
 vec3 alb=vm.rgb*vm.rgb*tint;float spec=vm.a*2.5,rough=vx.r,skin=vx.g,lip=vx.b;
 // the photographic skin (MakeHuman, CC0) where it reaches; the texture is sRGB, sampled linear
 float tw=vu.b*(1.-smoothstep(.2,.6,vx.a)*(1.-stx));if(tw>0.){alb=mix(alb,texture(tsk,vu.xy).rgb*skt*tint,tw);}
 // the brows painted under their hairs (pack.py: vu.a), shown as the hairs get thinner than a pixel (0.16 mm wide: from about .2 mm a pixel)
 float fpx=length(fwidth(op)),bf=smoothstep(.16,.5,fpx)*step(.01,browK),bw=browK*vu.a*bf,bs=bf*smoothstep(.02,.3,vu.a);alb=mix(alb,browC,bw);
 alb*=1.-.5*stx*smoothstep(.1,.9,vx.a);   // a buzz cut: the scalp darker between its roots
 // the collar's edge, from the neckline (build/real/head.py neckline()): mm inside the shirt
 if(neck>0.){float th=atan(op.x,op.z+52.),yc=-168.+11.*(1.-cos(th))-6.*sin(th)*sin(th);float m=smoothstep(-.35,.35,yc-op.y);
  float sn=yc-op.y,rib=.5+.5*sin(th*260.);
  alb=mix(alb,shirtC*(1.-.10*rib*smoothstep(1.,2.,sn)*smoothstep(15.,13.,sn)-.18*smoothstep(13.,14.5,sn)*smoothstep(16.,14.5,sn)),m);   // ribbing, and the seam under the band
  alb*=1.-.35*smoothstep(-2.6,-.2,sn)*(1.-m);   // the collar's shadow on the skin just above it
  alb=mix(alb,alb*1.18,smoothstep(0.,.5,sn)*smoothstep(1.6,.6,sn)*m);   // its rolled lip catches the light
  spec=mix(spec,.2,m);rough=mix(rough,.85,m);skin*=1.-m;}
 spec*=1.-bs;rough=mix(rough,.8,bs);   // hair is not oily skin: no sheen on the painted brows (a rim light made the tail on the dark side grey-white)
 vec3 w=pow(abs(n0),vec3(4.));w/=w.x+w.y+w.z;
 // pores and fine lines (tile 9 mm), blotches (tile 45 mm), both fade with the mip level by themselves
 // (lite: a sitter small on screen, the group photo: no pores, which cannot be seen there, and one lobe per light below)
 vec4 d1=lite>.5?vec4(.5,.5,.8,.5):tri(op,w,1./9.),d2=vec4(vd.xy,0.,vd.z),bl=vec4(0.,0.,0.,vd.w);
 vec2 g=(d1.xy-.5)*2.+(d2.xy-.5)*.8;vec3 dn=vec3(g.x*w.z+g.x*w.y,g.y*w.z+g.y*w.x,0.)+vec3(0.,0.,g.x*w.x+g.y*w.y)*0.;
 dn=vec3(g.x,g.y,0.);
 vec3 T1=normalize(cross(n0,abs(n0.y)<.9?vec3(0,1,0):vec3(1,0,0))),T2=cross(n0,T1);
 float amp=detail*skin*(1.-.6*lip);vec3 nd=normalize(n0+(T1*g.x+T2*g.y)*.22*amp);
 nd=normalize(nd+lip*detail*vec3(.10*sin(op.x*2.4+sin(op.y*.9)*1.6),0.,0.));
 // a dog's nose leather (gran: its mask in the lip channel): small round cells, darker and duller in the grooves between them
 float gr=1.;if(gran*lip>0.){vec2 q=op.xy/1.25,qi=floor(q);float md=2.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=qi+vec2(i,j);md=min(md,length(q-c-vec2(h12(c),h12(c+7.13))));}gr=1.-smoothstep(.05,.75,md);}   // round cells ~1.2 mm, grooves between them
 vec3 N=normalize(mat3(model)*nd);
 float cav=mix(1.,d1.b*1.25,.22*amp);alb*=mix(1.,.78+.3*gr,lip*gran);spec*=mix(1.,.8+.3*gr,lip*gran);
 float pb=1.-.85*tw;alb*=1.+(bl.a-.5)*.26*skin*pb;alb.r*=1.+(d2.a-.5)*.10*skin;alb.g*=1.-(bl.a-.5)*.04*skin;alb*=1.+(d1.a-.5)*.05*skin;
 vec3 Ek=vk.rgb*vk.rgb,Ef=vf.rgb*vf.rgb,Er=vr.rgb*vr.rgb;float Eb=vk.a*vk.a,ao=vf.a;
 // shw: the fill (the shadow side's light) on the skin warmed per head: dark skin in a cool fill reads grey, its shadows are a warm brown
 // sock: more fill in the eye sockets (deep sockets on dark skin baked near black; a photographer would bounce light in there)
 float sm=sock*smoothstep(27.,15.,length(vec3(abs(op.x)-eyeP.x,(op.y-eyeP.y)*1.2,op.z-eyeP.z)));Ef+=sm*(1.-Ef)*.55;
 vec3 c=alb*(keyC*Ek*ls.x+fillC*mix(vec3(1),shw,skin)*Ef*ls.y+rimC*Er*ls.z)*.347*cav;   // each baked light at its real strength (as the stone shader: L3*ls), .347 = the stone's units
 c+=rimC*Eb*vec3(1.,.30,.16)*sqrt(alb)*.45;
 vec3 V=ortho>.5?viewDir:normalize(eye-wp);float nv=clamp(dot(N,V),0.,1.);float F=.028+.972*pow(1.-nv,5.);
 vec3 Lk=normalize(kc-wp),Lr=normalize(vec3(950.,550.,-750.)-wp),Lf=normalize(vec3(1100.,100.,1300.)-wp);
 float vkk=smoothstep(.02,.5,Ek.b),vrr=smoothstep(.02,.5,Er.b),vff=smoothstep(.05,.5,Ef.b);
 float a1=clamp(rough,.08,1.),a2=a1*.55;
 vec3 s,R=reflect(-V,N);
 if(lite>.5)s=keyC*vkk*ggx(N,V,Lk,a1+.06)*1.25+fillC*vff*.55*ggx(N,V,Lf,a1+.15)+rimC*vrr*ggx(N,V,Lr,a1+.04)*1.1;
 else{s=keyC*vkk*(.8*ggx(N,V,Lk,a1+.07)+.2*ggx(N,V,Lk,a2+.04))*1.25+fillC*vff*.55*ggx(N,V,Lf,a1+.15)+rimC*vrr*(.8*ggx(N,V,Lr,a1+.05)+.2*ggx(N,V,Lr,a2))*1.1;
  s+=keyC*vkk*win(wp,R,kc,ku,kw,.25+a1)*(1.-a1)*1.4;}
 s+=fillC*ao*(1.-a1)*.35*smoothstep(-.4,.8,R.y);
 c+=s*F*spec*mix(1.,cav,.6)*2.2;
 // where hair grows the surface is the hair's own volume (head.py): combed hair, a sheen across the direction it lies in
 // (down from the parting and back from the face), fine streaks along it; the strands drawn on top give the edges
 float hv=smoothstep(hcap>1.5?.22:.45,.9,vx.a)*min(hcap,1.);
 // (hcap 2: pulled back tight, toward the bun)
 if(hv>0.){vec3 fl=hcap>1.5?bunP-op:vec3(sign(op.x)*(.9-.6*smoothstep(-20.,-110.,op.z)),-1.,-.55*smoothstep(-40.,20.,op.z));vec3 Th=normalize(mat3(model)*normalize(fl-n0*dot(fl,n0)));
  vec3 Bh=normalize(cross(N0,Th));float st=texture(tp,vec2(dot(wp,Bh)*.35,dot(wp,Th)*.012)).a;
  vec3 hb=alb*(.78+.44*st);vec3 Hh=normalize(Lk+V);float TH=dot(Th,Hh);float r1=pow(sqrt(max(0.,1.-(TH+.07)*(TH+.07))),90.),r2=pow(sqrt(max(0.,1.-(TH-.11)*(TH-.11))),20.);
  vec3 ch=hb*(keyC*Ek*ls.x+fillC*Ef*ls.y+rimC*Er*ls.z)*.347+keyC*vkk*(r1*.035+r2*sqrt(hb)*.22)*(.6+.8*st);
  c=mix(c,ch,hv);}
 ${LENS}
 c=tone(c,expo);c=mix(c,ink,ghost);c+=(h12(gl_FragCoord.xy+tr)-.5)*grain;
 // the bust's lowest 11 cm (with the gap under the arms) and the ends of the upper arms fade into the backdrop, as in an old studio portrait: no cut edge, from any height
 // (premultiplied: the page shows through)
 float fa=smoothstep(fadeY,fadeY+110.,op.y)*(1.-armF*smoothstep(-95.,-150.,op.y)*smoothstep(138.,188.,abs(op.x))*step(-1e3,fadeY));o=vec4(c*fa,fa);}`;

const EYE_VS = `#version 300 es
precision highp float;layout(location=0)in vec3 p;uniform mat4 vp,model,lvp;uniform mat3 gaze;out vec3 lq,wp,hn;out vec4 lp;
void main(){lq=p;vec4 w=model*vec4(p,1.);wp=w.xyz;hn=gaze*normalize(p);lp=lvp*w;gl_Position=vp*w;}`;
const EYE_FS = `#version 300 es
precision highp float;in vec3 lq,wp,hn;in vec4 lp;out vec4 o;
uniform sampler2D tao;uniform highp sampler2DShadow ts;uniform mat4 model;uniform mat3 gaze;uniform vec3 eye,keyC,fillC,rimC,acc,ink,viewDir,kc,ku,kw,fc,fu,fw,iris;uniform float expo,grain,ghost,ortho,lens,tr,side,seed,RL,ZL,ZI,ZC,cat;uniform vec2 pupil;
${COMMON}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=h12(i),b=h12(i+vec2(1,0)),c=h12(i+vec2(0,1)),d=h12(i+vec2(1,1));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
void main(){
 vec3 nl=normalize(lq);float rr=length(lq.xy);
 // the sphere of the cornea and the white meet at the limbus
 bool cor=lq.z>ZL;vec3 nC=normalize(lq-vec3(0,0,ZC));vec3 nloc=cor?nC:nl;
 mat3 M=mat3(model)*gaze;vec3 N=normalize(M*nloc),N0=N;
 vec3 V=ortho>.5?viewDir:normalize(eye-wp);
 // light reaching this part of the eyeball (lids shade it): baked over directions in the head's frame
 vec3 hd=normalize(hn);vec2 uv=vec2(atan(hd.x,hd.z)/6.2832+.5,acos(clamp(hd.y,-1.,1.))/3.1416);vec2 a=texture(tao,vec2((uv.x+side)*.5,uv.y)).rg;float sky=a.r,kv=a.g;float lid=texture(tao,vec2((uv.x+side)*.5,uv.y-.05)).r;float lid2=texture(tao,vec2((uv.x+side)*.5,uv.y+.035)).r;float lid3=texture(tao,vec2((uv.x+side)*.5,uv.y-.09)).r;float shade=mix(.30,1.,lid)*mix(.6,1.,lid3)*mix(.7,1.,lid2)*mix(.45,1.,smoothstep(.45,.97,sky));
 vec3 Lk=normalize(kc-wp);
 vec3 c;
 // white: a little pink and veined toward the corners, darker where the lids meet it
 float ang=acos(clamp(nl.z,-1.,1.));float ed=smoothstep(.5,1.2,ang);
 float vein=smoothstep(.62,.72,n2(vec2(atan(nl.y,nl.x)*9.,ang*14.)+seed))*smoothstep(.45,1.1,ang)*.6;
 vec3 scl=mix(vec3(.50,.47,.45),vec3(.50,.35,.32),ed*.5+vein*.5)*(1.-.3*ed);
 float lim=smoothstep(RL-.9,RL+.25,rr);   // limbal ring: the iris edge darkens into the white
 // iris seen through the cornea: bend the view ray, meet the iris plane
 vec3 Vl=normalize(transpose(M)*V);vec3 d=refract(-Vl,nC,1./1.376);float t=(ZI-lq.z)/min(d.z,-.05);vec2 ip=(lq+d*t).xy;float ir=length(ip),ia=atan(ip.y,ip.x);
 float fib=n2(vec2(ia*28.,ir*1.6)+seed)*.55+n2(vec2(ia*70.,ir*5.)+seed*2.)*.45;
 float col=cat>.5?0.:smoothstep(2.7,3.3,ir)*(1.-smoothstep(3.3,4.6,ir));float pr=length(ip/pupil);
 vec3 irc=iris*(.55+.9*fib)*(1.+.7*col*vec3(1.2,1.1,.8))*mix(1.,.35,smoothstep(RL*.78,RL,ir));
 float crypt=smoothstep(.72,.8,n2(vec2(ia*9.,ir*2.2)+seed*3.));irc*=1.-.45*crypt;
 irc*=1.-.35*smoothstep(1.6,1.0,pr)*cat;irc=mix(irc,vec3(.004),smoothstep(1.05,.95,pr));
 float irm=smoothstep(RL+.05,RL-.25,ir);
 vec3 med=vec3(-sign(side-.5)*1.,0.,0.);float car=smoothstep(.42,.66,dot(hd,normalize(med*vec3(-1.,0,0)+vec3(0,0,0.))));
 vec3 base=cor?mix(scl,irc,irm):mix(scl,vec3(.50,.27,.25),car*.85);base=mix(base,base*.35,lim*(cor?1.:.0)*.0);
 if(!cor)base=mix(base,vec3(.30,.24,.20),(1.-smoothstep(RL+.0,RL+.9,rr))*.5);if(cat>.5&&!cor)base*=.35;
 // light: the iris lit as a dish, the white as a ball
 vec3 Nd=cor?normalize(M*vec3(ip*.0,1.)):N;float dk=max(dot(cor?normalize(mix(N,M*vec3(0,0,1),.6)):N,Lk),0.);
 c=base*(keyC*kv*(.25+.85*dk)+fillC*sky*1.8+rimC*sky*.15)*shade;   // the fill a little higher: the eye on the shadow side is not a dark hole
 // the wet surface: sharp reflections of the window and the softbox
 float nv=clamp(dot(N,V),0.,1.);float F=.03+.97*pow(1.-nv,5.);vec3 Rf=reflect(-V,N);
 float wk=winR(wp,Rf,kc,ku,kw,.5),wf=win(wp,Rf,fc,fu,fw,.15);   // one soft round catchlight (the window), the softbox barely
 c+=(keyC*kv*wk*7.+fillC*sky*wf*.5+fillC*sky*.25*smoothstep(-.2,.9,Rf.y))*(F*1.4+.02)+keyC*kv*ggx(N,V,Lk,.12)*F*.8;
 ${LENS}
 c=tone(c,expo);c=mix(c,ink,ghost);c+=(h12(gl_FragCoord.xy+tr)-.5)*grain;o=vec4(c,1.);}`;


/** hair cards (a MakeHuman hair proxy, build/real/cards.py): the texture's alpha turned into MSAA coverage (alpha to coverage) and depth
 * written, so the cards never need sorting and nothing flickers; lit like the strands (tangent along the hair, key and sky baked) */
const CARD_VS = `#version 300 es
precision highp float;layout(location=0)in vec4 p;layout(location=2)in vec4 n;layout(location=3)in vec4 tg;layout(location=4)in vec2 uv;layout(location=5)in vec4 lt;
uniform mat4 vp,model;uniform vec3 lo,hi;uniform float uvs;out vec3 wp,wn,wt;out vec2 vu;out vec3 vl;out float mt;
void main(){vec3 q=lo+p.xyz*(hi-lo);vec4 w=model*vec4(q,1.);wp=w.xyz;wn=mat3(model)*n.xyz;wt=mat3(model)*tg.xyz;vu=uv*uvs;vl=lt.xyz;mt=floor(lt.w*255.+.5);gl_Position=vp*w;}`;
const CARD_FS = `#version 300 es
precision highp float;in vec3 wp,wn,wt;in vec2 vu;in vec3 vl;in float mt;out vec4 o;
uniform sampler2D th;uniform vec3 eye,viewDir,keyC,fillC,rimC,kc,ink,hcol,collarC;uniform float ortho,expo,ghost,grain,tr,lens,one;uniform vec3 acc;
${COMMON}
${LENSF}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=h12(i),b=h12(i+vec2(1,0)),c=h12(i+vec2(0,1)),d=h12(i+vec2(1,1));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
// knit (wear.py): stitch units in vu. Stockinette: rows of V-shaped stitches; rib: knit columns standing out between sunken purl ones;
// the collar band: fine vertical ribs
float legs(vec2 st){float x=fract(st.x)-.5,y=fract(st.y+abs(x)*.6);float e=length(vec2((abs(x)-.24)/.30,(y-.5)/.58));return (1.-smoothstep(.5,1.05,e))*(.75+.25*smoothstep(.0,.25,abs(x)));}
float knit(vec2 st,float rib){if(rib<.5)return legs(st);   // stockinette: plump V stitches, each touching the next
 float p=fract(st.x*.5)*2.;if(p<1.3)return legs(vec2(p/1.3,st.y));   // 1x1 rib: the knit columns stand out and take most of the width
 float e=length(vec2(((p-1.3)/.7-.5)/.5,(fract(st.y)-.5)/.36));return .12+.3*(1.-smoothstep(.45,1.,e));}
vec3 bump(vec3 N,vec3 p,float h){vec3 dx=dFdx(p),dy=dFdy(p);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dy,N),r2=cross(N,dx);float det=dot(dx,r1);vec3 g=sign(det)*(hx*r1+hy*r2);return normalize(abs(det)*N-g);}   // relief from a height (mm)
vec3 wearC(float m,vec3 N,vec3 V,vec3 L,float kv,float sk,float lk,out float a){
 a=1.;if(m>4.5&&m<5.5){float d=max(dot(N,L),0.);vec3 R=reflect(-V,N);float sp=pow(max(dot(R,L),0.),40.),en=.5+.5*R.y;vec3 g=vec3(.80,.52,.20);return g*(keyC*kv*kv*(.25*d+1.6*sp)+fillC*(.18+.5*en)*(.4+sk)+rimC*sk*.6*(1.-abs(dot(N,V))));}   // gold (earrings): mostly reflection, the key's highlight and a bright sky above
 if(m>5.5&&m<6.5){float st=n2(vec2(vu.x*.9,vu.y*.05))*.6+n2(vec2(vu.x*2.6,vu.y*.11))*.4;vec3 T=normalize(wt);float TL=dot(T,L),sTL=sqrt(max(0.,1.-TL*TL));vec3 H=normalize(L+V);float TH=dot(T,H);
  float r1=pow(sqrt(max(0.,1.-(TH+.07)*(TH+.07))),80.),r2=pow(sqrt(max(0.,1.-(TH-.11)*(TH-.11))),18.);vec3 hb=hcol*(.7+.6*st);float k=kv*kv*(.35+.65*clamp(dot(N,L)*.5+.5,0.,1.));
  return hb*(keyC*k*(.3+.7*sTL)*1.15+fillC*(.25+sk)*1.1+rimC*sk*.35)+keyC*k*(r1*.10+r2*sqrt(hb)*.3)*(.5+.6*st);}   // a bun: hair coiled round it (v along the hairs), lit as hair
 vec3 col=m>3.5&&m<6.5?collarC:hcol;if(m>2.5&&m<3.5){vec4 f=texture(th,vu);a=f.a*.85*smoothstep(.8,.3,abs(dot(N,V)));col*=.9+.5*f.r;}
 float h=m>2.5&&m<3.5?1.:m>3.5?.55+.45*cos(vu.x*6.2832):knit(vu,m>1.5?1.:0.);float fw=max(fwidth(vu.x),fwidth(vu.y));float amp=1.-smoothstep(.25,.7,fw);   // far away the stitches blend into one tone
 if(m<2.5||m>3.5)N=bump(N,wp,h*.8*amp);   // the stitches' relief, lit
 float ao=mix(.90,mix(.70,1.03,h),amp)*(.94+.12*lk);float wr=clamp(dot(N,L)*.6+.4,0.,1.);float k=kv*kv*wr;
 return col*ao*(keyC*k*1.2+fillC*(.25+sk)*1.15+rimC*sk*.45)+keyC*k*pow(clamp(dot(reflect(-L,N),V),0.,1.),8.)*.02*amp*h;}
void main(){vec4 tx=texture(th,vu);float a=tx.a;
 if(mt>.5){vec3 N=normalize(wn);if(!gl_FrontFacing)N=-N;float lk=n2(wp.xz*.06+wp.y*.02);vec3 c=wearC(mt,N,ortho>.5?viewDir:normalize(eye-wp),normalize(kc-wp),vl.x,vl.y,lk,a);
  float w=max(fwidth(a),.02);a=clamp((a-.35)/w*.5+.5,0.,1.);if(a<.01)discard;if(lens>0.)c=lensSeen(c,wp,N,1.);
  c=tone(c,expo);c=mix(c,ink,ghost);c+=(h12(gl_FragCoord.xy+tr)-.5)*grain;o=vec4(c,max(a,one));return;}
 float w=max(fwidth(a),.02);a=clamp((a-.22)/w*.5+.5,0.,1.);if(a<.01)discard;   // a low threshold: the hair is dense, the backdrop does not show between strands
 vec3 T=normalize(wt);vec3 N=normalize(wn);vec3 V=ortho>.5?viewDir:normalize(eye-wp);vec3 L=normalize(kc-wp);
 float kv=vl.x,sk=vl.y,hg=vl.z;float lk=n2(wp.xz*.045+wp.y*.01)*.6+n2(wp.xy*.11)*.4;vec3 base=hcol*(2.*tx.r)*mix(.55,1.,smoothstep(0.,.35,hg))*(.82+.36*lk);   // locks: a little lighter and darker
 float TL=dot(T,L),sTL=sqrt(max(0.,1.-TL*TL));vec3 H=normalize(L+V);float TH=dot(T,H);float wr=clamp(dot(N,L)*.5+.5,0.,1.);
 float r1=pow(sqrt(max(0.,1.-(TH+.07)*(TH+.07))),80.),r2=pow(sqrt(max(0.,1.-(TH-.11)*(TH-.11))),18.);
 float k=kv*kv*(.35+.65*wr);vec3 c=base*(keyC*k*(.30+.70*sTL)*1.15+fillC*(.25+sk)*1.15+rimC*sk*.35)+keyC*k*(r1*.10+r2*sqrt(base)*.30)*(.3+.7*tx.r)*(.7+.6*lk);
 
 if(lens>0.)c=lensSeen(c,wp,gl_FrontFacing?N:-N,1.);
 c=tone(c,expo);c=mix(c,ink,ghost);c+=(h12(gl_FragCoord.xy+tr)-.5)*grain;o=vec4(c,max(a,one));}`;
const HAIR_VS = `#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=1)in vec3 tg;layout(location=2)in vec4 a;layout(location=3)in vec4 b;
uniform mat4 vp,model;uniform vec2 vpx;uniform float pscale,pass;uniform vec4 W0,W1;out vec3 wp,wt;out float cov,tt,kv,sk,tn,grp,sd_;
void main(){vec4 w=model*vec4(p,1.);vec3 T=normalize(mat3(model)*tg);wp=w.xyz;wt=T;tt=a.y;kv=a.z;sk=a.w;tn=b.y;grp=b.z*255.;
 int g=int(grp+.5);float gw=g==0?W0.x:g==1?W0.y:g==2?W0.z:g==3?W0.w:g==4?W1.x:g==5?W1.y:g==6?W1.z:W1.w;
 float taper=g>=4?mix(1.,.25,pow(a.y,1.4)):mix(1.,.45,smoothstep(.55,1.,a.y))*(g<=1?mix(.3,1.,smoothstep(0.,.07,a.y)):1.);float width=gw*taper*b.w;
 vec4 c0=vp*w,c1=vp*vec4(w.xyz+T,1.);vec2 s0=c0.xy/c0.w*vpx,s1=c1.xy/c1.w*vpx;vec2 d=s1-s0;d=length(d)>1e-5?normalize(d):vec2(1,0);vec2 n=vec2(-d.y,d.x);
 float wpx=width*pscale*vpx.y*.5/c0.w;float px=max(wpx,.9);cov=min(1.,wpx/px);float sd=a.x*2.-1.;sd_=sd;
 // pass 0 (the solid core, writes depth): the ribbon narrowed to its core in here, nothing discarded, so the GPU's early depth test
 // still throws away hidden hair; strands under .6 px have no core (zero width)
 if(pass<.5){float k=cov>=.6&&(g<=1||g==4)?.79:0.;sd*=k;sd_=sd;}
 c0.xy+=n*sd*px*.5/(vpx*.5)*c0.w;gl_Position=c0;}`;
const HAIR_FS = `#version 300 es
precision highp float;in vec3 wp,wt;in float cov,tt,kv,sk,tn,grp;out vec4 o;
uniform vec3 eye,viewDir,keyC,fillC,rimC,kc,ink,hcol,bcol,lcol;uniform float ortho,expo,ghost,grain,tr,lens,pass;uniform vec3 acc;
${COMMON}
${LENSF}
in float sd_;
void main(){int g=int(grp+.5);float e=1.-pow(abs(sd_),3.);float al=cov*e;if(pass>.5&&(al<.004||cov>=.6&&e>=.5&&(g<=1||g==4)))discard;vec3 T=normalize(wt);vec3 V=ortho>.5?viewDir:normalize(eye-wp);vec3 L=normalize(kc-wp);
 vec3 base=(g==7?hcol:g>=5?lcol:g==4?bcol:hcol)*(.8+.4*tn)*mix(1.,1.18,tt*tt);
 float TL=dot(T,L),sTL=sqrt(max(0.,1.-TL*TL));vec3 H=normalize(L+V);float TH=dot(T,H);
 float r1=pow(sqrt(max(0.,1.-(TH+.07)*(TH+.07))),90.),r2=pow(sqrt(max(0.,1.-(TH-.11)*(TH-.11))),20.);
 float k=kv*kv;vec3 c=base*(keyC*k*(.30+.70*sTL)*1.15+fillC*(.25+sk)*1.15+rimC*sk*.35)+keyC*k*(r1*.04*(.4+.6*sqrt(base/max(base.r,.01)))+r2*sqrt(base)*.24)*(g>=5?.3:g==4?.45:1.);
 vec3 Lr=normalize(vec3(950.,550.,-750.)-wp);float rr=dot(T,normalize(Lr+V));c+=rimC*sk*pow(sqrt(max(0.,1.-rr*rr)),40.)*(g==4?.03:.25);   // (the brows: hardly a rim sheen, which on their short hairs on the dark side read as a grey-white tail)
 if(lens>0.)c=lensSeen(c,wp,vec3(0,0,1),0.);
 c=tone(c,expo);c=mix(c,ink,ghost);c+=(h12(gl_FragCoord.xy+tr)-.5)*grain;o=vec4(c,pass<.5?1.:al);}`;
// widths (mm): a head strand stands for a lock of a few hairs
const GROUPS = ['hair', 'bun', 'baby', 'fly', 'brow', 'lash', 'low', 'whisk'], SUB = [2, 2, 2, 2, 2, 2, 2, 3];
/** control points -> smooth ribbons (two vertices per point, Catmull-Rom between control points) */
function strandMesh(st, bin) {
  const lo = st.lo, hi = st.hi, sc = [0, 1, 2].map(k => (hi[k] - lo[k]) / 65535); let nv = 0, ni = 0;
  const plan = st.groups.map(G => { const gi = GROUPS.indexOf(G.g), S = SUB[gi], m = (G.k - 1) * S + 1; nv += G.n * m * 2; ni += G.n * (m - 1) * 6; return { ...G, gi, S, m }; });
  const pos = new Float32Array(nv * 3), tan = new Float32Array(nv * 3), A = new Uint8Array(nv * 4), B = new Uint8Array(nv * 4), I = new Uint32Array(ni); let v = 0, ii = 0; const ranges = [];
  let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const G of plan) {
    const q = new Uint16Array(bin, G.o, G.n * G.k * 3), l = new Uint8Array(bin, G.o + G.n * G.k * 6, G.n * G.k * 2), wq = new Uint8Array(bin, G.o + G.n * G.k * 8, G.n), start = ii;
    // order: front to back (the camera mostly looks from the front: hidden hair fails the depth test early), dealt into 3 interleaved
    // thirds, so the first third alone (small views) is still spread over the whole head
    const zf = s => { let z = 0; for (let k = 0; k < G.k; k++) z += q[(s * G.k + k) * 3 + 2]; return z; };
    const byz = [...Array(G.n).keys()].map(s => [s, zf(s) + rnd() * 2]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const order = globalThis.__sortHair === 0 ? (() => { const o = [...Array(G.n).keys()]; for (let i = G.n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; })() : [0, 1, 2].flatMap(r => byz.filter((_, i) => i % 3 === r));
    for (const s of order) {
      const P = k => { const o = (s * G.k + Math.min(G.k - 1, Math.max(0, k))) * 3; return [lo[0] + q[o] * sc[0], lo[1] + q[o + 1] * sc[1], lo[2] + q[o + 2] * sc[2]]; };
      const tone = Math.round(rnd() * 255), wv = Math.round(wq[s] * (.75 + .25 * rnd())), v0 = v;
      for (let j = 0; j < G.m; j++) {
        const f = j / G.S, k = Math.min(G.k - 2, Math.floor(f)), u = f - k, p0 = P(k - 1), p1 = P(k), p2 = P(k + 1), p3 = P(k + 2);
        const cr = (a, b, c, d) => .5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
        const dc = (a, b, c, d) => .5 * ((-a + c) + 2 * (2 * a - 5 * b + 4 * c - d) * u + 3 * (-a + 3 * b - 3 * c + d) * u * u);
        const x = [0, 1, 2].map(i => cr(p0[i], p1[i], p2[i], p3[i])), t = [0, 1, 2].map(i => dc(p0[i], p1[i], p2[i], p3[i]));
        const li = (s * G.k + k) * 2, kv = l[li] * (1 - u) + l[Math.min(li + 2, (s * G.k + G.k - 1) * 2)] * u, sk = l[li + 1] * (1 - u) + l[Math.min(li + 3, (s * G.k + G.k - 1) * 2 + 1)] * u;
        for (let side = 0; side < 2; side++) { pos.set(x, v * 3); tan.set(t, v * 3); A.set([side * 255, Math.round(j / (G.m - 1) * 255), kv, sk], v * 4); B.set([0, tone, G.gi, wv], v * 4); v++; }
      }
      for (let j = 0; j < G.m - 1; j++) { const a = v0 + j * 2; I.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], ii); ii += 6; }
    }
    ranges.push({ g: G.g, start, count: ii - start });
  }
  return { pos, tan, A, B, I, ranges };
}


const FUR_VS = `#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=1)in vec4 au;layout(location=2)in vec4 n;layout(location=3)in vec4 ak;layout(location=4)in vec4 af;layout(location=5)in vec4 ar;layout(location=6)in vec4 am;layout(location=7)in vec4 ax;
uniform mat4 vp,model;uniform vec3 lo,hi,eye,keyC,fillC,rimC,viewDir,kc;uniform float k,flen,ortho,fch,fden,fcurl;uniform vec3 fcol,fco;out vec3 op,cb,bt,dif,spc;out float L,dn,ef,sv;
void main(){vec3 q=lo+p*(hi-lo);vec3 nn=normalize(n.xyz);float cv=ax.a;
 // a short cut thins out over the last centimetre: fewer hairs (density squared), a little shorter, fainter
 L=mix(ax.g,.45+.55*smoothstep(.05,.7,cv),fch)*flen;dn=mix(1.,min(1.,pow(cv,1.6)*fden*1.75),fch);ef=mix(step(.3,L),smoothstep(.0,.45,cv),fch);
 sv=cv*(1.-fch);   // the cat: how much of a stripe is here (each hair is then either dark or light, so the stripe's edge is broken up by hairs)
 {vec3 w0=(model*vec4(q,1.)).xyz;vec3 V0=ortho>.5?viewDir:normalize(eye-w0);float gz=1.-abs(dot(normalize(mat3(model)*nn),V0));L*=1.+(1.-fch)*.45*gz*gz-fch*.55*gz*gz*gz;}   // the cat's outline: hairs seen side on stand a little farther out; a short cut's a little nearer in (its shells seen edge on read as a blurred rim round the head)
 // combed: away from the nose on the head (fco: a cat's just behind its nose, a dog's at its tip), downward on the neck and chest
 vec3 c=normalize(q-fco)+vec3(0.,-1.4,0.)*smoothstep(-20.,-60.,q.y)+vec3(0.,-.5,0.);c=c-nn*dot(c,nn);c=length(c)>1e-4?normalize(c):vec3(0,-1,0);
 vec3 s=q+nn*L*k+c*L*k*k*.55*(1.-.85*fcurl);op=q;cb=c;bt=normalize(cross(nn,c));vec4 w=model*vec4(s,1.);gl_Position=vp*w;
 // the light, per vertex and shell (it changes slowly over the fur): what the albedo is multiplied by, and the sheen added
 vec3 Ek=ak.rgb*ak.rgb,Ef=af.rgb*af.rgb,Er=ar.rgb*ar.rgb;vec3 N=normalize(mat3(model)*nn);vec3 T=normalize(mat3(model)*normalize(nn*.6+c*(.4+k)));
 vec3 V=ortho>.5?viewDir:normalize(eye-w.xyz);vec3 Lk=normalize(kc-w.xyz);float TL=dot(T,Lk);vec3 H=normalize(Lk+V);float TH=dot(T,H);
 float ao=mix(.66,1.,k);float rv=pow(1.-max(dot(N,V),0.),3.);vec3 alb0=mix(am.rgb*am.rgb,fcol,fch)*mix(mix(.95,.70,fch),mix(1.42,1.5,fch),k);
 dif=alb0*((keyC*Ek*(.6+.4*sqrt(max(0.,1.-TL*TL)))+fillC*Ef+rimC*Er*1.2)*ao+rimC*smoothstep(.02,.5,Er.b)*rv*1.5*k);
 spc=keyC*smoothstep(.02,.5,Ek.b)*pow(sqrt(max(0.,1.-TH*TH)),60.)*.06*k;}`;
const FUR_FS = `#version 300 es
precision highp float;in vec3 op,cb,bt,dif,spc;in float L,dn,ef,sv;out vec4 o;
uniform mat4 model;uniform sampler2D tf;uniform vec3 ink,eye;uniform float expo,grain,ghost,tr,k,lens,ftile,acmp,tsat,fcurl,fadeY,fedge;uniform vec4 cA,cB;uniform vec3 acc;
${COMMON}
${LENSF}
void main(){
 // the hairs: tufts (6 mm tile) and single hairs (2 mm tile), in the fur's own frame, stretched along the way it is combed (hairs that
 // flow, not noise); a hair is there while its own height is above this shell. Blended, not discarded (cheaper on tiled phone GPUs)
 // (tight curls, fcurl 1: round tufts, no combed lean)
 vec3 q=op-cb*k*L*.9*(1.-fcurl);vec2 pq=vec2(dot(q,bt),dot(q,cb)*mix(.33,1.,fcurl));vec4 a=texture(tf,pq/(6.*ftile)),b=texture(tf,pq/(2.1*ftile)+.37);
 // which hairs grow where it thins: a random number per small cell (the texture's tone channel is averaged away by the mip levels,
 // which made the thinning a hard line)
 float r1=h12(floor(pq*1.4/ftile)),r2=h12(floor(pq*3.6/ftile)+17.);
 // (fedge, a soft hairline: no thinning cells, which read as crumbs where the scalp shows; the hairs fade by the density instead)
 float fs=step(.001,fedge);float hgt=max(a.r*(.65+.35*a.g)*max(step(r1,dn),fs),b.r*(.7+.3*b.g)*.92*max(step(r2,dn),fs));float al=smoothstep(k*.98,k*.98+.05,hgt)*mix(1.,smoothstep(.0,.85,dn),fs);
 // too small for single hairs (the fine layer's mip level above ~1): the share of the area its hairs cover at this height instead
 // (a short cut with every shell drawn too, once its thinning cells are under 2-3 px (the group): there they made the hairline a row of hard
 // pixels; nearer, the single hairs are what makes it look like hair)
 float lam=log2(max(length(dFdx(pq)),length(dFdy(pq)))*256./(2.1*ftile)),wcv=0.,cpx=length(fwidth(pq))*1.4/ftile;if(lam>.6&&(acmp>1.001||ftile<.99&&cpx>1.6)){wcv=smoothstep(.6,2.,lam)*(acmp>1.001?1.:smoothstep(1.6,3.,cpx));float pA=clamp(((cA.x*k+cA.y)*k+cA.z)*k+cA.w,0.,1.),pB=clamp(((cB.x*k+cB.y)*k+cB.z)*k+cB.w,0.,1.);al=mix(al,1.-(1.-pA*dn)*(1.-pB*dn),wcv);}
 al*=ef*mix(1.,mix(.5,.95,fcurl),step(ftile,.99));if(acmp>1.001)al=1.-pow(1.-min(al,.995),acmp*(1.+.6*smoothstep(1.5,3.,lam)));   // (acmp > 1: fewer shells standing in for more)
 al*=smoothstep(fadeY,fadeY+110.,op.y);   // the bust's fade (a cat's fur in the group)
 if(al<.004){o=vec4(0);return;}   // (a buzz cut's hairs are half see-through: the scalp shows)
 vec3 c=dif*(ftile>.99?.84+.2*a.b+.12*b.b:.80+.4*a.b)+spc;   // (a cat: the tufts' tone a little less, the single hairs' a little more: no patches of 6 mm)
 // a cat's pale fur (muzzle, chin, bib) shows its hairs by the shade between them: more tone there (ftile 1 = a cat's coat)
 if(ftile>.99)c*=mix(1.,(.66+.68*a.b*a.b+.25*(hgt-k))/(.84+.2*a.b+.12*b.b),smoothstep(.10,.35,dot(dif,vec3(.3,.6,.1))));
 // tight curls: every small tuft a little dome, dark at its edge, a dim sheen on top (a cap of coils, not a smooth felt)
 if(fcurl>0.){float dm=max(a.r,b.r);c=c*mix(1.,.2+1.3*dm,fcurl)+(dif*1.4+spc*2.)*fcurl*dm*dm*dm;}
 // (with few shells standing in for many, the curls lose their dark edges: as dark again as with all of them)
 if(fcurl>0.)c*=1.-fcurl*max(.2*smoothstep(1.2,3.,acmp),.32*wcv);   // (so do the curls too small to draw one by one)
 if(sv>.02&&sv<.98){float rq=(a.r*(.65+.35*a.g)*step(r1,dn)>=b.r*(.7+.3*b.g)*.92*step(r2,dn)?a.b:b.b)*.8+r1*.2,cp=length(fwidth(pq))*1.1;c*=mix(mix(1.,.42,step(rq,sv))/(1.-sv*.58),1.-.3*sv,smoothstep(.35,.8,cp));}   // dark or light hair, not a blend: each hair by its own tone (furTexture b), so a stripe's edge follows the hairs (cells of 1 mm made blocks);
 // where a cell is only a few pixels, about their average: soft stripes, not specks
 if(fedge>0.)c*=mix(1.-fedge,1.,smoothstep(.12,.75,dn));
 if(tsat<.999)c*=tsat;   // the cat in a small view: its dense fur as dark as the coat it covers (the lower shells' shade is missing)
 if(lens>0.)c=lensSeen(c,(model*vec4(op,1.)).xyz,normalize(mat3(model)*cross(cb,bt)),1.);   // (the root's place and normal: bt = normal x comb)
 c=tone(c,expo);c=mix(c,ink,ghost);c+=(h12(gl_FragCoord.xy+tr)-.5)*grain;o=vec4(c*al,al);}`;
/** fur: round tufts and single hairs, r = height profile (1 at the centre of a hair), g = its length, b = its tone */
function furTexture() {
  const N = 256, out = new Uint8Array(N * N * 4); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const H = new Float32Array(N * N), G = new Float32Array(N * N), B = new Float32Array(N * N);
  for (let i = 0; i < 2600; i++) { const cx = r() * N, cy = r() * N, rad = 2.2 + 3.5 * r() ** 2, len = .55 + .45 * r(), tn = r();
    for (let y = Math.floor(cy - rad - 1); y <= cy + rad + 1; y++) for (let x = Math.floor(cx - rad - 1); x <= cx + rad + 1; x++) { const d = Math.hypot(x - cx, y - cy) / rad; if (d >= 1) continue; const j = ((y + N) % N) * N + ((x + N) % N), v = (1 - d * d) * len; if (v > H[j]) { H[j] = v; G[j] = len; B[j] = tn; } } }
  for (let j = 0; j < N * N; j++) { out[j * 4] = H[j] * 255; out[j * 4 + 1] = G[j] * 255; out[j * 4 + 2] = B[j] * 255; out[j * 4 + 3] = 255; }
  // how much of the area the hairs of each layer cover above a height t (17 steps 0..1): what a shell shows when the picture is too small
  // for single hairs (the texture's coarse mip levels average them away, and the scalp would show through)
  const cov = (a, b) => Array.from({ length: 17 }, (_, i) => { const t = i / 16 * .98; let n = 0; for (let j = 0; j < N * N; j++) if (Math.round(H[j] * 255) / 255 * (a + b * Math.round(G[j] * 255) / 255) > t) n++; return n / (N * N); });
  out.cA = cov(.65, .35); out.cB = cov(.7 * .92, .3 * .92); return out;
}

/** pores, fine lines and blotches on a 256 x 256 tile that repeats: rg = slope, b = cavity, a = blotch */
function poreTexture() {
  const N = 256, H = new Float32Array(N * N), B = new Float32Array(N * N); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const at = (x, y) => ((y + N) % N) * N + ((x + N) % N);
  // pores: one per cell of a jittered 18 x 18 grid (about .5 mm apart on a 9 mm tile), small soft pits of random depth
  const G = 18;
  for (let gy = 0; gy < G; gy++) for (let gx = 0; gx < G; gx++) {
    const cx = (gx + .2 + .6 * r()) * N / G, cy = (gy + .2 + .6 * r()) * N / G, rad = 1.1 + 1.6 * r(), dep = .5 + r();
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const X = Math.floor(cx) + x, Y = Math.floor(cy) + y, d2 = ((X - cx) ** 2 + (Y - cy) ** 2) / (rad * rad); if (d2 < 9) H[at(X, Y)] -= dep * Math.exp(-d2); }
  }
  // fine lines: a few families of shallow grooves crossing at angles (the skin's own net)
  const waves = []; for (let k = 0; k < 7; k++) { const a = r() * Math.PI, f = (6 + Math.floor(r() * 7)) * 2; waves.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), r() * 6.28, .10 + .1 * r()]); }
  // tileable blotches: a few low harmonics
  const bl = []; for (let k = 0; k < 9; k++) bl.push([Math.floor(r() * 5) - 2, Math.floor(r() * 5) - 2, r() * 6.28, r()]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let h = 0; for (const [fx, fy, ph, am] of waves) { const v = Math.sin((fx * x + fy * y) / N * 2 * Math.PI + ph); h -= am * Math.pow(Math.max(0, v), 8); }
    H[at(x, y)] += h; let b = 0; for (const [fx, fy, ph, am] of bl) b += am * Math.sin((fx * x + fy * y) / N * 2 * Math.PI + ph); B[at(x, y)] = b;
  }
  let bmin = 1e9, bmax = -1e9; for (const v of B) { bmin = Math.min(bmin, v); bmax = Math.max(bmax, v); }
  const out = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = at(x, y), dx = (H[at(x + 1, y)] - H[at(x - 1, y)]) * .5, dy = (H[at(x, y + 1)] - H[at(x, y - 1)]) * .5;
    out[i * 4] = Math.max(0, Math.min(255, 128 - dx * 150)); out[i * 4 + 1] = Math.max(0, Math.min(255, 128 - dy * 150)); out[i * 4 + 2] = Math.max(0, Math.min(255, 205 + H[i] * 110)); out[i * 4 + 3] = Math.round((B[i] - bmin) / (bmax - bmin) * 255);
  }
  return out;
}

/** an eyeball with the cornea's bulge, in the eye's own mm (z = where it looks) */
function eyeball(RL = 5.9, Ap = 12.86) {
  const n = 64, m = 40, P = [], I = [], ZL = Math.sqrt(11.7 ** 2 - RL * RL), zc = (Ap * Ap - 11.7 ** 2) / (2 * (Ap - ZL)), rc = Ap - zc;
  for (let j = 0; j <= m; j++) { const th = Math.PI * j / m; for (let i = 0; i < n; i++) { const ph = 2 * Math.PI * i / n; let d = [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)], r = 11.7;
    // cornea: a sphere of 7.8 mm radius whose rim is the limbus (5.9 mm)
    const z = Math.cos(th) * 11.7; if (z > ZL - .3) r = Math.max(11.7, (d[2] * zc + Math.sqrt((d[2] * zc) ** 2 - zc * zc + rc * rc))); P.push(d[0] * r, d[1] * r, d[2] * r); } }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n, c = a + n, d = b + n; I.push(a, c, b, b, c, d); }
  return { P: new Float32Array(P), I: new Uint16Array(I), ZL, zc };
}

export function installReal(GL) {
  const P = GL.prototype;
  P.initReal = function () {
    const g = this.g; this.skin = this.prog(SKIN_VS, SKIN_FS); this.eyeP = this.prog(EYE_VS, EYE_FS); this.hairP = this.prog(HAIR_VS, HAIR_FS); this.cardP = this.prog(CARD_VS, CARD_FS);
    const t = this.poreTex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, 256, 256, 0, g.RGBA, g.UNSIGNED_BYTE, poreTexture()); g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.REPEAT); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.REPEAT);
    const an = g.getExtension('EXT_texture_filter_anisotropic'); if (an) g.texParameterf(g.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    this.eyes_ = {}; this.furP = this.prog(FUR_VS, FUR_FS);
    const f = this.furTex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, f); const ft = furTexture(); this.furCov = [cubic(ft.cA), cubic(ft.cB)]; g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, 256, 256, 0, g.RGBA, g.UNSIGNED_BYTE, ft); g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.REPEAT); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.REPEAT); if (an) g.texParameterf(g.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  };
  P.eyeMesh = function (RL) {
    if (this.eyes_[RL]) return this.eyes_[RL]; const g = this.g, e = eyeball(RL, RL > 7 ? 13.6 : 12.86), vao = g.createVertexArray(); g.bindVertexArray(vao); let b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, e.P, g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.FLOAT, false, 12, 0);
    b = g.createBuffer(); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, b); g.bufferData(g.ELEMENT_ARRAY_BUFFER, e.I, g.STATIC_DRAW); g.bindVertexArray(null); return this.eyes_[RL] = { vao, n: e.I.length, ZL: e.ZL, zc: e.zc };
  };
  /** the lighter triangle list of a loaded sitter (a sixth of the triangles, same vertices), for the group photo; until it is here the full one is drawn */
  P.loadLod = async function (h, base = 'assets/') {
    if (!h.lod || h.lvao || h.lodP) return; h.lodP = 1;
    try { const r = await fetch(base + 'real/' + h.name + '_lod.bin?v=' + h.lod.v); if (!r.ok) throw new Error(h.name); const I = await unLod(await r.arrayBuffer(), h.lod.t * 3); if (!this.g.isContextLost()) h.lvao = h.mkVao(I); } catch (e) { h.lodP = 0; } };
  P.loadReal = async function (name, meta, base) {
    const r = await fetch(base + 'real/' + name + '.mz' + (meta.mz ? '?v=' + meta.mz : '')); if (!r.ok) throw new Error(name);
    const im = meta.tex ? fetch(base + 'real/' + meta.tex).then(r => r.blob()).then(b => createImageBitmap(b, { colorSpaceConversion: 'none' })) : null;
    const ci = meta.cards ? fetch(base + 'real/' + meta.cards.tex).then(r => r.blob()).then(b => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })) : null;
    const [{ bin, hb, cb }, img, cimg] = await Promise.all([unpack(await r.arrayBuffer()), im, ci]);
    const h = { ...meta, name, bin, hb, cb, img, cimg, real: true }; this.uploadReal(h); return h;
  };
  P.uploadReal = function (h) {
    const g = this.g, v = h.v, bin = h.bin; let o = 0; const take = n => { const s = o; o += n; return s; }; h.lvao = null; h.lodP = 0;
    const pos = take(v * 6), nrm = take(v * 4), lit = take(v * 12), pa = take(v * 8), idx = take(h.t * 12), ao = take(2 * 32 * 64 * 4);
    h.q = new Uint16Array(bin, pos, v * 3);
    const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Uint8Array(bin), g.STATIC_DRAW);
    const vao = I => { const va = g.createVertexArray(); g.bindVertexArray(va); g.bindBuffer(g.ARRAY_BUFFER, b);
      g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.UNSIGNED_SHORT, true, 6, pos); g.enableVertexAttribArray(2); g.vertexAttribPointer(2, 4, g.BYTE, false, 4, nrm);
      for (let k = 0; k < 3; k++) { g.enableVertexAttribArray(3 + k); g.vertexAttribPointer(3 + k, 4, g.UNSIGNED_BYTE, true, 12, lit + 4 * k); }
      for (let k = 0; k < 2; k++) { g.enableVertexAttribArray(6 + k); g.vertexAttribPointer(6 + k, 4, g.UNSIGNED_BYTE, true, 8, pa + 4 * k); }
      if (h.tex) { g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 4, g.UNSIGNED_SHORT, true, 8, ao + 2 * 32 * 64 * 4); } else { g.disableVertexAttribArray(1); g.vertexAttrib4f(1, 0, 0, 0, 0); }
      const e = g.createBuffer(); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, e); g.bufferData(g.ELEMENT_ARRAY_BUFFER, I, g.STATIC_DRAW); g.bindVertexArray(null); return va; };
    const I = new Uint32Array(bin.slice(idx, idx + h.t * 12)); h.vao = vao(I); h.i32 = true;
    h.mkVao = vao;   // (for the lighter triangle list, loadLod)
    if (h.fur || h.buzz) {   // the shells only over the triangles that grow fur or hair (on a person that is the scalp: an eighth of the mesh)
      // the cat's short fur (face, under 5.5 mm) first: it is drawn with fewer shells than the long fur of the ruff and chest
      const P8 = new Uint8Array(bin, pa, v * 8), ch = h.fur ? 5 : 7, F = [], G = []; for (let t = 0; t < h.t; t++) { const a = I[3 * t], c = I[3 * t + 1], d = I[3 * t + 2], m = Math.max(P8[8 * a + ch], P8[8 * c + ch], P8[8 * d + ch]); if (m) (h.fur && m <= 117 ? F : G).push(a, c, d); }
      h.fs = F.length; h.fn = F.length + G.length; h.fvao = vao(new Uint32Array([...F, ...G])); }
    if (h.img) { const k = h.skinTex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, k); g.texImage2D(g.TEXTURE_2D, 0, g.SRGB8_ALPHA8, g.RGBA, g.UNSIGNED_BYTE, h.img); g.generateMipmap(g.TEXTURE_2D);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      const an = g.getExtension('EXT_texture_filter_anisotropic'); if (an) g.texParameterf(g.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
    const t = h.aoTex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, 64 * 2, 32, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(bin, ao, 2 * 32 * 64 * 4));
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    if (h.cb && h.cimg) this.uploadCards(h);
    if (h.hb) { const m = h.sm || (h.sm = strandMesh(h.strands, h.hb)); h.hvao = g.createVertexArray(); g.bindVertexArray(h.hvao);
      [[m.pos, 3, g.FLOAT, false], [m.tan, 3, g.FLOAT, false], [m.A, 4, g.UNSIGNED_BYTE, true], [m.B, 4, g.UNSIGNED_BYTE, true]].forEach(([arr, n, ty, nz], k) => { const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, arr, g.STATIC_DRAW); g.enableVertexAttribArray(k); g.vertexAttribPointer(k, n, ty, nz, 0, 0); });
      const e = g.createBuffer(); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, e); g.bufferData(g.ELEMENT_ARRAY_BUFFER, m.I, g.STATIC_DRAW); h.hranges = m.ranges; g.bindVertexArray(null); }
  };
  P.uploadCards = function (h) {
    const g = this.g, C = h.cards, cv = C.v, cb = h.cb; h.cvao = g.createVertexArray(); g.bindVertexArray(h.cvao); const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Uint8Array(cb), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.UNSIGNED_SHORT, true, 8, 0); g.enableVertexAttribArray(2); g.vertexAttribPointer(2, 4, g.BYTE, true, 8, cv * 8); g.enableVertexAttribArray(3); g.vertexAttribPointer(3, 4, g.BYTE, true, 8, cv * 8 + 4);
    g.enableVertexAttribArray(4); g.vertexAttribPointer(4, 2, g.UNSIGNED_SHORT, true, 4, cv * 16); g.enableVertexAttribArray(5); g.vertexAttribPointer(5, 4, g.UNSIGNED_BYTE, true, 4, cv * 20);
    const e = g.createBuffer(); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, e); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint8Array(cb, cv * 24, C.t * 12), g.STATIC_DRAW); g.bindVertexArray(null);
    const t = h.cardTex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, h.cimg); g.generateMipmap(g.TEXTURE_2D);
    const wr = C.style === 'wear' ? g.REPEAT : g.CLAMP_TO_EDGE;   // what is worn: a tiling fibre texture
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, wr); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, wr);
    const an = g.getExtension('EXT_texture_filter_anisotropic'); if (an) g.texParameterf(g.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  };
  /** one real sitter in the current view: skin, eyes (looking at `gaze`, world mm) */
  P.drawReal = function (h, it, v, L, lvp) {
    const g = this.g, model = it.model || ident(), u0 = this.skin.u; g.useProgram(this.skin.p); const u = u0;
    // a small view (the side diagram, a guess thumbnail): no hat fibres, two fur shells; they cannot be seen there and cost as much as in the big one
    // or a sitter seen small in a big view (the group photo): 10 cm of it under 90 pixels high
    const vp0 = g.getParameter(g.VIEWPORT), V_ = v.vp, cw = V_[3] * model[12] + V_[7] * model[13] + V_[11] * model[14] + V_[15], px10 = 100 * Math.hypot(model[4], model[5], model[6]) * Math.abs(V_[5]) / Math.max(1e-6, Math.abs(cw)) * vp0[3] / 2;
    const tiny = vp0[2] * vp0[3] < 420 * 420 || px10 < 90;
    const set = u => { g.uniformMatrix4fv(u.vp, false, v.vp); g.uniformMatrix4fv(u.model, false, model); g.uniformMatrix4fv(u.lvp, false, lvp || ident()); g.uniform3fv(u.eye, v.lens ? v.lens.pos : v.eye); g.uniform1f(u.ortho, v.ortho ? 1 : 0); g.uniform3fv(u.viewDir, v.viewDir || [0, 0, 1]);
      g.uniform3fv(u.keyC, L.key); g.uniform3fv(u.fillC, L.fill); g.uniform3fv(u.rimC, L.rim); g.uniform1f(u.grain, L.grain); g.uniform1f(u.tr, 0); g.uniform1f(u.expo, L.expo * (it.expo || 1)); g.uniform1f(u.ghost, it.ghost || 0); g.uniform3fv(u.ink, it.ink || [0, 0, 0]);
      g.uniform1f(u.lens, v.lens ? v.lens.amount : 0); g.uniform3fv(u.acc, v.lens ? v.lens.acc : [0, 0, 0]); g.uniform1i(u.ts, 2); g.uniform3fv(u.kc, KEY.c); g.uniform3fv(u.ku, KEY.u); g.uniform3fv(u.kw, KEY.w); };
    set(u); g.uniform3fv(u.lo, h.lo); g.uniform3fv(u.hi, h.hi); g.uniform1i(u.tp, 3); g.uniform1f(u.detail, h.fur ? 0 : v.detail ?? 1); g.uniform3fv(u.tint, h.tint || [1, 1, 1]); g.uniform1i(u.tsk, 6); g.uniform4fv(u.ls, h.ls); g.uniform1f(u.hcap, h.fur ? 0 : h.buzz ? h.buzz.hcap ?? 0 : 1); g.uniform1f(u.neck, h.shirt ? 1 : 0); const fade = h.fur ? !!it.fade : it.fade !== 0, fy = h.lo[1] + (h.fur && it.fade > 1 ? Math.min(it.fade, 80) : .5); g.uniform1f(u.fadeY, fade ? fy : -1e4);   // (a cat fades only when asked; a person always, unless asked not to: it.fade 0, the cropped lifelike group)
    { // the arm ends fade only for a camera in front; seen from the side they are a bust's rounded shoulders
      const ax = [model[0], model[1], model[2]], la = Math.hypot(...ax), c = [model[12], model[13], model[14]], e = v.lens ? v.lens.pos : v.eye;
      const d = v.ortho ? v.viewDir || [0, 0, 1] : [e[0] - c[0], e[1] - c[1], e[2] - c[2]], ld = Math.hypot(...d) || 1, sx = Math.abs(ax[0] * d[0] + ax[1] * d[1] + ax[2] * d[2]) / la / ld;
      g.uniform1f(u.armF, 1 - Math.min(1, Math.max(0, (sx - .3) / .3))); } g.uniform1f(u.stx, h.buzz ? h.buzz.stx ?? 1 : 0); g.uniform3fv(u.shirtC, h.shirt || [0, 0, 0]); g.uniform3fv(u.skt, h.skt || [1, 1, 1]); g.uniform3fv(u.shw, h.shw || [1, 1, 1]); g.uniform1f(u.browK, h.skinTex && h.strands ? .8 : 0); g.uniform1f(u.lite, px10 < 90 && !v.lens ? 1 : 0); g.uniform1f(u.sock, h.sock || 0); g.uniform1f(u.gran, h.gran || 0); g.uniform3fv(u.bunP, h.bunP || [0, 0, 0]); g.uniform3fv(u.eyeP, h.eyes ? [Math.abs(h.eyes[0][0]), h.eyes[0][1], h.eyes[0][2]] : [0, 0, -1e4]); if (h.strands) { const sc_ = h.strands.col, gr_ = h.strands.grey || 0; g.uniform3fv(u.browC, h.strands.brow ? sc_.map(x => x * h.strands.brow) : sc_.map(x => (x * (1 - gr_) + .32 * gr_) * .62)); } g.activeTexture(g.TEXTURE6); g.bindTexture(g.TEXTURE_2D, h.skinTex || this.poreTex);
    g.activeTexture(g.TEXTURE3); g.bindTexture(g.TEXTURE_2D, this.poreTex); g.bindVertexArray(h.vao); const sk = this.skip || ''; if (!sk.includes('s')) { const lo_ = px10 < 90 && h.lvao, T_ = lo_ ? h.lod.t : h.t, t0 = fade ? (lo_ ? h.lod.tf : h.tf) ?? 0 : T_; if (lo_) g.bindVertexArray(h.lvao); if (t0) g.drawElements(g.TRIANGLES, t0 * 3, g.UNSIGNED_INT, 0); if (t0 < T_) { g.colorMask(false, false, false, false); g.drawElements(g.TRIANGLES, (T_ - t0) * 3, g.UNSIGNED_INT, t0 * 12); g.colorMask(true, true, true, true); g.depthFunc(g.LEQUAL); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.drawElements(g.TRIANGLES, (T_ - t0) * 3, g.UNSIGNED_INT, t0 * 12); g.disable(g.BLEND); g.depthFunc(g.LESS); } }   // the fading part: its depth first, so only its nearest layer is blended   // (small on screen: the lighter triangle list)   // (only the triangles that can fade are blended: pack.py puts them last, so this costs next to nothing)
    // what is worn and hair cards first: opaque, they hide the shells under them (a hat over the hair)
    if (h.cvao && v.hair !== false && !sk.includes('c')) {   // hair cards: both sides, alpha to coverage, depth written
      const Cu = this.cardP.u; g.useProgram(this.cardP.p); set(Cu); g.uniform3fv(Cu.lo, h.cards.lo); g.uniform3fv(Cu.hi, h.cards.hi); g.uniform3fv(Cu.hcol, h.cards.col); g.uniform3fv(Cu.collarC, h.cards.collar || [.3, .3, .3]); g.uniform1f(Cu.uvs, h.cards.uvs || 1); g.uniform1i(Cu.th, 7);
      g.activeTexture(g.TEXTURE7); g.bindTexture(g.TEXTURE_2D, h.cardTex); g.disable(g.CULL_FACE); g.enable(g.SAMPLE_ALPHA_TO_COVERAGE); g.colorMask(true, true, true, false); g.bindVertexArray(h.cvao);   // colour first: the fragment alpha only picks the samples
      const ns = h.cards.ns ?? 0, n0 = ns * 3, nr = tiny && ns ? 0 : h.cards.t * 3 - n0;   // worn things: the opaque part in one pass (alpha written as 1), then the fibres / hair cards as below
      if (ns) { g.disable(g.SAMPLE_ALPHA_TO_COVERAGE); g.colorMask(true, true, true, true); g.uniform1f(Cu.one, 1); g.drawElements(g.TRIANGLES, n0, g.UNSIGNED_INT, 0); g.enable(g.SAMPLE_ALPHA_TO_COVERAGE); g.colorMask(true, true, true, false); }
      g.uniform1f(Cu.one, 0); if (nr) g.drawElements(g.TRIANGLES, nr, g.UNSIGNED_INT, n0 * 4); g.disable(g.SAMPLE_ALPHA_TO_COVERAGE);
      // then only the alpha of the samples the cards won (same depth, so the samples they left are untouched): 1, so the page behind
      // neither shows through (pale lines) nor adds to the colour (white hair where the canvas is transparent)
      g.colorMask(false, false, false, true); g.depthFunc(g.EQUAL); g.depthMask(false); g.uniform1f(Cu.one, 1); if (nr) g.drawElements(g.TRIANGLES, nr, g.UNSIGNED_INT, n0 * 4);
      g.colorMask(true, true, true, true); g.depthFunc(g.LESS); g.depthMask(true); g.enable(g.CULL_FACE);
    }
    if ((h.fur || h.buzz) && !sk.includes('u')) { // fur: the same mesh drawn again as shells, each a little farther out, the hairs thinning toward their tips
      const F = this.furP.u; g.useProgram(this.furP.p); set(F); g.uniform3fv(F.lo, h.lo); g.uniform3fv(F.hi, h.hi); g.uniform1i(F.tf, 5); g.activeTexture(g.TEXTURE5); g.bindTexture(g.TEXTURE_2D, this.furTex);
      g.uniform1f(F.flen, h.fur ? h.fur * (tiny ? .5 : 1) : h.buzz.len);   // (a cat small on screen: its two shells closer in, or the outer one shows as a pale second outline)
       g.uniform1f(F.fch, h.fur ? 0 : 1); g.uniform3fv(F.fco, h.comb || [0, -14, 30]); g.uniform3fv(F.fcol, h.fur ? [0, 0, 0] : h.buzz.col); g.uniform1f(F.ftile, h.fur ? 1 : h.buzz.tile ?? (h.buzz.curl ? .34 : .45)); g.uniform1f(F.fden, h.buzz ? h.buzz.den ?? .62 : 1); g.uniform1f(F.fcurl, h.buzz?.curl || 0); g.uniform1f(F.fedge, h.buzz?.edge || 0); g.uniform1f(F.fadeY, fade ? fy : -1e4); g.uniform4fv(F.cA, this.furCov[0]); g.uniform4fv(F.cB, this.furCov[1]); const N0 = v.furN ?? this.furN ?? [h.fur ? [6, 5, 4] : [7, 5, 4]][0][Math.min(2, this.hairTier || 0)], N = tiny ? 2 : N0; g.uniform1f(F.acmp, N0 / N); g.uniform1f(F.tsat, tiny && h.fur ? .74 : 1);   // slow devices: fewer shells
      g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false);   // shells blended from the inside out (each one is on top of the last)
      g.bindVertexArray(h.fvao); const Ns = h.fs ? tiny ? 2 : Math.max(3, Math.round(N * .65)) : N;
      for (let k = 1; k <= N; k++) { g.uniform1f(F.k, k / N); g.drawElements(g.TRIANGLES, h.fn - h.fs, g.UNSIGNED_INT, h.fs * 4); }   // long fur: every shell
      if (h.fs) g.uniform1f(F.acmp, Math.max(3, Math.round(N0 * .65)) / Ns); if (h.fs) for (let k = 1; k <= Ns; k++) { g.uniform1f(F.k, k / Ns); g.drawElements(g.TRIANGLES, h.fs, g.UNSIGNED_INT, 0); }   // short fur: fewer
      g.depthMask(true); g.disable(g.BLEND);
    }
    // eyes
    const E = this.eyeP.u; g.useProgram(this.eyeP.p); set(E); g.uniform1i(E.tao, 4); g.activeTexture(g.TEXTURE4); g.bindTexture(g.TEXTURE_2D, h.aoTex); g.uniform3fv(E.iris, h.iris);
    g.uniform3fv(E.fc, FILL.c); g.uniform3fv(E.fu, FILL.u); g.uniform3fv(E.fw, FILL.w);
    const em = this.eyeMesh(h.irisR || 5.9); g.uniform1f(E.RL, h.irisR || 5.9); g.uniform1f(E.ZL, em.ZL); g.uniform1f(E.ZC, em.zc); g.uniform1f(E.ZI, em.ZL - (h.fur ? 1.6 : .55)); g.uniform2fv(E.pupil, h.pupil || [2.3, 2.3]); g.uniform1f(E.cat, h.fur ? 1 : 0);
    const tgt = v.gaze || (v.lens ? v.lens.pos : v.eye); g.bindVertexArray(em.vao); const es = (h.eye_r || 11.7) / 11.7;
    if (!sk.includes('e')) h.eyes.forEach((c, k) => {
      // where the eye looks, in the head's frame (the target is in the world: undo the head's own placement)
      const wc = apply(model, c), dir = norm(sub(tgt, wc)), inv = transpose3(model), dl = norm(mat3v(inv, dir));
      const z = dl, x = norm(cross([0, 1, 0], z)), y = cross(z, x), G = new Float32Array([...x, ...y, ...z]);
      g.uniformMatrix3fv(E.gaze, false, G); g.uniform1f(E.side, k); g.uniform1f(E.seed, k * 17.3 + 3);
      const m = mul(model, mul(translate(...c), new Float32Array([...x.map(a => a * es), 0, ...y.map(a => a * es), 0, ...z.map(a => a * es), 0, 0, 0, 0, 1])));
      g.uniformMatrix4fv(E.model, false, m); g.drawElements(g.TRIANGLES, em.n, g.UNSIGNED_SHORT, 0);
    });
    // strands: thin ribbons, their coverage turned into MSAA samples (no sorting needed)
    if (h.hvao && v.hair !== false && !sk.includes('h')) {
      const Hu = this.hairP.u; g.useProgram(this.hairP.p); set(Hu); const vw = g.getParameter(g.VIEWPORT); g.uniform2f(Hu.vpx, vw[2], vw[3]); g.uniform1f(Hu.pscale, v.vp[5]);
      g.uniform4f(Hu.W0, .66, .42, .045, .055); g.uniform4f(Hu.W1, .16, .14, .09, .16); const col = h.strands.col, gr = h.strands.grey || 0, c = col.map(x => x * (1 - gr) + .32 * gr);
      g.uniform3fv(Hu.hcol, c); g.uniform3fv(Hu.bcol, h.strands.brow ? col.map(x => x * h.strands.brow) : c.map(x => x * .62));
      // (brow: its own shade, no grey: on dark skin the brows must stay darker than the skin)
      g.uniform3fv(Hu.lcol, c.map(x => x * .16 + .002));
      g.disable(g.CULL_FACE); g.bindVertexArray(h.hvao); const tier = this.hairTier || 0, small = vw[2] * vw[3] < 420 * 420 || tiny || tier >= 2, frac = v.hairFrac ?? this.hairFrac ?? (small || tier ? 1 / 3 : .5);   // half the strands; small views (the side diagram) and slow devices (hairTier 1): a third; hairTier 2: no fine hairs either
      const SKG = { hair: 'H', bun: 'H', baby: 'b', fly: 'f', brow: 'w', lash: 'l', low: 'l', whisk: 'k' }; const draw = core => { for (const r of h.hranges) { if (sk.includes(SKG[r.g]) || small && 'bflk'.includes(SKG[r.g]) || tiny && SKG[r.g] !== 'H' || core && !'Hw'.includes(SKG[r.g])) continue; const n = r.g === 'hair' || r.g === 'bun' ? Math.floor(r.count / 6 * frac) * 6 : r.count; g.drawElements(g.TRIANGLES, n, g.UNSIGNED_INT, r.start * 4); } };
      // 1: the solid core of every strand wider than a pixel writes depth; 2: everything blended on top, depth tested, not written.
      // The page's backdrop is CSS (the canvas is transparent there), so alpha is blended too: premultiplied, as the canvas expects
      g.uniform1f(Hu.pass, 0); draw(true);   // (fine hairs are never a pixel wide: no core)
      g.uniform1f(Hu.pass, 1); g.enable(g.BLEND); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false); g.depthFunc(g.LEQUAL); draw();
      g.depthMask(true); g.depthFunc(g.LESS); g.disable(g.BLEND);
      g.enable(g.CULL_FACE);
    }
    g.bindVertexArray(null);
  };
}
// least squares cubic through the 17 coverage steps (within 0.012 of them): the fur shader evaluates it, no indexed uniform array
function cubic(Y) { const A = [0, 1, 2, 3].map(() => [0, 0, 0, 0, 0]); Y.forEach((y, i) => { const t = i / 16, p = [t ** 3, t * t, t, 1]; for (let r = 0; r < 4; r++) { for (let c = 0; c < 4; c++) A[r][c] += p[r] * p[c]; A[r][4] += p[r] * y; } });
  for (let c = 0; c < 4; c++) { for (let r = c + 1; r < 4; r++) { const f = A[r][c] / A[c][c]; for (let k = c; k < 5; k++) A[r][k] -= f * A[c][k]; } }
  const x = [0, 0, 0, 0]; for (let r = 3; r >= 0; r--) { let v = A[r][4]; for (let c = r + 1; c < 4; c++) v -= A[r][c] * x[c]; x[r] = v / A[r][r]; } return x; }
function apply(m, p) { return [0, 1, 2].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]); }
function transpose3(m) { return [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]]; }
function mat3v(a, v) { return [a[0] * v[0] + a[3] * v[1] + a[6] * v[2], a[1] * v[0] + a[4] * v[1] + a[7] * v[2], a[2] * v[0] + a[5] * v[1] + a[8] * v[2]]; }
