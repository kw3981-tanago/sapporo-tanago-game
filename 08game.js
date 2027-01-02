(function loadNotoSansJP(){const s="fonts",d="googleapis.com",p="/css2?family=Noto+Sans+JP:wght@400;700&display=swap";if(!document.querySelector('link[href*="Noto+Sans+JP"]')){const l=document.createElement("link");l.rel="stylesheet";l.href="https://"+s+"."+d+p;document.head.appendChild(l);}})();
document.addEventListener("DOMContentLoaded",()=>{
const STAGE_W=960,STAGE_H=540,RANKING_GAME_SEC=10800;
const LAYOUT_CONFIG={bgScale:1.15,bgOffsetX:-11.0,bgOffsetY:-10.5,angler:{src:"00basemen.jpg",leftPct:16.5,bottomPct:7.2,heightPct:44.8,wristRatioX:0.822,wristRatioY:0.432},handRod:{src:"08hand01.jpg",widthPct:20.0,pivotRatioX:0.012,pivotRatioY:0.155,baseAngleDeg:0}};
const bgImage=document.getElementById("bgImage"),anglerCanvas=document.getElementById("anglerCanvas"),handRodCanvas=document.getElementById("handRodCanvas"),hudTimerText=document.getElementById("hudTimerText"),hudCountText=document.getElementById("hudCountText"),gameBackBtn=document.getElementById("gameBackBtn"),notFoundOverlay=document.getElementById("notFoundOverlay"),notFoundBackBtn=document.getElementById("notFoundBackBtn"),changeTackleBtn=document.getElementById("changeTackleBtn"),castRigBtn=document.getElementById("castRigBtn"),castRigLabel=document.getElementById("castRigLabel"),baitBtn=document.getElementById("baitBtn"),temptBtn=document.getElementById("temptBtn"),hookBtn=document.getElementById("hookBtn"),zoomRigBtn=document.getElementById("zoomRigBtn"),roundSubWindow=document.getElementById("roundSubWindow");
let isNavigating=false,activeSubWindow=null,isRigInWater=true,actionOffsetDeg=0,actionAnimId=null;
window.addEventListener("pageshow",()=>{isNavigating=false;});
function goBackToSpot(){if(isNavigating)return;isNavigating=true;try{sessionStorage.removeItem("tanago_game_sec");sessionStorage.removeItem("tanago_elapsed");sessionStorage.removeItem("tanago_count");sessionStorage.removeItem("tanago_change_tackle");}catch(e){}window.location.href="09spot.html";}
if(gameBackBtn)gameBackBtn.addEventListener("click",goBackToSpot);
if(notFoundBackBtn)notFoundBackBtn.addEventListener("click",goBackToSpot);
let pointType="pool",gameMode="ranking",gameElapsedSec=0,tanagoCount=0;
try{const st=sessionStorage.getItem("tanago_point_type"),sm=sessionStorage.getItem("tanago_mode"),sg=parseInt(sessionStorage.getItem("tanago_game_sec")||"0",10),sc=parseInt(sessionStorage.getItem("tanago_count")||"0",10);if(st)pointType=st;if(sm)gameMode=sm;if(!Number.isNaN(sg))gameElapsedSec=sg;if(!Number.isNaN(sc))tanagoCount=sc;}catch(e){}
if(pointType!=="pool"){if(notFoundOverlay){notFoundOverlay.classList.add("is-open");notFoundOverlay.setAttribute("aria-hidden","false");}return;}
if(bgImage)bgImage.style.transform=`translate(${LAYOUT_CONFIG.bgOffsetX}%, ${LAYOUT_CONFIG.bgOffsetY}%) scale(${LAYOUT_CONFIG.bgScale})`;
function createCleanSprite(img,targetH,autoTrim){
const scale=targetH/Math.max(1,img.naturalHeight),w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(targetH)),cvs=document.createElement("canvas");cvs.width=w;cvs.height=h;const ctx=cvs.getContext("2d");ctx.drawImage(img,0,0,w,h);
const imgData=ctx.getImageData(0,0,w,h),data=imgData.data;
for(let i=0;i<w*h;i++){const p=i*4,r=data[p],g=data[p+1],b=data[p+2],diff=Math.max(r,g,b)-Math.min(r,g,b),minC=Math.min(r,g,b);if(minC>=236&&diff<=14)data[p+3]=0;else if(minC>=215&&diff<=18)data[p+3]=Math.round(255*Math.max(0,Math.min(1,(236-minC)/21)));}
ctx.putImageData(imgData,0,0);if(!autoTrim)return{cvs,w,h};
let minX=w,minY=h,maxX=0,maxY=0,found=false;
for(let y=0;y<h;y++){for(let x=0;x<w;x++){if(data[(y*w+x)*4+3]>20){if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;found=true;}}}
if(!found||maxX<=minX||maxY<=minY)return{cvs,w,h};
const pad=2,tx=Math.max(0,minX-pad),ty=Math.max(0,minY-pad),tw=Math.min(w-tx,maxX-minX+1+pad*2),th=Math.min(h-ty,maxY-minY+1+pad*2),trimCvs=document.createElement("canvas");trimCvs.width=tw;trimCvs.height=th;trimCvs.getContext("2d").drawImage(cvs,tx,ty,tw,th,0,0,tw,th);return{cvs:trimCvs,w:tw,h:th};
}
let anglerRenderInfo=null,handRodSprite=null;
function renderSceneSprites(){
if(anglerCanvas){anglerCanvas.width=STAGE_W;anglerCanvas.height=STAGE_H;const aCtx=anglerCanvas.getContext("2d");aCtx.clearRect(0,0,STAGE_W,STAGE_H);if(anglerRenderInfo)aCtx.drawImage(anglerRenderInfo.cvs,anglerRenderInfo.drawX,anglerRenderInfo.drawY,anglerRenderInfo.drawW,anglerRenderInfo.drawH);}
if(!anglerRenderInfo||!handRodCanvas)return;handRodCanvas.width=STAGE_W;handRodCanvas.height=STAGE_H;const hCtx=handRodCanvas.getContext("2d");hCtx.clearRect(0,0,STAGE_W,STAGE_H);
if(handRodSprite){const{cvs,drawW,drawH}=handRodSprite,rad=((LAYOUT_CONFIG.handRod.baseAngleDeg+actionOffsetDeg)*Math.PI)/180;hCtx.save();hCtx.translate(anglerRenderInfo.pivotX,anglerRenderInfo.pivotY);hCtx.rotate(rad);hCtx.drawImage(cvs,-drawW*LAYOUT_CONFIG.handRod.pivotRatioX,-drawH*LAYOUT_CONFIG.handRod.pivotRatioY,drawW,drawH);hCtx.restore();}
}
const anglerImg=new Image();anglerImg.onload=()=>{const targetH=(STAGE_H*LAYOUT_CONFIG.angler.heightPct)/100,sprite=createCleanSprite(anglerImg,targetH,false),drawX=(STAGE_W*LAYOUT_CONFIG.angler.leftPct)/100,drawY=STAGE_H-(STAGE_H*LAYOUT_CONFIG.angler.bottomPct)/100-sprite.h;anglerRenderInfo={cvs:sprite.cvs,drawX,drawY,drawW:sprite.w,drawH:sprite.h,pivotX:drawX+sprite.w*LAYOUT_CONFIG.angler.wristRatioX,pivotY:drawY+sprite.h*LAYOUT_CONFIG.angler.wristRatioY};renderSceneSprites();};anglerImg.src=LAYOUT_CONFIG.angler.src+"?v=20270102a";
const handImg=new Image();handImg.onload=()=>{const sprite=createCleanSprite(handImg,STAGE_H,true),drawW=(STAGE_W*LAYOUT_CONFIG.handRod.widthPct)/100,drawH=drawW*(sprite.h/Math.max(1,sprite.w));handRodSprite={cvs:sprite.cvs,drawW,drawH};renderSceneSprites();};handImg.src=LAYOUT_CONFIG.handRod.src+"?v=20270102a";
function triggerWristAction(peakUpDeg,upMs,holdMs,downMs){
if(actionAnimId)cancelAnimationFrame(actionAnimId);const targetDeg=-Math.abs(peakUpDeg),startDeg=actionOffsetDeg,t0=performance.now();
function step(now){const elapsed=now-t0;if(elapsed<upMs){actionOffsetDeg=startDeg+(targetDeg-startDeg)*(1-Math.pow(1-elapsed/upMs,2));renderSceneSprites();actionAnimId=requestAnimationFrame(step);}else if(elapsed<upMs+holdMs){actionOffsetDeg=targetDeg;renderSceneSprites();actionAnimId=requestAnimationFrame(step);}else if(elapsed<upMs+holdMs+downMs){const p=(elapsed-upMs-holdMs)/downMs;actionOffsetDeg=targetDeg*(1-(p<0.5?2*p*p:1-Math.pow(-2*p+2,2)/2));renderSceneSprites();actionAnimId=requestAnimationFrame(step);}else{actionOffsetDeg=0;renderSceneSprites();actionAnimId=null;}}
actionAnimId=requestAnimationFrame(step);
}
function syncCastRigLabel(){if(castRigLabel)castRigLabel.textContent=isRigInWater?"仕掛け取込み":"仕掛け振出し";}
function toggleRoundSubWindow(mode){if(!roundSubWindow)return;activeSubWindow=activeSubWindow===mode?null:mode;roundSubWindow.classList.toggle("is-open",Boolean(activeSubWindow));roundSubWindow.setAttribute("aria-hidden",activeSubWindow?"false":"true");if(zoomRigBtn)zoomRigBtn.classList.toggle("is-active",activeSubWindow==="zoom");if(baitBtn)baitBtn.classList.toggle("is-active",activeSubWindow==="bait");}
if(castRigBtn)castRigBtn.addEventListener("click",()=>{isRigInWater=!isRigInWater;syncCastRigLabel();if(isRigInWater&&activeSubWindow==="bait")toggleRoundSubWindow("bait");});
if(temptBtn)temptBtn.addEventListener("click",()=>triggerWristAction(3,110,70,180));
if(hookBtn)hookBtn.addEventListener("click",()=>triggerWristAction(45,95,160,280));
if(zoomRigBtn)zoomRigBtn.addEventListener("click",()=>toggleRoundSubWindow("zoom"));
if(baitBtn)baitBtn.addEventListener("click",()=>{toggleRoundSubWindow("bait");if(activeSubWindow==="bait"){isRigInWater=false;syncCastRigLabel();}});
if(changeTackleBtn)changeTackleBtn.addEventListener("click",()=>{if(isNavigating)return;isNavigating=true;try{sessionStorage.setItem("tanago_change_tackle","1");sessionStorage.setItem("tanago_game_sec",String(gameElapsedSec));sessionStorage.setItem("tanago_count",String(tanagoCount));}catch(e){}window.location.href="menu.html?mode=tackle&v=20270102a";});
function formatHms(totalSec){const s=Math.max(0,Math.floor(totalSec)),h=Math.floor(s/3600);return h+":"+String(Math.floor((s%3600)/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");}
function renderHudStatus(){if(hudTimerText)hudTimerText.textContent=gameMode==="ranking"?"残り時間 "+formatHms(Math.max(0,RANKING_GAME_SEC-gameElapsedSec)):"経過時間 "+formatHms(gameElapsedSec);if(hudCountText)hudCountText.textContent="タナゴ "+String(tanagoCount).padStart(2,"0")+"匹";}
syncCastRigLabel();renderHudStatus();
const hudTimerId=setInterval(()=>{gameElapsedSec+=1;try{sessionStorage.setItem("tanago_game_sec",String(gameElapsedSec));}catch(e){}renderHudStatus();},100);
window.addEventListener("beforeunload",()=>clearInterval(hudTimerId));
const lockViewport=()=>{if(window.scrollY!==0)window.scrollTo(0,0);};
window.addEventListener("load",()=>setTimeout(lockViewport,50));window.addEventListener("resize",lockViewport);window.addEventListener("orientationchange",()=>setTimeout(lockViewport,120));
document.addEventListener("gesturestart",(e)=>e.preventDefault(),{passive:false});
});
