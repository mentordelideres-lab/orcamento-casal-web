/* ============================================================
   Orçamento — demonstração "Filhos" (app.html?demo=filhos)
   Visão só de leitura de uma criança: Lívia, 12 anos.
   Ela vê a própria mesada e seus objetivos — nada dos pais.
   Tudo é fictício e gerado a partir de hoje; nada vai para a API.
   ============================================================ */
(function(){
  'use strict';
  function pad(n){return String(n).padStart(2,'0');}
  function key(y,m){return y+'-'+pad(m);}
  function shift(y,m,d){var i=y*12+(m-1)+d;return {y:Math.floor(i/12),m:i%12+1};}
  function money(v){return Math.round(v*100)/100;}

  var now=new Date(), Y=now.getFullYear(), M=now.getMonth()+1, D=now.getDate();
  var seq=0; function id(){seq++;return 'kid'+seq.toString(36);}

  // tudo é da Lívia (owner 'M' no app)
  var GASTOS=[
    ['Lanche da escola',12,4,'Alimentação','cart'],
    ['Lanche da escola',14,11,'Alimentação','cart'],
    ['Lanche da escola',13,18,'Alimentação','cart'],
    ['Figurinhas',18,7,'Compras','bag'],
    ['Cinema com as amigas',48,15,'Outros','tag'],
    ['Sorveteria',22,21,'Alimentação','cart'],
    ['App de joguinhos',19.9,9,'Assinaturas','wifi']
  ];

  function monthEntries(y,m,back){
    var cur=(back===0), list=[];
    function paid(day){return cur?day<D:true;}
    // mesada
    list.push({id:id(),recId:'mesada',name:'Mesada',kind:'in',amount:220,day:5,owner:'M',group:'in',cat:'Mesada',icon:'wallet',paid:paid(5),method:'',repeat:'fixo',fixo:true,parcel:null});
    // presente da vovó em alguns meses
    if(back%2===0)list.push({id:id(),name:'Presente da vovó',kind:'in',amount:50,day:12,owner:'M',group:'in',cat:'Presente',icon:'wallet',paid:paid(12),method:'',repeat:'none',fixo:false,parcel:null});
    // gastinhos
    GASTOS.forEach(function(g){var jitter=1+0.1*Math.sin((y*12+m)+g[2]);
      list.push({id:id(),name:g[0],kind:'out',amount:money(g[1]*jitter),day:g[2],owner:'M',group:'casa',cat:g[3],icon:g[4],paid:paid(g[2]),method:'',repeat:'none',fixo:false,parcel:null});});
    // guardou no cofrinho (sai da mesada e vira objetivo)
    list.push({id:id(),name:'Guardei no cofrinho',kind:'out',amount:120,day:6,owner:'M',group:'casa',cat:'Cofrinho',icon:'target',paid:paid(6),method:'',repeat:'fixo',fixo:true,parcel:null});
    return {k:key(y,m),list:list};
  }

  window.orcDemoStore=function(){
    var entries={};
    for(var b=3;b>=0;b--){var at=shift(Y,M,-b);var r=monthEntries(at.y,at.m,b);entries[r.k]=r.list;}
    var bike=shift(Y,M,5), fone=shift(Y,M,4);
    return {
      entries:entries,
      goals:{},
      objectives:[
        {id:'obj-bike',name:'Bicicleta nova',target:900,saved:540,monthly:80,deadline:key(bike.y,bike.m)},
        {id:'obj-fone',name:'Fone de ouvido',target:350,saved:120,monthly:40,deadline:key(fone.y,fone.m)}
      ],
      recurring:[],
      reserve:660
    };
  };
})();
