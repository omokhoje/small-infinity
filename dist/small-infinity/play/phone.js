// Keep the original controls and all their game listeners. Group them for thumbs
// only while playing on a compact screen or a touchscreen.
const compact=matchMedia('(pointer: coarse), (max-width: 680px), (max-width: 1000px) and (max-height: 550px)');
const $=id=>document.getElementById(id);
const hud=$('hud');
const sizeToggle=document.createElement('button');
sizeToggle.type='button';
sizeToggle.id='sizeToggle';
sizeToggle.className='glass';
sizeToggle.setAttribute('aria-controls','bodyBox');
sizeToggle.setAttribute('aria-expanded','false');
sizeToggle.innerHTML='<span><b></b><small></small></span><svg aria-hidden="true"><use href="#chev"/></svg>';

const names={human:'Human',fly:'Fairyfly',crawl:'Beetle',cell:'Cell'};
function updateLabel(){
 const active=$('modes').querySelector('[aria-pressed="true"]');
 const name=Number($('bodyRange').value)===0?'Bacterium':names[active?.dataset.mode]||'Body size';
 const size=$('bodyNumber').textContent;
 const b=sizeToggle.querySelector('b'),s=sizeToggle.querySelector('small');
 if(b.textContent!==name||s.textContent!==size){
  b.textContent=name;s.textContent=size;
  sizeToggle.setAttribute('aria-label','Body size, '+name+', '+size)
 }
}
const menuToggle=document.createElement('button');
menuToggle.type='button';
menuToggle.id='menuToggle';
menuToggle.setAttribute('aria-controls','phoneMenu');
menuToggle.setAttribute('aria-expanded','false');
menuToggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg><span>Menu</span>';

// One drawer at a time. Keep the real journey button available while a
// size change is running or paused, even when its drawer is closed.
function positionJourney(){
 const button=$('journey');
 const dest=button.hasAttribute('data-trip')&&$('bodyBox').hidden?$('phonePrompts'):$('bodyBox');
 if(button.parentElement!==dest)dest.append(button)
}
function drawer(id){
 const menu=id==='phoneMenu',size=id==='bodyBox';
 if(!menu&&!$('placeList').hidden)$('placesToggle').click();
 $('phoneMenu').hidden=!menu;
 $('bodyBox').hidden=!size;
 sizeToggle.setAttribute('aria-expanded',String(size));
 menuToggle.setAttribute('aria-expanded',String(menu));
 menuToggle.querySelector('span').textContent=menu?'Close':'Menu';
 if(id)$(id).scrollTop=0;
 positionJourney()
}
function toggle(event){
 const id=event.currentTarget.getAttribute('aria-controls');
 const open=$(id).hidden;
 drawer(open?id:null);
 if(event.detail===0&&open)$(id).querySelector('input,button').focus({preventScroll:true});
 event.stopPropagation()
}
sizeToggle.onclick=menuToggle.onclick=toggle;
function pressOutside(event){
 if($('bodyBox').hidden&&$('phoneMenu').hidden)return;
 if(event.target.closest('#sizeToggle,#menuToggle,#phoneMenu,#bodyBox'))return;
 drawer(null);
 // A dismissal tap must not start a camera drag or select a landmark.
 if(event.target===$('world')){event.preventDefault();event.stopPropagation()}
}
function preset(event){
 const button=event.target.closest('button');
 if(!button)return;
 if(button.closest('#phoneMenu')&&!button.matches('#placesToggle,#sound')||
    button.matches('#modes button,#cellEnd,#humanEnd,#journey,#change'))drawer(null)
}
function shortcuts(e){
 if($('panel').open||$('spacePanel').open||e.altKey||e.ctrlKey||e.metaKey||e.target.id==='speedValue')return;
 if(e.code==='KeyP'&&!e.repeat){
  e.preventDefault();e.stopPropagation();
  if(!$('placeList').hidden){drawer(null);menuToggle.focus();return}
  drawer('phoneMenu');$('placesToggle').click();$('placesToggle').focus();return
 }
 if($('bodyBox').hidden&&$('phoneMenu').hidden)return;
 if(e.code==='Escape'){
  const trigger=$('bodyBox').hidden?menuToggle:sizeToggle;
  e.preventDefault();e.stopPropagation();drawer(null);trigger.focus({preventScroll:true})
 }else if(/^(Key[GHJMFXK]|Digit[0-4])$/.test(e.code))drawer(null)
}
const watch=new MutationObserver(updateLabel);
const journeyWatch=new MutationObserver(positionJourney);
const restore=[];
function group(id,parent){
 const node=document.createElement('div');node.id=id;parent.append(node);
 restore.push(()=>node.remove());return node
}
function move(id,parent,before=null){
 const node=$(id);
 const anchor=document.createComment(id);
 node.before(anchor);parent.insertBefore(node,before);
 restore.push(()=>anchor.replaceWith(node))
}
function touchLayout(){
 if(compact.matches===document.documentElement.classList.contains('touch-play'))return;
 if(!compact.matches){
  watch.disconnect();journeyWatch.disconnect();
  document.removeEventListener('pointerdown',pressOutside,true);
  document.removeEventListener('keydown',shortcuts,true);
  document.removeEventListener('click',preset,true);
  drawer(null);
  $('bodyBox').hidden=false;positionJourney();
  while(restore.length)restore.pop()();
  sizeToggle.remove();menuToggle.remove();
  document.documentElement.classList.remove('touch-play');
  return
 }
 const nav=hud.querySelector('header nav');
 nav.prepend(sizeToggle);nav.append(menuToggle);
 const menu=group('phoneMenu',$('leftControls'));
 menu.setAttribute('role','group');menu.setAttribute('aria-label','Game controls');
 for(const id of ['places','guide','toolset','carTools','rate','cosmicKey','sound','helpBtn'])move(id,menu);
 const status=group('phoneStatus',hud);
 for(const id of ['readout','lab'])move(id,status);
 const prompts=group('phonePrompts',hud);
 for(const id of ['message','trueScale','free','action'])move(id,prompts);
 const sticks=group('phoneSticks',hud);
 move('pad',sticks);move('bottom',sticks);
 const flight=group('phoneFlight',sticks);
 for(const id of ['flightPanel','rise','fall'])move(id,flight);
 document.documentElement.classList.add('touch-play');
 drawer(null);
 updateLabel();
 watch.observe($('bodyNumber'),{childList:true,characterData:true,subtree:true});
 journeyWatch.observe($('journey'),{attributes:true,attributeFilter:['data-trip']});
 document.addEventListener('pointerdown',pressOutside,true);
 document.addEventListener('keydown',shortcuts,true);
 document.addEventListener('click',preset,true)
}
compact.addEventListener('change',touchLayout);
touchLayout();
