import { alphabet, paintGlyph } from './glyphs.js';
import { dictionary } from './words.js?v=2';

const side = 30;
let templates;

function runs(count, present, merge=0) {
  const groups = [];
  for (let pos=0; pos<count; pos++) {
    if (!present(pos)) continue;
    const last = groups.at(-1);
    if (last && pos-last[1] <= merge) last[1] = pos+1;
    else groups.push([pos,pos+1]);
  }
  return groups;
}

function describe(mask, width, height, box) {
  const {x,y,w,h} = box;
  const scale = 26 / Math.max(w,h);
  const left = (side-w*scale)/2;
  const top = (side-h*scale)/2;
  const points = [];
  const distance = new Float32Array(side*side).fill(side*2);
  for (let row=0; row<h; row++) for (let col=0; col<w; col++) {
    if (!mask[(y+row)*width+x+col]) continue;
    const xs = Math.floor(left+col*scale);
    const ys = Math.floor(top+row*scale);
    for (let dy=ys; dy<top+(row+1)*scale; dy++) for (let dx=xs; dx<left+(col+1)*scale; dx++) {
      const index = dy*side+dx;
      if (distance[index]===0) continue;
      points.push(index);
      distance[index]=0;
    }
  }
  for (let i=0; i<distance.length; i++) {
    const xPos=i%side;
    if (xPos) distance[i]=Math.min(distance[i],distance[i-1]+1);
    if (i>=side) {
      distance[i]=Math.min(distance[i],distance[i-side]+1);
      if (xPos) distance[i]=Math.min(distance[i],distance[i-side-1]+1.4);
      if (xPos<side-1) distance[i]=Math.min(distance[i],distance[i-side+1]+1.4);
    }
  }
  for (let i=distance.length-1; i>=0; i--) {
    const xPos=i%side;
    if (xPos<side-1) distance[i]=Math.min(distance[i],distance[i+1]+1);
    if (i<distance.length-side) {
      distance[i]=Math.min(distance[i],distance[i+side]+1);
      if (xPos) distance[i]=Math.min(distance[i],distance[i+side-1]+1.4);
      if (xPos<side-1) distance[i]=Math.min(distance[i],distance[i+side+1]+1.4);
    }
  }
  return {points,distance,aspect:w/h};
}

function bounds(mask, width, x, y, w, h) {
  let left=x+w, right=x, top=y+h, bottom=y, ink=0;
  for(let row=y;row<y+h;row++) for(let col=x;col<x+w;col++) {
    if (!mask[row*width+col]) continue;
    left=Math.min(left,col);
    right=Math.max(right,col+1);
    top=Math.min(top,row);
    bottom=Math.max(bottom,row+1);
    ink++;
  }
  return ink ? {x:left,y:top,w:right-left,h:bottom-top,ink} : null;
}

function prototypeGlyphs() {
  const canvas = document.createElement('canvas');
  canvas.width=canvas.height=90;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  return [...alphabet].map(letter => {
    const variants=[];
    for (const angle of [-.22,-.11,0,.11,.22]) for (const weight of [1.7,2.7,4]) {
      ctx.clearRect(0,0,90,90);
      ctx.save();
      ctx.translate(45,45);
      ctx.rotate(angle);
      paintGlyph(ctx,letter,-33,-33,66,weight);
      ctx.restore();
      const pixels=ctx.getImageData(0,0,90,90).data;
      const mask=Uint8Array.from({length:8100},(_,i)=>pixels[i*4+3]>110);
      variants.push(describe(mask,90,90,bounds(mask,90,0,0,90,90)));
    }
    return {letter,variants};
  });
}

function classify(sample) {
  templates ??= prototypeGlyphs();
  return templates.map(({letter,variants}) => {
    let score = Infinity;
    for (const variant of variants) {
      const difference = sample.points.reduce((sum,i)=>sum+variant.distance[i],0)/sample.points.length
        + variant.points.reduce((sum,i)=>sum+sample.distance[i],0)/variant.points.length;
      const aspect = Math.abs(Math.log(sample.aspect/variant.aspect));
      score = Math.min(score, difference + aspect*1.1);
    }
    return {letter,score};
  }).sort((a,b)=>a.score-b.score).slice(0,4);
}

function maskFrom(canvas) {
  const {width,height}=canvas;
  const pixels=canvas.getContext('2d').getImageData(0,0,width,height).data;
  const gray=new Uint8Array(width*height);
  const stride=width+1;
  const sums=new Float64Array(stride*(height+1));
  for(let y=0;y<height;y++) {
    let row=0;
    for(let x=0;x<width;x++) {
      const i=y*width+x;
      const p=i*4;
      const a=pixels[p+3]/255;
      gray[i]=a*(.299*pixels[p]+.587*pixels[p+1]+.114*pixels[p+2])+(1-a)*255;
      row+=gray[i];
      sums[(y+1)*stride+x+1]=sums[y*stride+x+1]+row;
    }
  }
  const radius=Math.max(13,Math.min(43,Math.round(width/20)));
  const histogram=new Uint32Array(256);
  let total=0;
  const mask=Uint8Array.from(gray,(value,i)=>{
    const x=i%width, y=Math.floor(i/width);
    const l=Math.max(0,x-radius),r=Math.min(width,x+radius+1);
    const t=Math.max(0,y-radius),b=Math.min(height,y+radius+1);
    const mean=(sums[b*stride+r]-sums[t*stride+r]-sums[b*stride+l]+sums[t*stride+l])/((r-l)*(b-t));
    const ink=value < Math.min(192,mean-24) || value < 59;
    if(ink) {
      histogram[value]++;
      total++;
    }
    return ink;
  });
  // A screenshot's rules and border can pass the local threshold even though
  // they are much lighter than the glyphs. Use the darker ink to set a ceiling.
  let dark=0, count=0;
  while(dark<192 && count+histogram[dark]<total*.20) count+=histogram[dark++];
  const ceiling=Math.min(192,dark+67);
  for(let i=0;i<mask.length;i++) if(gray[i]>ceiling) mask[i]=0;
  return mask;
}

function useContext(items) {
  if(items.length<2) return;
  let best = 0.85 + items.reduce((total,item)=>total+item.options[0].score,0);
  let selection;
  for(const word of dictionary.keys()) {
    if(word.length!==items.length) continue;
    const choices=items.map((item,i)=>item.options.findIndex(option=>option.letter===word[i]));
    if(choices.includes(-1)) continue;
    const score=items.reduce((total,item,i)=>total+item.options[choices[i]].score,0);
    if(score<best) {
      best=score;
      selection=choices;
    }
  }
  selection?.forEach((index,i)=>{items[i].selected=index;});
}

function punctuation(box, h, mask, width) {
  if(box.h <= h*.28 && box.w <= h*.24) return box.h>box.w*1.38 ? ',' : '.';
  if(box.h < h*.25 || box.w > h*.55) return null;
  const parts=runs(box.h,row=>{
    for(let col=box.x;col<box.x+box.w;col++) if(mask[(row+box.y)*width+col]) return true;
    return false;
  });
  if(parts.length!==2 || parts[0][1]-parts[0][0]<=box.h*.47 || parts[1][1]-parts[1][0]>=box.h*.29) return null;
  const lower=bounds(mask,width,box.x,box.y+parts[1][0],box.w,parts[1][1]-parts[1][0]);
  if(lower.w>box.h*.30) return null;
  if(box.w<=box.h*.29) return '!';
  return lower.w<box.w*.55 ? '?' : null;
}

export function recognize(canvas) {
  const {width,height}=canvas;
  const mask=maskFrom(canvas);
  const horizontal=new Uint32Array(height);
  for(let i=0;i<mask.length;i++) horizontal[Math.floor(i/width)]+=mask[i];
  const strips=runs(height,y=>horizontal[y]>=2);
  const maxHeight=Math.max(0,...strips.map(([start,end])=>end-start));
  const rows=runs(height,y=>horizontal[y]>=2,Math.max(3,Math.round(maxHeight*.12)));
  const result=[];
  for(const [y,bottom] of rows) {
    const h=bottom-y;
    if(h<5) continue;
    const columns=new Uint32Array(width);
    for(let row=y;row<bottom;row++) for(let x=0;x<width;x++) columns[x]+=mask[row*width+x];
    const boxes=runs(width,x=>columns[x]>0,Math.max(1,Math.round(h*.053)))
      .map(([l,r])=>bounds(mask,width,l,y,r-l,h))
      .filter(box=>box && box.ink>=Math.max(4,h*.10) && box.w<=box.h*2.8);
    if (!boxes.length) continue;
    const center=box=>box.x+box.w/2;
    const steps=boxes.slice(1).map((box,i)=>center(box)-center(boxes[i])).sort((a,b)=>a-b);
    const typical=steps.length>1 ? steps[Math.floor((steps.length-1)*.28)] : h;
    const space=Math.max(h*1.26,typical*1.31);
    if(result.length) result.push('\n');
    let word=[];
    const flush=()=>{
      if(!word.length) return;
      useContext(word);
      result.push(word);
      word=[];
    };
    boxes.forEach((box,i)=>{
      const previous=boxes[i-1];
      if(previous && center(box)-center(previous)>space && box.x-previous.x-previous.w>h*.30) {
        flush();
        result.push(' ');
      }
      const mark=boxes.length>1 ? punctuation(box,h,mask,width) : null;
      if(mark) {
        flush();
        result.push(mark);
      } else {
        const options=classify(describe(mask,width,height,box));
        word.push({options,selected:0,box});
      }
    });
    flush();
  }
  return result;
}
