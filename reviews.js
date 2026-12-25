(() => {
"use strict";
const form=document.querySelector("#reviewForm"), list=document.querySelector("#reviewList"), status=document.querySelector("#reviewStatus"), result=document.querySelector("#reviewResult"), button=form.querySelector("button");
const api="https://golos-history-reviews.evgeniy10081975.workers.dev/api/reviews";
let widget, busy=false;
button.disabled=true;
async function load(){
try{
const r=await fetch(api); if(!r.ok) throw Error();
const data=await r.json(); if(!Array.isArray(data.reviews)) throw Error();
list.replaceChildren();
for(const item of data.reviews){
const card=document.createElement("article");card.className="reviewCard";
const stars=document.createElement("div");stars.className="reviewStars";
const n=Math.max(1,Math.min(5,Math.round(Number(item.rating)||1)));
stars.textContent="★".repeat(n)+"☆".repeat(5-n);stars.setAttribute("aria-label",n+" из 5");
const quote=document.createElement("blockquote");quote.textContent=item.message;
const foot=document.createElement("footer"),name=document.createElement("b"),service=document.createElement("span");
name.textContent=item.name;service.textContent=item.service;foot.append(name,service);card.append(stars,quote,foot);list.append(card);
}
status.textContent=data.reviews.length?"":"Станьте первым, кто поделится впечатлениями.";
if(!data.siteKey){result.textContent="Приём отзывов пока недоступен.";return;}
const script=document.createElement("script");script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
script.onload=()=>{try{widget=turnstile.render("#reviewCaptcha",{sitekey:data.siteKey,callback:()=>{if(!busy)button.disabled=false;},"expired-callback":()=>button.disabled=true,"error-callback":()=>button.disabled=true});}catch{result.textContent="Не удалось загрузить защиту от спама.";}};
script.onerror=()=>{result.textContent="Не удалось загрузить защиту от спама.";};document.head.append(script);
}catch{status.textContent="Отзывы временно недоступны.";result.textContent="Приём отзывов пока недоступен.";}
}
form.addEventListener("submit",async e=>{
e.preventDefault();if(button.disabled||busy)return;busy=true;button.disabled=true;
const data=Object.fromEntries(new FormData(form));
try{const r=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});if(!r.ok)throw Error();try{if(typeof window.ym==="function")window.ym(112213235,"reachGoal","review_submitted");}catch{}
form.reset();result.textContent="Спасибо! Ваш отзыв отправлен на модерацию.";}
catch{result.textContent="Не удалось отправить отзыв. Попробуйте ещё раз.";}
finally{busy=false;if(widget!==undefined)turnstile.reset(widget);}
});load();
})();