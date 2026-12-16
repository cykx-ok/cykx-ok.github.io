(() => {
 const repo=new URLSearchParams(location.search).get('tour');
 if(!repo)return;
 function start(){
 const card=[...document.querySelectorAll('.lab-products [data-try]')].find(item=>item.dataset.try===repo);
 if(!card)return;
 const dialog=document.getElementById('tryout');
 let attempts=0;
 const timer=setInterval(()=>{
 const expand=dialog.querySelector('.gallery-tools button:last-child');
 if(dialog.open && expand){clearInterval(timer);if(!dialog.classList.contains('gallery-wide'))expand.click();return;}
 if(++attempts>60){clearInterval(timer);return;}
 if(!dialog.open && attempts%5===1 && card.getClientRects().length)card.click();
 },150);
 dialog.addEventListener('close',()=>{clearInterval(timer);const url=new URL(location.href);url.searchParams.delete('tour');history.replaceState(history.state,'',url);card.focus()},{once:true});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
