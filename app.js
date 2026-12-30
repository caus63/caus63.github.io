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
  $("google").onclick=()=>A.signInWithPopup(auth,new A.GoogleAuthProvider()).catch(()=>diz("O login não foi concluído. Tente de novo."));

  const falha=e=>diz(e.code==="permission-denied"?"O Firebase bloqueou o acesso. Publique as regras novas e recarregue.":"Erro: "+(e.code||e.message));
  const aoEntrar=async u=>{
    if(entrou&&!u) return location.reload();
    user=u;
    if(!u){$("google").hidden=false;return diz("Um lugar só de vocês dois");}
    $("google").hidden=true;
    const s=await F.getDoc(eu());
    if(s.exists()) return await abrir(s.data().casal);
    $("psetup").hidden=false;diz("Oi, "+meuNome()+"!");
    $("ppar").textContent=conv?"Aceitar convite":"Criar nosso par";
  };
  A.onAuthStateChanged(auth,u=>aoEntrar(u).catch(falha));

  $("ppar").onclick=async()=>{
    const g=$("pgen").value;if(!g)return diz("Escolha o seu pinguim.");
    const ref=conv?F.doc(db,"casais",conv):F.doc(F.collection(db,"casais"));
    try{
      if(conv) await F.updateDoc(ref,{membros:F.arrayUnion(user.uid),["nomes."+user.uid]:meuNome(),["generos."+user.uid]:g});
      else await F.setDoc(ref,{membros:[user.uid],nomes:{[user.uid]:meuNome()},generos:{[user.uid]:g}});
      await F.setDoc(eu(),{casal:ref.id});abrir(ref.id);
    }catch{diz("Convite inválido, já usado, ou sem permissão.");}
  };

  async function abrir(id){
    const casalRef=F.doc(db,"casais",id);
    const par=c=>{const [a,b]=c.membros,na=c.nomes[a];let nb=b&&c.nomes[b];if(nb===na)nb+=" 2";
      return {code:id,a:{id:a,n:na},b:b?{id:b,n:nb}:null};};
    const c=(await F.getDoc(casalRef)).data();
    const p=par(c), meu=p.a.id===user.uid?p.a:p.b;
    await F.setDoc(F.doc(db,"casais",id,"perfil",chave(meu.n)),{n:meu.n,genero:c.generos[user.uid]},{merge:true});

    const foto=s=>({exists:s.exists(),data:()=>s.data(),metadata:s.metadata});
    const lista=s=>({docs:s.docs.map(d=>({id:d.id,data:()=>d.data()})),metadata:s.metadata});
    const consulta=(ref,regras=[])=>({
      orderBy:(k,d)=>consulta(ref,[...regras,F.orderBy(k,d)]),
      limit:n=>consulta(ref,[...regras,F.limit(n)]),
      onSnapshot:(f,e)=>F.onSnapshot(F.query(ref,...regras),s=>f(lista(s)),e)
    });
    const banco={
      collection:n=>consulta(F.collection(db,"casais",id,n)),
      doc:caminho=>{
        if(caminho==="state/par") return {
          onSnapshot:(f,e)=>F.onSnapshot(casalRef,s=>f({exists:true,data:()=>par(s.data()),metadata:s.metadata}),e),
          set:async()=>{}, delete:async()=>{await F.deleteDoc(eu());location.href=location.pathname;}
        };
        const ref=F.doc(db,"casais",id,...caminho.split("/"));
        return {set:d=>F.setDoc(ref,d),delete:()=>F.deleteDoc(ref),
          onSnapshot:(f,e)=>F.onSnapshot(ref,s=>f(foto(s)),e)};
      }
    };
    entrou=true;$("porta").remove();
    window.pronto({db:banco,user:{id:async()=>user.uid}});
    const menu=document.querySelector("dialog"), sair=document.createElement("button");
    sair.textContent="🚪 Sair da conta";sair.onclick=()=>A.signOut(auth);menu?.insertBefore(sair,menu.lastChild);
  }
}
