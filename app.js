import { alphabet, base, glyph, paintGlyph } from './glyphs.js';
import { recognize } from './recognize.js?v=2';
import { polish } from './words.js?v=2';

const $ = id => document.getElementById(id);
const tabs = [$('writeTab'),$('readTab')];
const panels = [$('writePanel'),$('readPanel')];

function selectTab(index, focus=false) {
  tabs.forEach((tab,i)=>{
    tab.setAttribute('aria-selected',String(i===index));
    tab.tabIndex=i===index ? 0 : -1;
    panels[i].hidden=i!==index;
  });
  if(focus) tabs[index].focus();
}

tabs.forEach((tab,i)=>{
  tab.addEventListener('click',()=>selectTab(i));
  tab.addEventListener('keydown',event=>{
    const target = {ArrowLeft:1-i,ArrowRight:1-i,Home:0,End:1}[event.key];
    if(target===undefined) return;
    event.preventDefault();
    selectTab(target,true);
  });
});
document.querySelector('.hero-button').addEventListener('click',()=>selectTab(0));

for(const letter of alphabet) {
  const tile=document.createElement('div');
  tile.className='glyph-tile';
  const name=document.createElement('b');
  name.textContent=letter;
  tile.append(glyph(letter),name);
  $('glyphGrid').append(tile);
}

const message=$('message');
const encoded=$('encoded');
const download=$('download');
const shareLetter=$('shareLetter');
const downloadStatus=$('downloadStatus');
const letterFilename='bilhete-gnomoso.png';
let sharePending=false;
const isLetter=character=>character.length===1 && alphabet.includes(character);
const encode=text=>[...text.normalize('NFC')].map(char=>{
  const key=base(char);
  return {char,key:isLetter(key) ? key : null};
});

function updateLetter() {
  const hasText=Boolean(message.value.trim());
  $('count').value=`${message.value.length} / 500`;
  download.disabled=!hasText;
  shareLetter.disabled=!hasText || sharePending;
  $('emptySymbol').hidden=hasText;
  $('emptyNote').hidden=hasText;
  downloadStatus.textContent='';
  encoded.replaceChildren(...(hasText ? encode(message.value).map(({char,key})=>key ? glyph(key) : char) : []));
}

message.addEventListener('input',updateLetter);
$('example').addEventListener('click',()=>{
  message.value='Encontro depois da aula!';
  updateLetter();
  message.focus();
});
updateLetter();

const dictate=$('dictate');
const dictateLabel=$('dictateLabel');
const speechStatus=$('speechStatus');
const speechHelp=$('speechHelp');
const SpeechRecognition=window.SpeechRecognition ?? window.webkitSpeechRecognition;
const appleMobile=/iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
let activeSpeech=null;
let useKeyboard=appleMobile || !SpeechRecognition;

if(useKeyboard) speechHelp.textContent='Toque em Falar e depois no microfone do teclado.';

function useKeyboardAfterFailure(reason) {
  resetDictation();
  useKeyboard=true;
  speechStatus.textContent=reason;
  speechHelp.textContent='Toque em Falar e depois no microfone do teclado.';
}

function resetDictation() {
  activeSpeech=null;
  dictate.disabled=false;
  dictate.classList.remove('listening');
  dictateLabel.textContent='Falar';
}

dictate.addEventListener('click',()=>{
  if(activeSpeech) {
    dictate.disabled=true;
    speechStatus.textContent='Finalizando o ditado…';
    try {
      activeSpeech.stop();
    } catch {
      useKeyboardAfterFailure('O ditado do navegador terminou sem concluir.');
    }
    return;
  }

  if(message.value.length>=message.maxLength) {
    speechStatus.textContent='Seu bilhete já chegou ao limite de 500 caracteres.';
    return;
  }

  if(useKeyboard) {
    message.focus();
    // On iPhone, focus must stay inside the tap handler to open the keyboard.
    message.setSelectionRange(message.value.length,message.value.length);
    speechStatus.textContent='Toque no microfone do teclado e diga sua mensagem.';
    return;
  }

  let recognition;
  let receivedText=false;
  try {
    recognition=new SpeechRecognition();
    recognition.lang='pt-BR';
    recognition.continuous=false;
    recognition.interimResults=false;
    activeSpeech=recognition;
    dictate.disabled=true;
    speechStatus.textContent='Ativando o microfone…';

    recognition.onstart=()=>{
      if(activeSpeech!==recognition) return;
      dictate.disabled=false;
      dictate.classList.add('listening');
      dictateLabel.textContent='Parar';
      speechStatus.textContent='Ouvindo… Fale em português.';
    };
    recognition.onresult=event=>{
      if(activeSpeech!==recognition) return;
      const transcript=Array.from(event.results).slice(event.resultIndex)
        .filter(result=>result.isFinal).map(result=>result[0].transcript.trim()).filter(Boolean).join(' ');
      if(!transcript) return;
      receivedText=true;
      const separator=message.value && !/\s$/u.test(message.value) ? ' ' : '';
      const remaining=message.maxLength-message.value.length;
      const addition=(separator+transcript).slice(0,remaining).replace(/[\uD800-\uDBFF]$/u,'').trimEnd();
      message.value+=addition;
      updateLetter();
      speechStatus.textContent=addition.length<separator.length+transcript.length
        ? 'O bilhete chegou ao limite de 500 caracteres.'
        : 'Pronto! Você pode corrigir o texto antes de baixar o bilhete.';
    };
    recognition.onerror=event=>{
      if(activeSpeech!==recognition) return;
      const messages={
        'not-allowed':'O navegador não deu acesso ao microfone.',
        'service-not-allowed':'O ditado do navegador está indisponível nesta página.',
        'audio-capture':'O navegador não conseguiu acessar o microfone.',
        'no-speech':'O ditado do navegador terminou sem entregar texto.',
        network:'O serviço de ditado do navegador não respondeu.'
      };
      useKeyboardAfterFailure(messages[event.error] ?? 'O ditado do navegador foi interrompido.');
    };
    recognition.onend=()=>{
      if(activeSpeech!==recognition) return;
      if(receivedText) resetDictation();
      else useKeyboardAfterFailure('O ditado do navegador terminou sem entregar texto.');
    };
    recognition.start();
  } catch {
    useKeyboardAfterFailure('O ditado do navegador não conseguiu iniciar.');
  }
});

function exportImage(text) {
  const size=56;
  const padding=30;
  const limit=1050;
  const lineHeight=76;
  const lines=[[]];
  let cursor=0, widest=0;
  const measure=items=>items.reduce((width,{char,key})=>width+(key ? size+7 : char===' ' ? 31 : 27),0);
  for(const paragraph of text.trim().split('\n')) {
    for(const word of paragraph.trim().split(/( +)/u)) {
      const items=encode(word);
      if(cursor && cursor+measure(items)>limit && word.trim()) {
        lines.push([]);
        cursor=0;
      }
      for(const item of items) {
        const width=measure([item]);
        if(cursor+width>limit) {
          lines.push([]);
          cursor=0;
        }
        if(!cursor && item.char===' ') continue;
        lines.at(-1).push({...item,x:cursor});
        cursor+=width;
        widest=Math.max(widest,cursor);
      }
    }
    lines.push([]);
    cursor=0;
  }
  lines.pop();
  const canvas=document.createElement('canvas');
  canvas.width=2*(widest+padding*2);
  canvas.height=2*(lines.length*lineHeight+padding*2);
  const ctx=canvas.getContext('2d');
  ctx.scale(2,2);
  ctx.fillStyle='#f5ebc4';
  ctx.fillRect(0,0,canvas.width/2,canvas.height/2);
  ctx.fillStyle=ctx.strokeStyle='#412b20';
  ctx.font='bold 36px Georgia';
  lines.forEach((line,row)=>line.forEach(({char,key,x})=>{
    const y=padding+row*lineHeight;
    if(key) paintGlyph(ctx,key,padding+x,y,size);
    else if(char!==' ') ctx.fillText(char,padding+x,y+size-8);
  }));
  return canvas;
}

download.addEventListener('click',()=>{
  exportImage(message.value).toBlob(blob=>{
    if(!blob) {
      downloadStatus.textContent='Não foi possível baixar. Tente novamente.';
      return;
    }
    const url=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=url;
    link.download=letterFilename;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    $('letter').classList.remove('sealed');
    requestAnimationFrame(()=>requestAnimationFrame(()=>$('letter').classList.add('sealed')));
    downloadStatus.textContent='Bilhete pronto!';
  });
});

shareLetter.addEventListener('click',async()=>{
  if(sharePending || !message.value.trim()) return;
  const fallback='Toque em Baixar bilhete e anexe a imagem no WhatsApp ou no app de mensagens.';
  downloadStatus.textContent='';
  if(typeof navigator.share!=='function' || typeof navigator.canShare!=='function') {
    downloadStatus.textContent=fallback;
    return;
  }

  sharePending=true;
  shareLetter.disabled=true;
  try {
    // Prepare the PNG synchronously to keep the tap's activation for navigator.share.
    const data=exportImage(message.value).toDataURL('image/png');
    const png=data.split(',')[1];
    if(!png) throw new Error('PNG unavailable');
    const bytes=Uint8Array.from(atob(png),character=>character.charCodeAt(0));
    const file=new File([bytes],letterFilename,{type:'image/png'});
    const payload={files:[file]};
    if(navigator.canShare(payload)) await navigator.share(payload);
    else downloadStatus.textContent=fallback;
  } catch(error) {
    if(error.name!=='AbortError') downloadStatus.textContent=fallback;
  } finally {
    sharePending=false;
    shareLetter.disabled=!message.value.trim();
  }
});

const source=document.createElement('canvas');
const preview=$('preview');
const photoStatus=$('photoStatus');
const readPhoto=$('readPhoto');
const pastePhoto=$('pastePhoto');
const pasteArea=$('pasteArea');
const pasteTarget=$('pasteTarget');
const decoded=$('decoded');
const review=$('review');
let crop, dragStart, loadRequest=0;

function drawPreview() {
  const ctx=preview.getContext('2d');
  ctx.drawImage(source,0,0,preview.width,preview.height);
  if(!crop) return;
  const {x,y,w,h}=crop;
  ctx.fillStyle='#251b14a0';
  ctx.beginPath();
  ctx.rect(0,0,preview.width,preview.height);
  ctx.rect(x,y,w,h);
  ctx.fill('evenodd');
  ctx.strokeStyle='#f4b863';
  ctx.lineWidth=3;
  ctx.strokeRect(x,y,w,h);
}

function clearReading() {
  decoded.value='';
  decoded.classList.remove('sealed');
  review.replaceChildren();
}

async function loadPhoto(file) {
  const request=++loadRequest;
  readPhoto.disabled=true;
  $('photoArea').hidden=true;
  clearReading();
  crop=dragStart=null;
  photoStatus.textContent='Preparando a foto…';
  const url=URL.createObjectURL(file);
  try {
    const image=new Image();
    image.src=url;
    await image.decode();
    if(request!==loadRequest) return;
    const scale=Math.min(1,1450/Math.max(image.naturalWidth,image.naturalHeight));
    source.width=preview.width=Math.max(1,Math.round(image.naturalWidth*scale));
    source.height=preview.height=Math.max(1,Math.round(image.naturalHeight*scale));
    source.getContext('2d').drawImage(image,0,0,source.width,source.height);
    drawPreview();
    $('photoArea').hidden=false;
    readPhoto.disabled=false;
    if(document.activeElement===pasteTarget && !panels[1].hidden) readPhoto.focus();
    pasteArea.hidden=true;
    photoStatus.textContent='Foto pronta para decifrar.';
  } catch {
    if(request===loadRequest) photoStatus.textContent='Não consegui abrir essa imagem. Tente uma foto em JPG, PNG ou WebP.';
  } finally {
    URL.revokeObjectURL(url);
  }
}

function loadSelectedPhoto(event) {
  const file=event.target.files[0];
  event.target.value='';
  if(file) loadPhoto(file);
}

$('camera').addEventListener('change',loadSelectedPhoto);
$('photo').addEventListener('change',loadSelectedPhoto);

function showPasteArea() {
  pasteArea.hidden=false;
  pasteTarget.focus();
}

pastePhoto.addEventListener('click',async()=>{
  if(typeof navigator.clipboard?.read!=='function') {
    showPasteArea();
    return;
  }

  const request=loadRequest;
  pastePhoto.disabled=true;
  try {
    const items=await navigator.clipboard.read();
    for(const item of items) {
      const type=item.types.find(type=>type.startsWith('image/'));
      if(!type) continue;
      const image=await item.getType(type);
      if(request===loadRequest && !panels[1].hidden) loadPhoto(image);
      return;
    }
    if(request===loadRequest && !panels[1].hidden) {
      showPasteArea();
      photoStatus.textContent='Não encontrei uma imagem copiada. Copie a foto ou a captura de tela e cole aqui.';
    }
  } catch {
    if(request===loadRequest && !panels[1].hidden) showPasteArea();
  } finally {
    pastePhoto.disabled=false;
  }
});

document.addEventListener('paste',event=>{
  if(panels[1].hidden) return;
  const clipboard=event.clipboardData;
  if(!clipboard) return;
  const image=Array.from(clipboard.files).find(file=>file.type.startsWith('image/')) ??
    Array.from(clipboard.items).find(item=>item.kind==='file' && item.type.startsWith('image/'))?.getAsFile();
  if(image) {
    event.preventDefault();
    loadPhoto(image);
  } else if(event.target===pasteTarget) {
    event.preventDefault();
    photoStatus.textContent='Não encontrei uma imagem copiada. Copie a foto ou use Escolher imagem.';
  }
});

pasteTarget.addEventListener('input',()=>{pasteTarget.textContent='';});

function position(event) {
  const rect=preview.getBoundingClientRect();
  const clamp=(value,max)=>Math.max(0,Math.min(max,Math.round(value)));
  return {
    x:clamp((event.clientX-rect.left)*preview.width/rect.width,preview.width),
    y:clamp((event.clientY-rect.top)*preview.height/rect.height,preview.height)
  };
}
preview.addEventListener('pointerdown',event=>{
  if(event.button!==0 || dragStart) return;
  preview.setPointerCapture(event.pointerId);
  dragStart={...position(event),id:event.pointerId};
  crop=null;
  drawPreview();
});
preview.addEventListener('pointermove',event=>{
  if(dragStart?.id!==event.pointerId) return;
  const end=position(event);
  crop={x:Math.min(dragStart.x,end.x),y:Math.min(dragStart.y,end.y),w:Math.abs(dragStart.x-end.x),h:Math.abs(dragStart.y-end.y)};
  drawPreview();
});
function endCrop(event) {
  if(dragStart?.id!==event.pointerId) return;
  dragStart=null;
  if(event.type==='pointercancel' || crop?.w<10 || crop?.h<10) crop=null;
  drawPreview();
}
preview.addEventListener('pointerup',endCrop);
preview.addEventListener('pointercancel',endCrop);
$('resetCrop').addEventListener('click',()=>{crop=null;drawPreview();});

function showReading(sections,canvas) {
  decoded.value=polish(sections);
  decoded.classList.add('sealed');
  const items=sections.flatMap(section=>typeof section==='string' ? [] : section);
  const flagged=items.filter(item=>item.selected!==0 || item.options[0].score>.95 || item.options[1].score-item.options[0].score<.47);
  if(!items.length) return 0;
  const details=document.createElement('details');
  details.open=Boolean(flagged.length);
  const title=document.createElement('summary');
  title.textContent=flagged.length ? `Confira os símbolos (${flagged.length} com dúvida)` : 'Conferir os símbolos';
  details.append(title);
  const ordered=[...flagged,...items.filter(item=>!flagged.includes(item))];
  for(const item of ordered) {
    const group=document.createElement('div');
    group.className='choices';
    const ordinal=items.indexOf(item)+1;
    group.setAttribute('role','group');
    group.setAttribute('aria-label',`Símbolo ${ordinal}`);
    const label=document.createElement('span');
    label.textContent=`${ordinal}.`;
    const sample=document.createElement('canvas');
    sample.width=item.box.w;
    sample.height=item.box.h;
    sample.className='snippet';
    sample.setAttribute('aria-label',`Recorte do símbolo ${ordinal}`);
    sample.getContext('2d').drawImage(canvas,item.box.x,item.box.y,item.box.w,item.box.h,0,0,sample.width,sample.height);
    group.append(label,sample);
    const controls=item.options.map(({letter},i)=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=letter;
      button.setAttribute('aria-pressed',String(i===item.selected));
      button.addEventListener('click',()=>{
        item.selected=i;
        controls.forEach((control,j)=>control.setAttribute('aria-pressed',String(j===i)));
        other.value=letter;
        decoded.value=polish(sections);
      });
      return button;
    });
    const other=document.createElement('select');
    other.setAttribute('aria-label',`Escolher a letra do símbolo ${ordinal}`);
    for(const letter of alphabet) other.add(new Option(letter,letter));
    const preferred=item.options[item.selected].letter;
    other.value=preferred;
    other.addEventListener('change',()=>{
      const existing=item.options.findIndex(option=>option.letter===other.value);
      if(existing>=0) item.selected=existing;
      else item.selected=item.options.push({letter:other.value,score:Infinity})-1;
      controls.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===item.selected)));
      decoded.value=polish(sections);
    });
    group.append(...controls,other);
    details.append(group);
  }
  review.replaceChildren(details);
  return items.length;
}

decoded.addEventListener('input',()=>{
  if(!review.childElementCount) return;
  review.replaceChildren();
  photoStatus.textContent='Você pode continuar corrigindo a mensagem no campo de texto.';
});

readPhoto.addEventListener('click',async()=>{
  const request=loadRequest;
  const selection=crop ?? {x:0,y:0,w:source.width,h:source.height};
  clearReading();
  readPhoto.disabled=true;
  photoStatus.textContent='Decifrando os símbolos…';
  await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
  if(request!==loadRequest) return;
  try {
    const canvas=document.createElement('canvas');
    const {x,y,w,h}=selection;
    canvas.width=w;
    canvas.height=h;
    canvas.getContext('2d').drawImage(source,x,y,w,h,0,0,w,h);
    const found=showReading(recognize(canvas),canvas);
    photoStatus.textContent=found ? 'Confira a mensagem e corrija qualquer letra que precisar.' : 'Não encontrei símbolos. Tente aproximar a câmera ou recortar a parte escrita.';
  } catch {
    photoStatus.textContent='Não consegui decifrar a foto. Tente recortar só a escrita ou usar outra foto.';
  } finally {
    readPhoto.disabled=false;
  }
});
