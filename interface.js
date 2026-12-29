(() => {
 const toggle=document.getElementById('menuToggle'),menu=document.getElementById('toolMenu'),extractor=document.getElementById('extractor'),fs=document.getElementById('fsView');
 const openMenu=open=>{toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Cerrar menú de herramientas':'Abrir menú de herramientas');menu.hidden=!open;};
 toggle.addEventListener('click',()=>openMenu(menu.hidden));
 document.addEventListener('click',e=>{if(!e.target.closest('.navigation'))openMenu(false);});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){openMenu(false);toggle.focus();}});
 const navigate=toFS=>{
  if(!toFS&&fs.dataset.running==='true'){document.getElementById('fsStatus').textContent='Cancela o espera a que termine el reconocimiento antes de volver.';openMenu(false);return;}
  extractor.hidden=toFS;fs.hidden=!toFS;openMenu(false);
  if(toFS){menu.querySelector('a').removeAttribute('aria-current');menu.querySelector('[data-open-fs]').setAttribute('aria-current','page');document.dispatchEvent(new Event('fs:open'));document.getElementById('fsView').scrollIntoView({block:'start'});}
  else{menu.querySelector('a').setAttribute('aria-current','page');menu.querySelector('[data-open-fs]').removeAttribute('aria-current');extractor.scrollIntoView({block:'start'});}
 };
 menu.querySelector('a').addEventListener('click',e=>{e.preventDefault();navigate(false);});
 document.getElementById('backExtractor').addEventListener('click',()=>navigate(false));
 document.querySelectorAll('[data-open-fs]').forEach(b=>b.addEventListener('click',()=>navigate(true)));
})();
