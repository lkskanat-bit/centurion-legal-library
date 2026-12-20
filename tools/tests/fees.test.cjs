const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync(__dirname+'/../court-fees.html','utf8').split('<script>')[1].split('const $=')[0];
const {calculate,kinds,combined}=Function(src+';return {calculate,kinds,combined}')();
const fee=(c,n,k='claim',b=false)=>calculate(c,k,0,String(n),b).value;
test('ГПК · границы и потолок',()=>{
 for(const [x,y] of [[1,4000],[100000,4000],[300000,10000],[500000,15000],[1000000,25000],[3000000,45000],[8000000,80000],[24000000,136000],[50000000,214000],[100000000,314000],[500000000,900000]])assert.equal(fee(0,x),BigInt(y)*100n);
});
test('АПК · границы и потолок',()=>{
 for(const [x,y] of [[1,10000],[100000,10000],[1000000,55000],[10000000,325000],[50000000,725000],[2000000000,10000000]])assert.equal(fee(1,x),BigInt(y)*100n);
});
test('Приказы · минимумы, деление до округления, пределы',()=>{
 for(const [c,x,y] of [[0,1,2000],[0,500000,7500],[1,100000,8000],[1,220000,8000],[1,750000,21250]])assert.equal(fee(c,x,'order'),BigInt(y)*100n);
 assert.equal(fee(0,'100000,34','order'),200001n);
 for(const c of [0,1])assert.throws(()=>fee(c,c?'750000.01':'500000.01','order'));
});
test('Льгота и округление',()=>{
 assert.equal(fee(0,'350 000,50'),1125001n);
 for(const [x,y] of [[500000,0],[1000000,0],[1500000,5000],[500000000,875000]])assert.equal(fee(0,x,'claim',true),BigInt(y)*100n);
});
test('Фиксированные ставки',()=>{
 for(const [c,k,x,y] of [[0,'appeal',3000,15000],[1,'appeal',10000,30000],[1,'debtor',0,0],[1,'creditor',10000,100000],[0,'divorce',5000,5000],[1,'supreme',30000,80000],[0,'non',3000,20000]])for(let p=0;p<2;p++)assert.equal(calculate(c,k,p,'',false).value,BigInt(p?y:x)*100n)
});
test('Некорректный ввод',()=>{for(const n of ['','0','-1','1.111','1e9','25 00','100 руб.'])assert.throws(()=>fee(0,n))});
const person={},org={org:true},free={free:true};
const req=(price,...ids)=>({kind:price?'claim':'non',price:String(price),ids});
function verify(c,people,claims,expected){
 const r=combined(c,people,claims);
 assert.equal(r.value,BigInt(expected)*100n);
 return r.detail.replace(/[\u00a0\u202f]/g,' ');
}
test('Общий иск и личные требования, смешанные статусы',()=>{
 const d=verify(0,[person,org],[req(1000000,0,1),req(0,0,1),req(0,0)],39500);
 assert.match(d,/№1 — 17 000 ₽/);assert.match(d,/№2 — 22 500 ₽/);
 verify(1,[person,org],[req(0,0,1)],32500);
});
test('Самостоятельные цены в ГПК, сумма в АПК, разные составы',()=>{
 const q=[req(100000,0),req(100000,0)];
 verify(0,[person],q,8000);verify(1,[person],q,15000);
 verify(1,[person,org],[...q,req(100000,1)],25000);
 verify(1,[person,org],[req(100000,0,1),req(100000,0,1),req(0,1)],65000);
});
test('Доля освобождённого не переносится',()=>{
 verify(0,[free,org],[req(0,0,1)],10000);
 verify(1,[free,free],[req(200000,0,1)],0);
 verify(0,[free,person],[req(500000,0,1),req(0,1)],10500);
});
test('Распределение копеек',()=>{
 const d=verify(0,[person,person,person],[req(100000,0,1,2)],4000);
 assert.match(d,/1 333,34 ₽/);assert.match(d,/1 333,33 ₽/);
});
test('Незаполненные связи и нулевая цена',()=>{
 assert.throws(()=>combined(0,[person],[req(0)]),/выберите/);
 assert.throws(()=>combined(1,[person,org],[req(1,0)]),/не участвует/);
 assert.throws(()=>combined(0,[person],[req('0',0)]),/больше нуля/);
});
