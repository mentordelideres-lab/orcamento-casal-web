/* ============================================================
   Orçamento — demonstração "Filhos" (app.html?demo=filhos)
   Visão da criança (Lívia, 12). A mesada vem de TAREFAS: o responsável
   marca o que foi cumprido e isso vira o valor da mesada.
   Tela só de leitura pra criança; o responsável é quem marca.
   Tudo é fictício; nada vai para a API.
   ============================================================ */
(function(){
  'use strict';
  function pad(n){return String(n).padStart(2,'0');}
  function key(y,m){return y+'-'+pad(m);}
  function shift(y,m,d){var i=y*12+(m-1)+d;return {y:Math.floor(i/12),m:i%12+1};}

  var now=new Date(), Y=now.getFullYear(), M=now.getMonth()+1;

  window.orcDemoStore=function(){
    var bike=shift(Y,M,5), fone=shift(Y,M,4);
    return {
      entries:{},            // mantém o restante do app satisfeito
      goals:{},
      objectives:[
        {id:'obj-bike',name:'Bicicleta nova',target:900,saved:540,monthly:80,deadline:key(bike.y,bike.m)},
        {id:'obj-fone',name:'Fone de ouvido',target:350,saved:120,monthly:40,deadline:key(fone.y,fone.m)}
      ],
      recurring:[],
      reserve:660,
      // dados específicos da visão dos filhos
      kid:{
        earnedBase:150,   // já conquistado nas semanas anteriores do mês
        presentes:50,     // presente da vovó neste mês
        guardado:60,      // quanto foi pro cofrinho no mês
        week:[
          {id:'t1',name:'Arrumar a cama',value:2,icon:'home',done:true},
          {id:'t2',name:'Fazer a lição',value:5,icon:'book',done:true},
          {id:'t3',name:'Ajudar na louça',value:3,icon:'heart',done:true},
          {id:'t4',name:'Passear com a Mel',value:4,icon:'target',done:false},
          {id:'t5',name:'Organizar o quarto',value:4,icon:'bag',done:false},
          {id:'t6',name:'Ler 20 minutinhos',value:3,icon:'book',done:true}
        ],
        spent:[
          {name:'Sorveteria',day:21,amount:20.42,icon:'cart'},
          {name:'Lanche extra',day:18,amount:14.05,icon:'cart'},
          {name:'Cinema com as amigas',day:15,amount:43.76,icon:'tag'},
          {name:'App de joguinhos',day:9,amount:17.95,icon:'wifi'},
          {name:'Figurinhas',day:7,amount:19.07,icon:'bag'}
        ]
      }
    };
  };
})();
