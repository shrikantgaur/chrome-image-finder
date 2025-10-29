function simplifyRatio(w,h){
  const gcd=(a,b)=>b===0?a:gcd(b,a%b);
  const d=gcd(w,h);
  return `${w/d}:${h/d}`;
}

async function getFileSize(url){
  try{
    const res = await fetch(url);
    const blob = await res.blob();
    return (blob.size/1024).toFixed(1)+" kB";
  }catch{
    return "?";
  }
}

async function collectImages(){
  const imgs = Array.from(document.images);
  return await Promise.all(imgs.map(async img=>{
    const rect = img.getBoundingClientRect();
    const renderedWidth=Math.round(rect.width);
    const renderedHeight=Math.round(rect.height);
    const renderedRatio=simplifyRatio(renderedWidth,renderedHeight);
    const intrinsicWidth=img.naturalWidth;
    const intrinsicHeight=img.naturalHeight;
    const intrinsicRatio=simplifyRatio(intrinsicWidth,intrinsicHeight);
    const size = await getFileSize(img.src);
    return {
      src: img.src,
      alt: img.alt,
      renderedWidth,
      renderedHeight,
      renderedRatio,
      intrinsicWidth,
      intrinsicHeight,
      intrinsicRatio,
      size
    };
  }));
}

chrome.runtime.onMessage.addListener((msg,sender,sendResponse)=>{
  if(msg.action==="getImages"){
    collectImages().then(images=>sendResponse({images}));
    return true;
  }
});
