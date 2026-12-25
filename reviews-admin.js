(() => {
"use strict";
let token="";
const API="https://golos-history-reviews.evgeniy10081975.workers.dev/api/reviews/admin";
const login=document.querySelector("#login"),input=document.querySelector("#token"),list=document.querySelector("#list"),status=document.querySelector("#status"),logout=document.querySelector("#logout");
async function api(method="GET",body){const r=await fetch(API,{method,headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error("Ошибка "+r.status);return r.json();}
async function load(){const current=token;const data=await api();if(!token||token!==current)return;list.replaceChildren();
for(const item of data.reviews){const card=document.createElement("article"),title=document.createElement("h2"),message=document.createElement("p"),meta=document.createElement("p");
title.textContent=item.name+" — "+item.rating+"/5";message.textContent=item.message;meta.textContent=item.service+" · "+item.created_at+" · "+({pending:"На модерации",published:"Опубликован",rejected:"Отклонён"}[item.status]);card.append(title,meta,message);
for(const [value,label] of [["published","Опубликовать"],["rejected","Отклонить"],["pending","На модерацию"]]){const b=document.createElement("button");b.textContent=label;b.disabled=item.status===value;b.onclick=async()=>{b.disabled=true;try{await api("PATCH",{id:item.id,status:value});await load();}catch(e){status.textContent=e.message;b.disabled=false;}};card.append(b);}list.append(card);}
status.textContent=data.reviews.length?"":"Отзывов пока нет";}
login.onsubmit=async e=>{e.preventDefault();token=input.value.trim();input.value="";try{await load();login.hidden=true;logout.hidden=false;}catch(e){token="";status.textContent=e.message;}};
logout.onclick=()=>{token="";list.replaceChildren();login.hidden=false;logout.hidden=true;status.textContent="Вы вышли";};
})();