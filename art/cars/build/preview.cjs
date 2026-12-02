const path='C:/git_personal/rawe_ceek@RW.CARS.DESIGN/art/cars/build/';
const geom=require(path+'geom.cjs'), st=require(path+'styles.cjs');
const cars=geom.all();
const which=(process.argv[2]||'ABCD').split('');
const ids=Object.keys(cars);
let html='<!doctype html><meta charset=utf-8><body style="margin:0;background:#0A1830;color:#ddd;font:12px sans-serif">';
for(const s of which){ html+=st.symbols(s,cars); }
html+='<style>.row{display:flex;flex-wrap:wrap;gap:8px;padding:6px 10px}.row div{background:#12264a;border-radius:6px;padding:4px} svg.c{display:block} .p{background:#f3f0e8!important} :root{--b-bg:#0A1830}</style>';
for(const s of which){
  html+='<div style="padding:4px 10px">Style '+s+'</div><div class="row">';
  for(const id of ids){ const v=st.vb(cars,id); html+='<div class="'+(s==='C'?'':'')+'"><svg class="c" width="'+Math.round(v.w*0.78)+'" height="'+Math.round(v.h*0.78)+'" viewBox="0 0 '+v.w+' '+v.h+'"><use href="#'+s+'-'+id+'"/></svg></div>'; }
  html+='</div>';
}
require('fs').writeFileSync('prev.html',html);
