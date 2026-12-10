/* ============================================================
   Orçamento — dados da demonstração individual (app.html?demo=individual)
   Pessoa fictícia: Marina. Uma só pessoa, tudo no modo "Eu".
   Tudo é gerado a partir da data de hoje; nada vai para a API.
   ============================================================ */
(function(){
  'use strict';
  function pad(n){return String(n).padStart(2,'0');}
  function key(y,m){return y+'-'+pad(m);}
  function shift(y,m,d){var i=y*12+(m-1)+d;return {y:Math.floor(i/12),m:i%12+1};}
  function money(v){return Math.round(v*100)/100;}

  var now=new Date(), Y=now.getFullYear(), M=now.getMonth()+1, D=now.getDate();
  var seq=0; function id(){seq++;return 'ind'+seq.toString(36);}

  // contas fixas (entram sozinhas todo mês) — tudo da Marina (owner 'M')
  var REC=[
    {id:'rec-salario',name:'Salário',kind:'in',amount:7200,day:5,owner:'M',group:'in',cat:'Renda',icon:'wallet'},
    {id:'rec-aluguel',name:'Aluguel',kind:'out',amount:1850,day:5,owner:'M',group:'casa',cat:'Moradia',icon:'home'},
    {id:'rec-condominio',name:'Condomínio',kind:'out',amount:480,day:8,owner:'M',group:'casa',cat:'Moradia',icon:'home'},
    {id:'rec-internet',name:'Internet',kind:'out',amount:99.9,day:15,owner:'M',group:'casa',cat:'Assinaturas',icon:'wifi'},
    {id:'rec-streaming',name:'Streaming',kind:'out',amount:39.9,day:18,owner:'M',group:'casa',cat:'Assinaturas',icon:'wifi'},
    {id:'rec-celular',name:'Plano de celular',kind:'out',amount:54.9,day:12,owner:'M',group:'casa',cat:'Assinaturas',icon:'wifi'},
    {id:'rec-academia',name:'Academia',kind:'out',amount:119,day:10,owner:'M',group:'casa',cat:'Saúde',icon:'heart'}
  ];

  // gastos que variam de um mês para o outro
  var VAR=[
    ['Mercado do mês',620,6,'M','casa','Alimentação','cart'],
    ['Feira e padaria',140,20,'M','casa','Alimentação','cart'],
    ['Delivery',230,14,'M','casa','Alimentação','cart'],
    ['Restaurante',260,24,'M','casa','Alimentação','cart'],
    ['Energia elétrica',148,16,'M','casa','Moradia','bolt'],
    ['Água',68,17,'M','casa','Moradia','drop'],
    ['Combustível',320,11,'M','casa','Transporte','car'],
    ['Corridas de app',96,21,'M','casa','Transporte','car'],
    ['Cartão de crédito',1420,15,'M','casa','Cartões','card'],
    ['Farmácia',74,9,'M','casa','Saúde','heart'],
    ['Cinema e lazer',110,27,'M','casa','Outros','tag']
  ];

  function monthEntries(y,m,back){
    var k=key(y,m), cur=(back===0), list=[];
    var wave=1+0.07*Math.sin((y*12+m)*1.7)+0.03*Math.cos((y*12+m)*0.9);
    function paidFor(day,name){
      if(!cur)return true;
      if(name==='Cartão de crédito'||name==='Energia elétrica')return false; // duas contas em aberto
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
    // curso parcelado em 10x, começou há 3 meses
    var n=4-back;
    if(n>=1&&n<=10)list.push({id:id(),name:'Curso de inglês ('+n+'/10)',kind:'out',amount:249,day:20,owner:'M',group:'casa',cat:'Educação',icon:'book',
      paid:paidFor(20,''),method:'Cartão de crédito',repeat:'parcelado',fixo:false,parcel:{n:n,total:10}});
    // extras que aparecem em alguns meses
    if(back%2===0)list.push({id:id(),name:'Roupas',kind:'out',amount:money(220*wave),day:26,owner:'M',group:'casa',cat:'Compras',icon:'bag',paid:paidFor(26,''),method:'',repeat:'none',fixo:false,parcel:null});
    if(back!==1)list.push({id:id(),name:'Freela de design',kind:'in',amount:back===0?1500:1100,day:25,owner:'M',group:'in',cat:'Renda',icon:'wallet',paid:paidFor(25,''),method:'',repeat:'none',fixo:false,parcel:null});
    if(back===2)list.push({id:id(),name:'Presente',kind:'out',amount:150,day:13,owner:'M',group:'casa',cat:'Outros',icon:'tag',paid:true,method:'',repeat:'none',fixo:false,parcel:null});
    return {k:k,list:list};
  }

  window.orcDemoStore=function(){
    var entries={};
    for(var b=5;b>=0;b--){var at=shift(Y,M,-b);var r=monthEntries(at.y,at.m,b);entries[r.k]=r.list;}
    // parcelas futuras do curso já lançadas
    for(var f=1;f<=2;f++){var at2=shift(Y,M,f);var n=4+f;
      entries[key(at2.y,at2.m)]=[{id:id(),name:'Curso de inglês ('+n+'/10)',kind:'out',amount:249,day:20,owner:'M',group:'casa',cat:'Educação',icon:'book',paid:false,method:'Cartão de crédito',repeat:'parcelado',fixo:false,parcel:{n:n,total:10}}];}
    var trip=shift(Y,M,7), pc=shift(Y,M,4);
    return {
      entries:entries,
      goals:{'Alimentação':1200,'Transporte':500,'Assinaturas':260,'Compras':300,'Cartões':1600,'Outros':300},
      objectives:[
        {id:'obj-reserva',name:'Reserva de emergência',target:30000,saved:11200,monthly:800,deadline:''},
        {id:'obj-viagem',name:'Viagem de férias',target:9000,saved:3600,monthly:700,deadline:key(trip.y,trip.m)},
        {id:'obj-notebook',name:'Trocar o notebook',target:6000,saved:4300,monthly:400,deadline:key(pc.y,pc.m)}
      ],
      recurring:REC.map(function(r){var o={};for(var k in r)o[k]=r[k];o.since=key(shift(Y,M,-5).y,shift(Y,M,-5).m);return o;}),
      reserve:11200
    };
  };
})();
