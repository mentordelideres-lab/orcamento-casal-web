/* ============================================================
   Orçamento — dados da demonstração em família (app.html?demo=familia)
   Família fictícia: Paulo (M) e Rita (I), os filhos Dudu (P) e Lívia (L),
   e a Dona Alice (V) — a avó, que mora junto ("de fora").
   'C' = compartilhado (casa/família). Nada vai para a API.
   ============================================================ */
(function(){
  'use strict';
  function pad(n){return String(n).padStart(2,'0');}
  function key(y,m){return y+'-'+pad(m);}
  function shift(y,m,d){var i=y*12+(m-1)+d;return {y:Math.floor(i/12),m:i%12+1};}
  function money(v){return Math.round(v*100)/100;}

  var now=new Date(), Y=now.getFullYear(), M=now.getMonth()+1, D=now.getDate();
  var seq=0; function id(){seq++;return 'fam'+seq.toString(36);}

  // entram e saem sozinhos todo mês
  var REC=[
    // rendas
    {id:'rec-salario-paulo',name:'Salário',kind:'in',amount:9800,day:5,owner:'M',group:'in',cat:'Renda',icon:'wallet'},
    {id:'rec-salario-rita',name:'Salário',kind:'in',amount:7400,day:5,owner:'I',group:'in',cat:'Renda',icon:'wallet'},
    {id:'rec-aposentadoria',name:'Aposentadoria',kind:'in',amount:3200,day:1,owner:'V',group:'in',cat:'Renda',icon:'wallet'},
    {id:'rec-estagio-dudu',name:'Estágio do Dudu',kind:'in',amount:900,day:15,owner:'P',group:'in',cat:'Renda',icon:'wallet'},
    {id:'rec-mesada-livia',name:'Mesada da Lívia',kind:'in',amount:220,day:5,owner:'L',group:'in',cat:'Renda',icon:'wallet'},
    // casa (compartilhado)
    {id:'rec-financiamento',name:'Financiamento do apê',kind:'out',amount:3200,day:10,owner:'C',group:'casa',cat:'Moradia',icon:'home'},
    {id:'rec-condominio',name:'Condomínio',kind:'out',amount:890,day:8,owner:'C',group:'casa',cat:'Moradia',icon:'home'},
    {id:'rec-internet',name:'Internet',kind:'out',amount:129.9,day:15,owner:'C',group:'casa',cat:'Assinaturas',icon:'wifi'},
    {id:'rec-streaming',name:'Streaming da família',kind:'out',amount:55.9,day:18,owner:'C',group:'casa',cat:'Assinaturas',icon:'wifi'},
    {id:'rec-celular',name:'Plano de celular família',kind:'out',amount:189,day:12,owner:'C',group:'casa',cat:'Assinaturas',icon:'wifi'},
    {id:'rec-saude',name:'Plano de saúde família',kind:'out',amount:1480,day:5,owner:'C',group:'casa',cat:'Saúde',icon:'heart'},
    {id:'rec-escola-livia',name:'Escola da Lívia',kind:'out',amount:1250,day:7,owner:'C',group:'casa',cat:'Educação',icon:'book'},
    // pessoais fixos
    {id:'rec-academia-rita',name:'Academia da Rita',kind:'out',amount:129,day:10,owner:'I',group:'casa',cat:'Saúde',icon:'heart'}
  ];

  // gastos que variam de um mês para o outro
  var VAR=[
    ['Mercado do mês',1850,6,'C','casa','Alimentação','cart'],
    ['Feira e padaria',360,20,'C','casa','Alimentação','cart'],
    ['Delivery',280,14,'C','casa','Alimentação','cart'],
    ['Restaurante em família',420,24,'C','casa','Alimentação','cart'],
    ['Energia elétrica',340,16,'C','casa','Moradia','bolt'],
    ['Água',150,17,'C','casa','Moradia','drop'],
    ['Combustível',440,11,'M','casa','Transporte','car'],
    ['Corridas de app',120,21,'I','casa','Transporte','car'],
    ['Cartão do Paulo',1600,15,'M','casa','Cartões','card'],
    ['Cartão da Rita',1250,22,'I','casa','Cartões','card'],
    ['Cartão da Dona Alice',380,18,'V','casa','Cartões','card'],
    ['Farmácia',240,9,'V','casa','Saúde','heart'],
    ['Lanches do Dudu',180,13,'P','casa','Alimentação','cart'],
    ['Natação da Lívia',160,19,'L','casa','Saúde','heart']
  ];

  function monthEntries(y,m,back){
    var k=key(y,m), cur=(back===0), list=[];
    var wave=1+0.06*Math.sin((y*12+m)*1.7)+0.03*Math.cos((y*12+m)*0.9);
    function paidFor(day,name){
      if(!cur)return true;
      if(name==='Cartão do Paulo'||name==='Energia elétrica')return false; // duas contas em aberto
      return day<D;
    }
    REC.forEach(function(r){
      list.push({id:id(),recId:r.id,name:r.name,kind:r.kind,amount:r.amount,day:r.day,owner:r.owner,group:r.group,cat:r.cat,icon:r.icon,
        paid:paidFor(r.day,r.name),method:'',repeat:'fixo',fixo:true,parcel:null});
    });
    VAR.forEach(function(v,i){
      var amt=money(v[1]*(i%2?wave:2-wave));
      list.push({id:id(),name:v[0],kind:'out',amount:amt,day:v[2],owner:v[3],group:v[4],cat:v[5],icon:v[6],
        paid:paidFor(v[2],v[0]),method:'',repeat:'none',fixo:false,parcel:null});
    });
    // curso do Dudu parcelado em 10x, começou há 3 meses
    var n=4-back;
    if(n>=1&&n<=10)list.push({id:id(),name:'Curso de inglês do Dudu ('+n+'/10)',kind:'out',amount:289,day:20,owner:'P',group:'casa',cat:'Educação',icon:'book',
      paid:paidFor(20,''),method:'Cartão do Paulo',repeat:'parcelado',fixo:false,parcel:{n:n,total:10}});
    // extras em alguns meses
    if(back%2===0)list.push({id:id(),name:'Material escolar',kind:'out',amount:money(380*wave),day:26,owner:'C',group:'casa',cat:'Educação',icon:'book',paid:paidFor(26,''),method:'',repeat:'none',fixo:false,parcel:null});
    if(back===2)list.push({id:id(),name:'Presente de aniversário',kind:'out',amount:220,day:13,owner:'C',group:'casa',cat:'Outros',icon:'tag',paid:true,method:'',repeat:'none',fixo:false,parcel:null});
    if(back!==1)list.push({id:id(),name:'Freela da Rita',kind:'in',amount:back===0?1300:1000,day:25,owner:'I',group:'in',cat:'Renda',icon:'wallet',paid:paidFor(25,''),method:'',repeat:'none',fixo:false,parcel:null});
    return {k:k,list:list};
  }

  window.orcDemoStore=function(){
    var entries={};
    for(var b=5;b>=0;b--){var at=shift(Y,M,-b);var r=monthEntries(at.y,at.m,b);entries[r.k]=r.list;}
    // parcelas futuras do curso já lançadas
    for(var f=1;f<=2;f++){var at2=shift(Y,M,f);var n=4+f;
      entries[key(at2.y,at2.m)]=[{id:id(),name:'Curso de inglês do Dudu ('+n+'/10)',kind:'out',amount:289,day:20,owner:'P',group:'casa',cat:'Educação',icon:'book',paid:false,method:'Cartão do Paulo',repeat:'parcelado',fixo:false,parcel:{n:n,total:10}}];}
    var trip=shift(Y,M,9), car=shift(Y,M,6);
    return {
      entries:entries,
      goals:{'Alimentação':3200,'Transporte':700,'Assinaturas':500,'Cartões':3400,'Saúde':2200,'Educação':2100,'Outros':400},
      objectives:[
        {id:'obj-reserva',name:'Reserva da família',target:60000,saved:23400,monthly:1500,deadline:''},
        {id:'obj-viagem',name:'Viagem de férias (5 pessoas)',target:18000,saved:7200,monthly:1200,deadline:key(trip.y,trip.m)},
        {id:'obj-carro',name:'Troca do carro',target:40000,saved:16500,monthly:1000,deadline:key(car.y,car.m)}
      ],
      recurring:REC.map(function(r){var o={};for(var k in r)o[k]=r[k];o.since=key(shift(Y,M,-5).y,shift(Y,M,-5).m);return o;}),
      reserve:23400
    };
  };
})();
