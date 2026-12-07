/* ============================================================
   Orçamento do Casal — dados da demonstração (app.html?demo)
   Casal fictício: Ana (pessoa A) e Léo (pessoa B).
   Tudo é gerado a partir da data de hoje; nada vai para a API.
   ============================================================ */
(function(){
  'use strict';
  function pad(n){return String(n).padStart(2,'0');}
  function key(y,m){return y+'-'+pad(m);}
  function shift(y,m,d){var i=y*12+(m-1)+d;return {y:Math.floor(i/12),m:i%12+1};}
  function money(v){return Math.round(v*100)/100;}

  var now=new Date(), Y=now.getFullYear(), M=now.getMonth()+1, D=now.getDate();
  var seq=0; function id(){seq++;return 'demo'+seq.toString(36);}

  // contas fixas (entram sozinhas todo mês)
  var REC=[
    {id:'rec-salario-ana',name:'Salário',kind:'in',amount:8600,day:5,owner:'M',group:'in',cat:'Renda',icon:'wallet'},
    {id:'rec-prolabore-leo',name:'Pró-labore',kind:'in',amount:6200,day:10,owner:'I',group:'in',cat:'Renda',icon:'wallet'},
    {id:'rec-aluguel',name:'Aluguel',kind:'out',amount:2900,day:5,owner:'C',group:'casa',cat:'Moradia',icon:'home'},
    {id:'rec-condominio',name:'Condomínio',kind:'out',amount:640,day:8,owner:'C',group:'casa',cat:'Moradia',icon:'home'},
    {id:'rec-internet',name:'Internet',kind:'out',amount:119.9,day:15,owner:'C',group:'casa',cat:'Assinaturas',icon:'wifi'},
    {id:'rec-streaming',name:'Streaming de filmes',kind:'out',amount:44.9,day:18,owner:'C',group:'casa',cat:'Assinaturas',icon:'wifi'},
    {id:'rec-celular',name:'Plano de celular',kind:'out',amount:59.9,day:12,owner:'M',group:'casa',cat:'Assinaturas',icon:'wifi'},
    {id:'rec-academia',name:'Academia',kind:'out',amount:129,day:10,owner:'I',group:'casa',cat:'Saúde',icon:'heart'}
  ];

  // gastos que variam de um mês para o outro
  var VAR=[
    ['Mercado do mês',1050,6,'C','casa','Alimentação','cart'],
    ['Feira e padaria',210,20,'C','casa','Alimentação','cart'],
    ['Delivery',180,14,'M','casa','Alimentação','cart'],
    ['Restaurante',240,24,'C','casa','Alimentação','cart'],
    ['Energia elétrica',232,16,'C','casa','Moradia','bolt'],
    ['Água',92,17,'C','casa','Moradia','drop'],
    ['Combustível',380,11,'I','casa','Transporte','car'],
    ['Corridas de app',118,21,'M','casa','Transporte','car'],
    ['Cartão da Ana',1380,15,'M','casa','Cartões','card'],
    ['Cartão do Léo',920,22,'I','casa','Cartões','card'],
    ['Farmácia',86,9,'C','casa','Saúde','heart'],
    ['DAS do MEI',75.9,20,'I','pj','Impostos','receipt'],
    ['Cinema',96,27,'C','casa','Outros','tag']
  ];

  function monthEntries(y,m,back){
    var k=key(y,m), cur=(back===0), list=[];
    var wave=1+0.07*Math.sin((y*12+m)*1.7)+0.03*Math.cos((y*12+m)*0.9);
    function paidFor(day,name){
      if(!cur)return true;
      if(name==='Cartão do Léo'||name==='Energia elétrica')return false; // duas contas em aberto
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
    if(n>=1&&n<=10)list.push({id:id(),name:'Curso de inglês ('+n+'/10)',kind:'out',amount:297,day:20,owner:'M',group:'casa',cat:'Educação',icon:'book',
      paid:paidFor(20,''),method:'Cartão da Ana',repeat:'parcelado',fixo:false,parcel:{n:n,total:10}});
    // extras que aparecem em alguns meses
    if(back%2===0)list.push({id:id(),name:'Roupas',kind:'out',amount:money(260*wave),day:26,owner:'I',group:'casa',cat:'Compras',icon:'bag',paid:paidFor(26,''),method:'',repeat:'none',fixo:false,parcel:null});
    if(back!==1)list.push({id:id(),name:'Freela de design',kind:'in',amount:back===0?1200:900,day:25,owner:'I',group:'in',cat:'Renda',icon:'wallet',paid:paidFor(25,''),method:'',repeat:'none',fixo:false,parcel:null});
    if(back===2)list.push({id:id(),name:'Presente de aniversário',kind:'out',amount:180,day:13,owner:'C',group:'casa',cat:'Outros',icon:'tag',paid:true,method:'',repeat:'none',fixo:false,parcel:null});
    return {k:k,list:list};
  }

  window.orcDemoStore=function(){
    var entries={};
    for(var b=5;b>=0;b--){var at=shift(Y,M,-b);var r=monthEntries(at.y,at.m,b);entries[r.k]=r.list;}
    // parcelas futuras do curso já lançadas
    for(var f=1;f<=2;f++){var at2=shift(Y,M,f);var n=4+f;
      entries[key(at2.y,at2.m)]=[{id:id(),name:'Curso de inglês ('+n+'/10)',kind:'out',amount:297,day:20,owner:'M',group:'casa',cat:'Educação',icon:'book',paid:false,method:'Cartão da Ana',repeat:'parcelado',fixo:false,parcel:{n:n,total:10}}];}
    var trip=shift(Y,M,8), pc=shift(Y,M,3);
    return {
      entries:entries,
      goals:{'Alimentação':1800,'Transporte':600,'Assinaturas':300,'Compras':400,'Cartões':2500,'Outros':350},
      objectives:[
        {id:'obj-viagem',name:'Viagem para o Nordeste',target:12000,saved:4800,monthly:900,deadline:key(trip.y,trip.m)},
        {id:'obj-apartamento',name:'Entrada do apartamento',target:60000,saved:21500,monthly:1500,deadline:''},
        {id:'obj-notebook',name:'Troca do notebook',target:6000,saved:5100,monthly:400,deadline:key(pc.y,pc.m)}
      ],
      recurring:REC.map(function(r){var o={};for(var k in r)o[k]=r[k];o.since=key(shift(Y,M,-5).y,shift(Y,M,-5).m);return o;}),
      reserve:14200
    };
  };
})();
