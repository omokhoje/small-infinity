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
function showSize(open){
 sizeToggle.setAttribute('aria-expanded',String(open));
 $('bodyBox').hidden=!open;
 if(open)$('bodyBox').scrollTop=0
}
function closePlaces(){
 if(!$('placeList').hidden)$('placesToggle').click()
}
sizeToggle.addEventListener('click',()=>{
 closePlaces();
 showSize($('bodyBox').hidden)
});
function pressOutside(event){
 // A tap on the garden that dismisses a drawer should not also select
 // a landmark or start a camera drag.
 if($('bodyBox').hidden&&$('placeList').hidden)return;
 if(!event.target.closest('#sizeToggle, #bodyBox'))showSize(false);
 if(!event.target.closest('#places'))closePlaces();
 if(event.target===$('world')){event.preventDefault();event.stopPropagation()}
}
function preset(event){
 if(event.target.closest('#modes button, #cellEnd, #humanEnd, #placesToggle, #journey'))showSize(false);
 if(event.target.closest('#pad, #rise, #fall'))hud.classList.add('moving')
}
function escape(event){
 if(event.code==='Escape'&&!$('bodyBox').hidden){
  event.preventDefault();event.stopPropagation();showSize(false);
  sizeToggle.focus({preventScroll:true})
 }
}
function moved(event){
 if(event.buttons&&event.target.closest('#pad, #world'))hud.classList.add('moving')
}
const watch=new MutationObserver(updateLabel);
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
  watch.disconnect();
  document.removeEventListener('pointerdown',pressOutside,true);
  document.removeEventListener('keydown',escape,true);
  document.removeEventListener('click',preset,true);
  document.removeEventListener('pointermove',moved,true);
  showSize(false);$('bodyBox').hidden=false;closePlaces();
  while(restore.length)restore.pop()();
  sizeToggle.remove();
  document.documentElement.classList.remove('touch-play');
  return
 }
 const left=$('leftControls');
 left.prepend(sizeToggle);
 move('journey',left,$('places'));
 const status=group('phoneStatus',hud);
 for(const id of ['readout','carTools','lab'])move(id,status);
 const prompts=group('phonePrompts',hud);
 for(const id of ['message','trueScale','free','action'])move(id,prompts);
 move('rate',$('bottom'),$('atlasDock'));
 const sticks=group('phoneSticks',hud);
 move('pad',sticks);
 move('toolset',sticks);
 const flight=group('phoneFlight',sticks);
 for(const id of ['flightPanel','rise','fall'])move(id,flight);
 document.documentElement.classList.add('touch-play');
 showSize(false);
 updateLabel();
 watch.observe($('bodyNumber'),{childList:true,characterData:true,subtree:true});
 document.addEventListener('pointerdown',pressOutside,true);
 document.addEventListener('keydown',escape,true);
 document.addEventListener('click',preset,true);
 document.addEventListener('pointermove',moved,true)
}
compact.addEventListener('change',touchLayout);
touchLayout();
