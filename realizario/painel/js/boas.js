/*! Realizário. Todos os direitos reservados. Programa protegido pela Lei 9.609/98. */
import{html as e,useState as S,Icon as d,cx as b,num as T,pl as l,dia as y,faz as $,Campo as v,Folha as F}from"./kit.js";const N=864e5,z=o=>(o||"").split(/[\s@]/)[0],L=o=>o&&!/@/.test(o)?`Oi, ${z(o)}!`:"Oi!",f=[{k:"chegou",q:"Na hora da compra",a:"Seu Realizário está liberado",x:`{oi} Seu pagamento foi confirmado e o seu acesso já está liberado.

Para entrar, use este mesmo e-mail:
{app}

Preparei um guia curto para o celular e para o computador:
{guia}

Se quiser começar por uma coisa só, traga a última fatura do cartão. Em um minuto você vê quanto dos próximos meses já está comprometido.

Qualquer dúvida, é só responder aqui.`},{k:"semconta",q:"Comprou e ainda não criou a conta",a:"Falta só criar a sua conta",x:`{oi} Vi que sua compra foi confirmada, mas a sua conta no Realizário ainda não foi criada.

É por aqui, com este mesmo e-mail, que é como o sistema reconhece o pagamento:
{app}?criar

Se comprou com outro e-mail ou algo não funcionou, me responda que eu resolvo.`},{k:"parou",q:"Criou a conta e não voltou",a:"Posso ajudar com o primeiro passo?",x:`{oi} Tudo certo com o Realizário?

Sei que começar é a parte mais chata. O caminho mais rápido é colar uma lista que você já tem, do bloco de notas ou do WhatsApp, em Trazer de fora. O app separa tarefas, contas e metas sozinho.

O guia mostra passo a passo:
{guia}

Se preferir, me conte o que você quer organizar primeiro e eu digo por onde ir.`},{k:"semana",q:"Depois de uma semana de uso",a:"Uma semana com o seu plano",x:`{oi} Uma semana usando o Realizário.

Duas coisas que costumam fazer diferença agora:
1. Ligar os avisos, em WhatsApp, Avisos no celular. O app passa a lembrar das contas e dos hábitos.
2. Escolher as três coisas da próxima semana. Leva cinco minutos.

Está faltando alguma coisa para você? Pode responder com sinceridade.`},{k:"mes",q:"Depois de um mês",a:"Seu primeiro mês, resumido",x:`{oi} Você completou um mês de Realizário.

Abra Diário e toque em Meu mês: lá está quanto sobrou, os hábitos que pegaram e as metas que andaram.

Se o app está ajudando, você pode contar como em Minha conta, Minha opinião. Se não está, quero saber mais ainda: responda aqui.`}],A=o=>f.find(i=>i.k===o),M=o=>o?Math.floor((Date.now()-new Date(o))/N):999;function Q(o){const i=M(o.desde);return o.id?i<2?["chegou",`Comprou ${$(o.desde)}.`,0]:M(o.visto)>=4?["parou",`Não abre o app ${$(o.visto)}.`,1]:i>=28?["mes",`Um mês de casa. Usou em ${l(o.dias,"dia","dias")}.`,0]:i>=7?["semana",`Usou em ${l(o.dias,"dia","dias")} desde a compra.`,0]:["",`Indo bem. Usou em ${l(o.dias,"dia","dias")}.`,0]:[i<1?"chegou":"semconta",i<1?"Comprou hoje.":`Comprou ${$(o.desde)} e ainda não tem conta.`,i>=1]}const V=o=>e`<span class="est" role="img" aria-label=${`${o} de 5`}>${[1,2,3,4,5].map(i=>e`<i class=${i<=o?"on":""}><${d} n="estrela" s=${16}/></i>`)}</span>`;function B({abre:o,uso:i}){const{useApi:O,api:U,toast:q,Espera:D,base:u,copia:k}=i,[p,I,P]=O("m_boas"),[n,c]=S(null),[R,j]=S(!1);if(!p)return e`<div class="wrap stack"><${D} s=${P}/></div>`;const t=p.novos.map(a=>[a,...Q(a)]).sort((a,s)=>s[3]-a[3]),x=t.filter(a=>a[3]).length,g=R?t:t.slice(0,12),r=p.opinioes,w=r.length?r.reduce((a,s)=>a+s.nota,0)/r.length:0,E=(a,s)=>a.replaceAll("{oi}",L(s)).replaceAll("{app}",u+"app/").replaceAll("{guia}",u+"guia/"),h=(a,s)=>{const m=A(a||"semana");c({k:m.k,p:s,a:m.a,x:E(m.x,s?.nome)})},_=(a,s)=>U("m_salvar",{p_que:"opiniao",p:{uid:a.uid,no_ar:s}}).then(I).then(()=>q(s?"Já aparece na página de venda.":"Saiu da página de venda."),()=>q("Não deu certo agora. Tente de novo."));return e`<div class="ver field"><div class="wrap head"><div><h1>Boas-vindas</h1><p class="sub">${x?`${l(x,"pessoa comprou e parou","pessoas compraram e pararam")} no começo. Uma mensagem agora faz mais diferença do que daqui a um mês.`:p.novos.length?"Todo mundo que comprou está usando.":"Quem comprar aparece aqui, com a mensagem certa para cada momento."}</p></div></div></div>
    <div class="wrap stack"><section><h2>Compraram nos últimos 45 dias</h2>${t.length?e`<ul class="gente bv">${g.map(([a,s,m,C])=>e`<li key=${a.email}><div><span><b>${a.nome}</b><small>${a.email}</small></span><small class=${b(C&&"al")}>${m}</small><small>${a.plano}, ${y(a.desde)}</small><span class="row">${a.id?e`<button class="mini" onClick=${()=>o(a.id)}>Pessoa</button>`:null}<button class=${b("btn sm",!C&&"ghost")} onClick=${()=>h(s,a)}>Escrever</button></span></div></li>`)}</ul>${t.length>g.length?e`<button class="btn ghost mt" onClick=${()=>j(!0)}>Ver mais ${T(t.length-g.length)}</button>`:null}`:e`<p class="soft">Nenhuma compra nos últimos 45 dias.</p>`}</section>
      <section><h2>O que a pessoa recebe</h2><p class="soft">Coloque o endereço da página de obrigado na plataforma de pagamento. Quem compra cai nela logo depois de pagar.</p><ul class="lin">${[["Página de obrigado","guia/?compra"],["Guia passo a passo","guia/"],["Manual em PDF","guia/manual.pdf"],["Folhas para imprimir","guia/folhas.pdf"]].map(([a,s])=>e`<li key=${s}><span><b>${a}</b><small>${u+s}</small></span><button class="btn sm ghost" onClick=${()=>k(u+s)}><${d} n="copiar" s=${16}/>Copiar</button></li>`)}</ul></section>
      <section><h2>Mensagens prontas</h2><p class="soft">Servem para e-mail e para WhatsApp. Escolha, mude o que quiser e copie.</p><ul class="lin">${f.map(a=>e`<li key=${a.k}><span><b>${a.q}</b><small>${a.a}</small></span><button class="btn sm ghost" onClick=${()=>h(a.k)}>Abrir</button></li>`)}</ul></section>
      <section><h2>Opiniões</h2>${r.length?e`<p class="soft">Média ${w.toFixed(1).replace(".",",")} de 5, em ${l(r.length,"opinião","opiniões")}. Só vai para a página de venda o texto que a pessoa autorizou e você aprovou.</p><ul class="lin op">${r.map(a=>e`<li key=${a.uid}><span>${V(a.nota)}<p>${a.texto||"Sem texto."}</p><small>${a.pode?`${a.nome}${a.de?`, ${a.de}`:""}. Autorizou mostrar.`:`${a.conta||a.email}. Não autorizou mostrar.`} Enviada ${$(a.em)}.</small></span>${a.pode?e`<button class=${b("btn sm",a.no_ar&&"ghost")} onClick=${()=>_(a,!a.no_ar)}>${a.no_ar?"Tirar da página":"Mostrar na página"}</button>`:e`<button class="mini" onClick=${()=>o(a.uid)}>Pessoa</button>`}</li>`)}</ul>`:e`<p class="soft">O app pede a opinião depois de duas semanas de uso. As respostas chegam aqui.</p>`}</section></div>
    ${n?e`<${F} larga titulo=${n.p?`Mensagem para ${z(n.p.nome)}`:A(n.k).q} tom="ver" fecha=${()=>c(null)} onSubmit=${()=>k(n.x)} pe=${e`${n.p?e`<a class="btn ghost" href=${`mailto:${encodeURIComponent(n.p.email)}?subject=${encodeURIComponent(n.a)}&body=${encodeURIComponent(n.x)}`}><${d} n="carta" s=${18}/>Abrir no e-mail</a>`:null}<button class="btn"><${d} n="copiar" s=${18}/>Copiar mensagem</button>`}>
      <${v} label="Momento" value=${n.k} opts=${f.map(a=>[a.k,a.q])} onInput=${a=>h(a,n.p)}/><${v} label="Assunto do e-mail" value=${n.a} onInput=${a=>c({...n,a})}/><${v} area rows="12" label="Mensagem" value=${n.x} onInput=${a=>c({...n,x:a})}/><//>`:null}`}export{B as Boas,f as MSG,Q as momento};
