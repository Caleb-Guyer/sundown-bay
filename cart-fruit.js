/* Beto sells three oranges. The bag travels with its buyer and each house keeps its own bowl. */
(() => {
  "use strict";
  const price=6,capacity=3;
  const count=n=>Number.isInteger(n)?Math.max(0,Math.min(n,capacity)):0;
  function read(raw){
    return {bags:{guest:count(raw?.bags?.guest),frankie:count(raw?.bags?.frankie)},
      bowls:{flats:count(raw?.bowls?.flats),cottage:count(raw?.bowls?.cottage)}};
  }
  function buy(save,lead){
    const bags=save.civic.fruit.bags;
    if(bags[lead]!==0||save.wallet<price)return false;
    bags[lead]=capacity;save.wallet-=price;return true;
  }
  function unpack(fruit,lead,place){
    const n=Math.min(fruit.bags[lead],capacity-fruit.bowls[place]);
    if(!n)return 0;
    fruit.bags[lead]-=n;fruit.bowls[place]+=n;return n;
  }
  function eat(stock,id){
    if(!(stock[id]>0))return false;
    stock[id]--;return true;
  }
  const colors=["#db7e28","#f0a33e","#dc892e"],spots=[[-.101,-.048],[.098,-.039],[.008,.105]];
  function orange(g,x,y,z,i){
    g.cyl(x,y,z,.076,.084,.092,7,colors[i]);g.cyl(x,y+.059,z,.045,.075,.031,7,colors[i]);
    g.box(x+.014,y+.080,z,.037,.013,.021,"#567247");
  }
  function counterWorld(view,model,r){
    const n=count(r.fruitCount),key="home/orange-bowl/"+n,p=BayHomeRooms.fruit(r.place).counter;
    model(key,g=>{
      g.cyl(0,.067,0,.228,.126,.111,10,"#378684");g.cyl(0,.124,0,.220,.214,.012,10,"#9abdb1");
      for(let i=0;i<n;i++)orange(g,spots[i][0],.178,spots[i][1],i);
    });
    view.draw(key,p.x,p.y,p.z,0);
  }
  function counterMap(c,r){
    const p=BayHomeRooms.fruit(r.place).counter;c.save();c.translate(.5+p.x*.2,.5+p.z*.2);c.scale(.2,.2);
    c.fillStyle="#438481";c.beginPath();c.arc(0,0,.26,0,Math.PI*2);c.fill();
    for(let i=0;i<count(r.fruitCount);i++){c.fillStyle=colors[i];c.beginPath();c.arc(...spots[i],.09,0,Math.PI*2);c.fill();}
    c.restore();
  }
  function carry(list,model,hero,motion){
    const key="cart/orange-sack";model(key,g=>{
      g.box(0,.12,0,.23,.24,.16,"#bb8653");g.box(0,.252,0,.22,.02,.15,"#966746");
      orange(g,.038,.256,0,1);
      for(const x of [-.082,.082])g.box(x,.307,0,.022,.11,.021,"#b08c60");
      g.box(0,.362,0,.183,.016,.021,"#b08c60");
    });
    const grip=BayDriving.world(hero,-.31,.025);list.push([key,grip.x,hero.y+motion.lift+.50,grip.z,hero.yaw]);
  }
  function carryMap(c,x,y,s,yaw){
    c.save();c.translate(x,y);c.rotate(yaw);c.scale(s,s);
    c.fillStyle="#b98b5f";c.fillRect(-.54,-.13,.26,.32);c.fillStyle=colors[1];c.fillRect(-.49,-.13,.13,.10);c.restore();
  }
  window.BayCartFruit={read,buy,unpack,eat,price,capacity,counterWorld,counterMap,carry,carryMap};
})();
