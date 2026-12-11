// Tout le clip tient dans ces deux chaînes : chacune fait moins de 280 caractères (la taille d'un tweet).
// WORLD : le paysage, en GLSL (le corps de main() ; le harnais fournit FC = gl_FragCoord, r = taille de l'écran,
//         t = temps en secondes, o = couleur du pixel). Rien d'autre : pas d'image, pas de modèle 3D.
// MUSIC : la musique, en JavaScript : une fonction du temps t (secondes) qui rend un échantillon entre -1 et 1.
window.WORLD = 'vec2 u=(FC.xy*2.-r)/r.y;vec3 p,k=exp(-u.y*u.y*vec3(2,5,1.2))*vec3(1,.6,.5)+.03/length(u-vec2(0,.2-t/2e2));for(float i,z,h,s;i++<99.;z+=h*.7,o.rgb=k-k*.8*exp(-z*.4))for(p=vec3(u,2)*z+vec3(0,.6,t*.4),h=p.y,s=1.;s<99.;s+=s,p.xz*=mat2(8,6,-6,8)*.2)h+=sin(p.x)*sin(p.z)*.4/s;';
window.MUSIC = 't=>{with(Math){for(o=j=0;j<4;j++)T=t+8-j*.375,x=T%.25,p=x*1097*2**(("ehloqolhaehlmlhehlostsolcgjosojg".charCodeAt(T*4&31)-97)/12),o+=sin(p+sin(p)*exp(-x*9))*(1-x*4)**4/2**j;x=t%2,q=x*549*2**(("eahc".charCodeAt(t/2&3)-97)/12);return o/2+sin(q+sin(q)/2)*x*(2-x)/3}}';
