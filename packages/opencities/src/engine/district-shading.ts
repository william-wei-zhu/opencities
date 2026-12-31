// Derived from Ariel Elkin's Ciutat viewer/renderer.js at 708bfbd77b45ae465ad1f1cb4784b9b1c52dd11f.
// Coordinates and lighting remain in the model's Y-up frame, in metres.
export const vertex = `
precision highp float;
in vec3 position, normal;
in vec2 uv;
uniform mat4 projectionMatrix, modelViewMatrix, modelMatrix, viewMatrix;
uniform float mirror, mirrorLevel;
out vec3 P, N, L;
out vec2 uv0;
uniform vec3 sun;
vec3 projectSun(vec3 p){
 vec3 r=normalize(cross(vec3(0,1,0),sun)), u=cross(sun,r);
 p-=vec3(290,10,0);
 return vec3(dot(p,r)/735.,dot(p,u)/640.,-dot(p,sun)/645.);
}
void main() {
  P = (modelMatrix * vec4(position,1.)).xyz;
  uv0 = uv;
  N = normal;
  L = .5 + .5 * projectSun(P);
  vec3 p = P;
  p.y = mirrorLevel + (P.y - mirrorLevel) * mirror;
  gl_Position = projectionMatrix * viewMatrix * vec4(p,1.);
}
`;
export const fragment = `
precision highp float;
uniform vec3 eye, sun;
uniform float mirror, mirrorLevel;
vec3 sky(vec3 d){
 float v=pow(clamp(d.y,0.,1.),.52);
 vec3 c=mix(vec3(.91,.957,1.),vec3(.21,.57,.84),v);
 return c+vec3(.25,.213,.16)*pow(max(0.,dot(d,sun)),16.);
}
uniform vec3 daylight;
precision highp sampler2DShadow;
in vec3 P,N,L;
in vec2 uv0;
uniform sampler2D tileMap,reliefMap;
uniform bool tiled,relief;
uniform float reliefScale;
// Use the UV Jacobian so mirrored islands also have the correct bitangent.
vec3 ceramicNormal(vec3 n){
 vec3 px=dFdx(P),py=dFdy(P);
 vec2 ux=dFdx(uv0),uy=dFdy(uv0);
 float det=ux.x*uy.y-ux.y*uy.x;
 vec3 local=texture(reliefMap,uv0).xyz*2.-1.;
 vec3 tangent=(px*uy.y-py*ux.y)*sign(det);
 tangent-=n*dot(n,tangent);
 if(dot(tangent,tangent)<1.e-20)return n;
 tangent=normalize(tangent);
 // Our PNG encodes relief toward image top as +Y. UV +V points down.
 vec3 bitangent=cross(n,tangent)*sign(det*dot(cross(px,py),n));
 return normalize(n*local.z+(local.x*tangent-local.y*bitangent)*reliefScale);
}
out vec4 color;
uniform sampler2DShadow depthMap;
uniform sampler2D reflection;
uniform vec4 albedo;
uniform vec2 surface,screen;
uniform bool water;
uniform float reflecting;
float visibility(float n){
 vec3 s=vec3(L.xy,L.z-(.00012+.00036*(1.-n)));
 vec2 t=.7/vec2(textureSize(depthMap,0));
 return .25*(texture(depthMap,s+vec3(t,0.))+texture(depthMap,s-vec3(t,0.))+texture(depthMap,s+vec3(t.x,-t.y,0.))+texture(depthMap,s+vec3(-t.x,t.y,0.)));
}
void main(){
 if(mirror<0. && P.y<mirrorLevel+.03)discard;
 vec3 V=eye;V.y=mirrorLevel+(V.y-mirrorLevel)*mirror;V-=P;
 float dist=length(V);V/=dist;
 // Mirroring reverses triangle winding. Keep the lining opaque and plain.
 bool exterior=gl_FrontFacing==(mirror>0.);
 vec3 n=normalize(N);if(relief&&exterior)n=ceramicNormal(n);if(dot(n,V)<0.)n=-n;
 float ndl=max(0.,dot(n,sun)),shadow=visibility(ndl);
 float metal=surface.x,rough=surface.y;
 vec3 ambient=mix(vec3(.23,.27,.325),vec3(.49,.57,.66),n.y*.5+.5);
 vec3 diffuse=ambient+vec3(.62,.60,.54)*ndl*shadow;
 float gloss=pow(max(0.,dot(n,normalize(sun+V))),mix(145.,9.,rough));
 vec3 refl=reflect(-V,n);
 float fres=pow(1.-clamp(dot(n,V),0.,1.),4.);
 vec3 pigment=tiled?(exterior?texture(tileMap,uv0).rgb:vec3(.68,.70,.72)):vec3(1.);
 vec3 rgb=albedo.rgb*pigment*diffuse;
 rgb+=shadow*gloss*mix(.18,.68,metal)*(1.-rough);
 rgb=mix(rgb,sky(refl)*(.42+.44*max(0.,refl.y)),(.26*metal+.19*fres)*(1.-rough));
 rgb=pow(max(rgb,vec3(0.))/(1.+.135*rgb),vec3(.4545));
 if(water){
   vec3 tint=mirrorLevel>1.?pow(albedo.rgb,vec3(.5))*mix(.56,1.08,shadow):mix(vec3(.04,.44,.53),vec3(.18,.77,.81),shadow);
   vec2 wave=.00065*vec2(sin(P.z*4.3+P.x*.66),cos(P.z*2.7-P.x*.9));
   vec3 image=reflecting>0.?mix(sky(refl),texture(reflection,gl_FragCoord.xy/screen+wave).rgb,reflecting):sky(refl);
   rgb=mix(tint,image,.29+.47*fres);
 }
 float haze=1.-exp(-max(0.,dist-85.)*.00034);
 color=vec4(mix(rgb,vec3(.85,.925,.97),haze)*daylight,albedo.a);
}
`;
