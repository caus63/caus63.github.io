import {firebaseConfig} from "./config.js";
const V="https://www.gstatic.com/firebasejs/10.12.2/";
const $=id=>document.getElementById(id), tela=n=>["login","setup","app"].forEach(x=>$(x).hidden=x!==n), diz=t=>$("status").textContent=t;
navigator.serviceWorker?.register("sw.js");
if(firebaseConfig.apiKey==="COLE_AQUI") diz("Falta preencher o arquivo config.js");
else iniciar().catch(()=>diz("Não foi possível conectar. Confira o config.js."));
async function iniciar(){
const {initializeApp}=await import(V+"firebase-app.js");
const A=await import(V+"firebase-auth.js"), F=await import(V+"firebase-firestore.js");
const app=initializeApp(firebaseConfig), auth=A.getAuth(app), db=F.getFirestore(app);
const conv=new URLSearchParams(location.search).get("convite");
let user, casal, parar=[];
const nome=()=>(user.displayName||"Amor").split(" ")[0];
$("google").onclick=()=>A.signInWithPopup(auth,new A.GoogleAuthProvider()).catch(()=>diz("O login não foi concluído. Tente de novo."));
$("sair").onclick=()=>A.signOut(auth);
A.onAuthStateChanged(auth,async u=>{
  parar.forEach(f=>f());parar=[];user=u;$("msgs").replaceChildren();
  if(!u){tela("login");return diz("Um lugar só de vocês dois");}
  const s=await F.getDoc(F.doc(db,"usuarios",u.uid));
  if(s.exists()) return abrir(s.data().casal);
  tela("setup");diz("Oi, "+nome()+"!");$("par").textContent=conv?"Aceitar convite":"Criar nosso par";
});
$("par").onclick=async()=>{
  const g=$("genero").value;if(!g)return diz("Escolha o seu pinguim.");
  const ref=conv?F.doc(db,"casais",conv):F.doc(F.collection(db,"casais"));
  try{
    if(conv) await F.updateDoc(ref,{membros:F.arrayUnion(user.uid),["nomes."+user.uid]:nome(),["generos."+user.uid]:g});
    else await F.setDoc(ref,{membros:[user.uid],nomes:{[user.uid]:nome()},generos:{[user.uid]:g}});
    await F.setDoc(F.doc(db,"usuarios",user.uid),{casal:ref.id});abrir(ref.id);
  }catch{diz("Convite inválido, já usado, ou sem permissão.");}
};
function abrir(id){
  tela("app");
  parar.push(F.onSnapshot(F.doc(db,"casais",id),s=>{
    casal=s.data();const m=casal.membros;
    [0,1].forEach(i=>{const p=$("p"+i);p.style.display=m[i]?"":"none";if(m[i]){p.dataset.g=casal.generos[m[i]];p.style.color=casal.generos[m[i]]==="m"?"#5b6fb5":"#c4477c";}});
    $("convite").hidden=m.length>1;$("link").value=location.origin+location.pathname+"?convite="+id;
    diz(m.length>1?m.map(x=>casal.nomes[x]).join(" e ")+" 💕":"Esperando seu amor…");
  }));
  const msgs=F.collection(db,"casais",id,"mensagens");
  parar.push(F.onSnapshot(F.query(msgs,F.orderBy("em"),F.limitToLast(100)),s=>{
    $("msgs").replaceChildren(...s.docs.map(d=>{const x=d.data(),e=document.createElement("div");e.className="m"+(x.uid===user.uid?" eu":"");e.textContent=x.texto;return e;}));
    $("msgs").scrollTop=1e6;
  }));
  $("fm").onsubmit=ev=>{ev.preventDefault();const t=$("txt").value.trim();if(!t)return;$("txt").value="";
    F.addDoc(msgs,{uid:user.uid,texto:t,em:F.serverTimestamp()}).catch(()=>diz("A mensagem não foi enviada."));};
  $("copiar").onclick=()=>{$("link").select();navigator.clipboard.writeText($("link").value).then(()=>diz("Convite copiado!"));};
}
}
