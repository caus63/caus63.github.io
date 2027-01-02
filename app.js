import {firebaseConfig} from "./config.js";
const V="https://www.gstatic.com/firebasejs/10.12.2/";
const $=id=>document.getElementById(id), diz=t=>$("pstatus").textContent=t;
const chave=s=>Array.from(s.toLowerCase(),c=>c.codePointAt(0).toString(36)).join("-");
navigator.serviceWorker?.register("sw.js");
iniciar().catch(()=>diz("Não foi possível conectar. Recarregue a página."));

async function iniciar(){
  const {initializeApp}=await import(V+"firebase-app.js");
  const A=await import(V+"firebase-auth.js"), F=await import(V+"firebase-firestore.js");
  const app=initializeApp(firebaseConfig), auth=A.getAuth(app), db=F.getFirestore(app);
  const conv=new URLSearchParams(location.search).get("convite");
  let user, entrou=false;
  const meuNome=()=>(user.displayName||"Amor").split(" ")[0];
  const eu=()=>F.doc(db,"usuarios",user.uid);
  $("google").onclick=()=>A.signInWithPopup(auth,new A.GoogleAuthProvider()).catch(()=>diz("Login não concluído. Abra o link no Chrome, não dentro do WhatsApp."));

  const falha=e=>diz(e.code==="permission-denied"?"O Firebase bloqueou o acesso. Publique as regras novas e recarregue.":"Erro: "+(e.code||e.message));
  const aoEntrar=async u=>{
    if(entrou&&!u) return location.reload();
    user=u;
    if(!u){$("google").hidden=false;return diz("Um lugar só de vocês dois");}
    $("google").hidden=true;
    const s=await F.getDoc(eu());
    if(s.exists()){
      const atual=s.data().casal;
      if(!conv||conv===atual) return await abrir(atual);
      const c=(await F.getDoc(F.doc(db,"casais",atual))).data();
      if(c.membros.length>1){await abrir(atual);return alert("Você já tem um par. Para aceitar outro convite, toque antes em Sair deste par (aba Planos).");}
    }
    $("psetup").hidden=false;diz("Oi, "+meuNome()+"!");
    $("ppar").textContent=conv?"Aceitar convite":"Criar nosso par";
  };
  A.onAuthStateChanged(auth,u=>aoEntrar(u).catch(falha));

  $("ppar").onclick=async()=>{
    const g=$("pgen").value;if(!g)return diz("Escolha o seu pinguim.");
    const ref=conv?F.doc(db,"casais",conv):F.doc(F.collection(db,"casais"));
    diz("Conectando…");
    try{
      if(conv){
        const c=await F.getDoc(ref);
        if(!c.exists()) return diz("Este convite não existe mais. Peça um link novo.");
        const m=c.data().membros;
        if(!m.includes(user.uid)){
          if(m.length>1) return diz("Este convite já foi usado por outra pessoa.");
          await F.updateDoc(ref,{membros:F.arrayUnion(user.uid),["nomes."+user.uid]:meuNome(),["generos."+user.uid]:g});
        }
      } else await F.setDoc(ref,{membros:[user.uid],nomes:{[user.uid]:meuNome()},generos:{[user.uid]:g}});
      await F.setDoc(eu(),{casal:ref.id});await abrir(ref.id);
    }catch(e){falha(e);}
  };

  async function abrir(id){
    const casalRef=F.doc(db,"casais",id);
    const par=c=>{const [a,b]=c.membros,na=c.nomes[a];let nb=b&&c.nomes[b];if(nb===na)nb+=" 2";
      const resta=c.teste?Math.ceil(7-(Date.now()-c.teste.toMillis())/864e5):0;return {code:id,plus:c.plus===true||resta>0,pago:c.plus===true,testado:!!c.teste,resta,a:{id:a,n:na},b:b?{id:b,n:nb}:null};};
    let c;try{c=(await F.getDoc(casalRef)).data();}catch(e){if(e.code!=="permission-denied")throw e;}
    if(!c){await F.deleteDoc(eu());return location.reload();}
    const p=par(c), meu=p.a.id===user.uid?p.a:p.b;
    await F.setDoc(F.doc(db,"casais",id,"perfil",chave(meu.n)),{n:meu.n,genero:c.generos[user.uid]},{merge:true});

    const foto=s=>({exists:s.exists(),data:()=>s.data(),metadata:s.metadata});
    const lista=s=>({docs:s.docs.map(d=>{const x=d.data({serverTimestamps:"estimate"});if(x.srv){x.at=x.srv.toMillis();x.pend=d.metadata.hasPendingWrites;}return {id:d.id,data:()=>x};}),metadata:s.metadata});
    const consulta=(ref,regras=[])=>({
      orderBy:(k,d)=>consulta(ref,[...regras,F.orderBy(k==="at"&&ref.id==="msgs"?"srv":k,d)]),
      limit:n=>consulta(ref,[...regras,F.limit(n)]),
      onSnapshot:(f,e)=>F.onSnapshot(F.query(ref,...regras),{includeMetadataChanges:ref.id==="msgs"},s=>f(lista(s)),e)
    });
    const banco={
      collection:n=>consulta(F.collection(db,"casais",id,n)),
      doc:caminho=>{
        if(caminho==="state/teste") return {set:()=>F.updateDoc(casalRef,{teste:F.serverTimestamp()})};
        if(caminho==="state/par") return {
          onSnapshot:(f,e)=>F.onSnapshot(casalRef,s=>!s.exists()?location.reload():f({exists:true,data:()=>par(s.data({serverTimestamps:"estimate"})),metadata:s.metadata}),e),
          set:async()=>{}, delete:async()=>{await F.deleteDoc(eu());location.href=location.pathname;}
        };
        const ref=F.doc(db,"casais",id,...caminho.split("/"));
        return {set:d=>F.setDoc(ref,caminho.startsWith("msgs/")?{...d,srv:F.serverTimestamp()}:d),delete:()=>F.deleteDoc(ref),
          onSnapshot:(f,e)=>F.onSnapshot(ref,s=>f(foto(s)),e)};
      }
    };
    entrou=true;$("porta").remove();
    window.pronto({db:banco,user:{id:async()=>user.uid}});
    const menu=document.querySelector("dialog"), sair=document.createElement("button");
    sair.textContent="🚪 Sair da conta";sair.onclick=()=>A.signOut(auth);menu?.insertBefore(sair,menu.lastChild);
    const apagar=document.createElement("button");apagar.textContent="🗑️ Excluir minha conta";menu?.insertBefore(apagar,menu.lastChild);
    apagar.onclick=async()=>{
      if(prompt("Isso apaga sua conta e TODO o cantinho dos dois (conversa, memórias e jogos). Não dá para desfazer. Digite EXCLUIR para confirmar.")!=="EXCLUIR")return;
      try{
        await A.reauthenticateWithPopup(user,new A.GoogleAuthProvider());
        for(const n of ["msgs","mensagens","state","resp","planos","jk","perfil","humor","isso","memorias","presenca","roupa","cartas","diaria"]){
          const q=await F.getDocs(F.collection(db,"casais",id,n));await Promise.all(q.docs.map(d=>F.deleteDoc(d.ref)));}
        entrou=false;await F.deleteDoc(casalRef);await F.deleteDoc(eu());await A.deleteUser(user);location.href=location.pathname;
      }catch(e){alert("Não foi possível excluir: "+(e.code||e.message));}
    };
  }
}
