const { test } = require('node:test');
const assert = require('node:assert/strict');
const { reconciliation, balance, interest, day } = require('../src/calculators.js');
const calc = overrides => interest({ principal:'10000', from:'2024-01-01', to:'2024-12-31', rates:'2024-01-01;2024-12-31;10', source:'Синтетический тест', checkedOn:'2026-12-20', ...overrides });
test('полный високосный год даёт ровно 10%', () => assert.equal(calc({}).interest, '1000.00'));
test('полный обычный год', () => assert.equal(calc({from:'2023-01-01',to:'2023-12-31',rates:'2023-01-01;2023-12-31;10'}).interest,'1000.00'));
test('граница года разделяется: 1/365 + 2/366', () => { const r=calc({from:'2023-12-31',to:'2024-01-02',rates:'2023-12-31;2024-01-02;10'}); assert.equal(r.interest,'8.20'); assert.deepEqual(r.segments.map(x=>[x.days,x.daysInYear]),[[1,365],[2,366]]); });
test('смена ставки и включение обеих границ', () => { const r=calc({from:'2024-01-01',to:'2024-01-02',rates:'2024-01-01;2024-01-01;10\n2024-01-02;2024-01-02;20'}); assert.equal(r.days,2); assert.equal(r.interest,'8.20'); });
test('один день и нулевая ставка', () => { assert.equal(calc({to:'2024-01-01',rates:'2024-01-01;2024-01-01;0'}).interest,'0.00'); });
test('пробелы, наложения, отсутствие ставки, обратный период, ранняя дата, нет источника', () => {
 for (const o of [{rates:''},{rates:'2024-01-02;2024-12-31;10'},{rates:'2024-01-01;2024-01-02;10\n2024-01-02;2024-12-31;20'},{from:'2025-01-01'},{from:'2016-07-31'},{source:''},{checkedOn:'2024-02-30'}]) assert.throws(()=>calc(o));
});
test('невалидные даты и суммы, длинные значения',()=>{
 for(const d of ['2023-02-29','2024-02-30','2024-13-01','2024-1-01','2101-01-01']) assert.throws(()=>day(d));
 for(const principal of ['-1','1e3','1.001','NaN','9999999999999','0']) assert.throws(()=>calc({principal}));
 assert.equal(calc({principal:'0,01'}).interest,'0.00');
});
test('сверка: переплата с возвратом и кандидаты на повтор',()=>{
 const r=reconciliation({debt:'100',entries:'2024-01-01;списание;60;а\n2024-01-01;списание;60;б\n2024-01-02;возврат;5;в'});
 assert.equal(r.net,'115.00'); assert.equal(r.excess,'15.00'); assert.deepEqual(r.possibleRepeats,[['а','б']]);
});
test('повтор записи и неполные возвраты не подсчитываются',()=>{
 for(const entries of ['', '2024-01-01;списание;10;а\n2024-01-02;списание;10;а','2024-01-01;возврат;10;б','2024-01-01;арест;10;а']) assert.throws(()=>reconciliation({debt:'100',entries}));
});
test('частичные оплаты сортируются и сохраняют копейки',()=>{
 const r=balance({principal:'100.10',opening:'2024-01-01',asOf:'2024-02-01',payments:'2024-01-20;40.05;б\n2024-01-02;60.05;а'});
 assert.equal(r.balance,'0.00'); assert.equal(r.paid,'100.10'); assert.equal(r.payments[0].balance,'40.05');
});
test('отдельно показывается переплата, пустой список допустим',()=>{
 const data={principal:'100',opening:'2024-01-01',asOf:'2024-02-01'};
 assert.equal(balance({...data,payments:''}).balance,'100.00');
 assert.equal(balance({...data,payments:'2024-01-01;110;а'}).excess,'10.00');
 for(const payments of ['2023-01-01;10;а','2024-03-01;10;а','2024-01-01;10;а\n2024-01-02;10;а']) assert.throws(()=>balance({...data,payments}));
});
