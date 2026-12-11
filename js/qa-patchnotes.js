/* Ferro & Lança — carregamento da compatibilidade de Raio. As notas públicas ficam no HTML. */
(function(){
  if(window.__ferroQaPatchnotesV1) return;
  window.__ferroQaPatchnotesV1=true;

  if(!document.querySelector('script[data-ferro-module="raio-balance"]')){
    const s=document.createElement('script');
    s.src='js/raio-balance.js?v=raio-balance-1';
    s.async=false;
    s.dataset.ferroModule='raio-balance';
    (document.head||document.documentElement).appendChild(s);
  }

})();
