const scanBtn = document.getElementById("scanImages");
const clearBtn = document.getElementById("clearImages");
const tbody = document.querySelector("#imageTable tbody");
const status = document.getElementById("status");

function setStatus(text){ status.textContent = text; }
function showLoading(){ setStatus("Scanning images... ⏳"); tbody.innerHTML=""; }
function hideLoading(){ status.textContent=""; }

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

async function collectImagesParallel(){
  const imgs = Array.from(document.images);
  const results = await Promise.all(imgs.map(async img=>{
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
  return results;
}

function renderImages(images){
  tbody.innerHTML="";
  images.forEach(img=>{
    const tooltip = `
URL: ${img.src}
Rendered size: ${img.renderedWidth} × ${img.renderedHeight} px
Rendered aspect ratio: ${img.renderedRatio}
Intrinsic size: ${img.intrinsicWidth} × ${img.intrinsicHeight} px
Intrinsic aspect ratio: ${img.intrinsicRatio}
File size: ${img.size}
`;
    const row = document.createElement("tr");
    row.innerHTML=`
<td><img src="${img.src}" alt="${img.alt}" title="${tooltip}" class="preview-img"></td>
<td><a href="${img.src}" target="_blank">${img.src}</a></td>
<td>${img.alt||"—"}</td>
<td>${img.renderedWidth} × ${img.renderedHeight}</td>
<td>${img.renderedRatio}</td>
<td>${img.intrinsicWidth} × ${img.intrinsicHeight}</td>
<td>${img.intrinsicRatio}</td>
<td>${img.size}</td>
`;
    tbody.appendChild(row);
  });
  hideLoading();
}

// Load previously scanned images
chrome.storage.local.get(["scannedImages"],({scannedImages})=>{
  if(scannedImages && scannedImages.length>0){
    renderImages(scannedImages);
    setStatus("Loaded previous scan ✅");
  }
});

// Scan button
scanBtn.addEventListener("click",async()=>{
  showLoading();
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  await chrome.scripting.executeScript({target:{tabId:tab.id},files:["content_script.js"]});
  chrome.tabs.sendMessage(tab.id,{action:"getImages"},(response)=>{
    if(chrome.runtime.lastError){ setStatus("Scan failed."); return; }
    if(response && response.images && response.images.length>0){
      chrome.storage.local.set({scannedImages:response.images});
      renderImages(response.images);
    } else { setStatus("No images found."); }
  });
});

// Clear button
clearBtn.addEventListener("click",()=>{
  chrome.storage.local.remove("scannedImages",()=>{
    tbody.innerHTML="";
    setStatus("Scan cleared ✅");
  });
});
