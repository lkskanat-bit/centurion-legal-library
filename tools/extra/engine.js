(function(root){
'use strict';
const SCALE=1000000n;
function fixed(value,places,label='Значение'){const s=String(value??'').trim().replace(',','.');if(!new RegExp('^\\d+(?:\\.\\d{1,'+places+'})?$').test(s))throw Error(label+' — введите неотрицательное число, до '+places+' знаков после запятой');const [a,b='']=s.split('.');const n=BigInt(a)*10n**BigInt(places)+BigInt(b.padEnd(places,'0'));if(n>100000000000000000000n)throw Error('Слишком большое число');return n}
const money=x=>fixed(x,2,'Сумма');
function integer(x,max=100000){if(!/^\d+$/.test(String(x)))throw Error('Требуется целое неотрицательное число');const n=Number(x);if(!Number.isSafeInteger(n)||n>max)throw Error('Число выходит за пределы расчёта');return n}
function positive(x,max){const n=integer(x,max);if(!n)throw Error('Требуется положительное число');return n}
function round(n,d){if(d<=0n)throw Error('Делитель должен быть положительным');return (n+d/2n)/d}
function pct(base,rate){return round(base*fixed(rate,6,'Процент'),100n*SCALE)}
function day(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||Number(s.slice(0,4))<1900||Number(s.slice(0,4))>9999)throw Error('Проверьте дату');const n=Date.parse(s+'T00:00:00Z');if(!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==s)throw Error('Проверьте дату');return n/86400000}
function days(a,b){const n=day(b)-day(a)+1;if(n<1||n>36600)throw Error('Проверьте порядок дат и длину периода');return n}
const date=n=>new Date(n*86400000).toISOString().slice(0,10);
const min=(a,b)=>a<b?a:b,max=(a,b)=>a>b?a:b;
function rub(n){return (n<0n?'-':'')+((n<0n?-n:n)/100n).toString()+','+((n<0n?-n:n)%100n).toString().padStart(2,'0')+' ₽'}
function calculate(kind,v){let a,r,n,x,y,z;switch(kind){
case 'alimony': a=money(v.income);n=positive(v.children,100);const denominator=n===1?4n:n===2?3n:2n;return [['За месяц',rub(round(a,denominator))],['Доля дохода','1/'+denominator]];
case 'wage-delay':a=money(v.amount);n=days(v.start,v.end);x=round(a*fixed(v.rate,6,'Ключевая ставка')*BigInt(n),15000n*SCALE);return [['Дней',n],['Компенсация за период',rub(x)]];
case 'vacation':x=round(money(v.daily)*fixed(v.days,6,'Дни отпуска'),SCALE);return [['Начисленная компенсация до налогов',rub(x)]];
case 'consumer-goods':a=money(v.price);n=days(v.start,v.end);x=round(a*BigInt(n),100n);y=money(v.paid);return [['Дней',n],['По ставке 1% в день',rub(x)],['Предел по оплате',rub(y)],['С учётом предела',rub(min(x,y))]];
case 'consumer-work':a=money(v.price);n=days(v.start,v.end);x=round(a*3n*BigInt(n),100n);return [['Дней',n],['По ставке 3% в день',rub(x)],['Предел',rub(a)],['С учётом предела',rub(min(x,a))]];
case 'consumer-prepay':a=money(v.advance);n=days(v.start,v.end);x=round(a*BigInt(n),200n);return [['Дней',n],['По ставке 0,5% в день',rub(x)],['Предел',rub(a)],['С учётом предела',rub(min(x,a))]];
case 'ddu':a=money(v.price);n=integer(v.days,36600);x=round(a*fixed(v.rate,6,'Ставка')*BigInt(n)*BigInt(positive(v.factor,100)),100n*SCALE*BigInt(positive(v.denominator,100000)));y=String(v.cap??'').trim()===''?null:money(v.cap);return [['Дней начисления после исключений',n],['Начислено',rub(x)],['С учётом введённого предела',rub(y===null?x:min(x,y))]];
case 'gpk-days':n=positive(v.days,1000);a=day(v.event);const parse=(s)=>new Set(String(s??'').split(/[\s,;]+/).filter(Boolean).map(day));const holidays=parse(v.holidays),working=parse(v.working);for(const d of working)if(holidays.has(d))throw Error('Одна дата указана рабочей и нерабочей');let count=0;while(count<n){a++;if(a>day('9999-12-31'))throw Error('Дата вне диапазона');const weekday=new Date(a*86400000).getUTCDay();if(working.has(a)||(!holidays.has(a)&&weekday!==0&&weekday!==6))count++}return [['Последний день по введённому календарю',date(a)],['Рабочих дней срока',n]];
case 'enforcement-fee':a=money(v.base);x=max(pct(a,v.rate),money(v.minimum));y=money(v.paid);return [['Расчётный сбор',rub(x)],['Осталось по сбору',rub(max(0n,x-y))],['Переплата относительно расчёта',rub(max(0n,y-x))]];
case 'withholding':a=money(v.income);r=fixed(v.rate,6,'Процент');if(r>100n*SCALE)throw Error('Процент не может быть больше 100');x=round(a*r,100n*SCALE);y=money(v.protected);z=min(x,max(0n,a-y));return [['Лимит по введённому проценту',rub(x)],['Удержание с учётом сохранения дохода',rub(z)],['Остаток дохода',rub(a-z)]];
case 'inheritance':a=money(v.estate);n=positive(v.heirs,1000);return [['Базовая часть каждому',rub(a/BigInt(n))],['Дополнительно по 1 копейке для распределения',String(a%BigInt(n))+' наследникам'],['Число равных долей',n]];
case 'spouses':a=money(v.property);x=fixed(v.share,6,'Доля');if(x>100n*SCALE)throw Error('Доля не может быть больше 100');y=money(v.received);if(y>a)throw Error('Переданная стоимость больше всего имущества');z=round(a*x,100n*SCALE);return [['Стоимость доли первого супруга',rub(z)],['Доля первого супруга в общих долгах',rub(round(money(v.debt)*x,100n*SCALE))],[y>=z?'Первый супруг передаёт второму':'Второй супруг передаёт первому',rub(y>=z?y-z:z-y)]];
case 'osago':a=money(v.base);n=days(v.start,v.end);x=round(a*fixed(v.rate,6,'Ставка')*BigInt(n),100n*SCALE);y=min(x,money(v.cap));z=money(v.paid);return [['Дней',n],['Начислено по введённой ставке',rub(x)],['С учётом введённого предела',rub(y)],['Осталось после ранее выплаченной неустойки',rub(max(0n,y-z))]];
case 'court-costs':a=money(v.claim);if(!a)throw Error('Цена требований должна быть больше нуля');x=money(v.satisfied);if(x>a)throw Error('Удовлетворено больше заявленного');return [['Пропорциональная часть расходов истца',rub(round(money(v.costs)*x,a))]];
case 'indexation':a=money(v.amount);const indices=String(v.indices??'').split(/[\n;]+/).map(s=>s.trim()).filter(Boolean);if(!indices.length||indices.length>240)throw Error('Введите от 1 до 240 индексов, каждый с новой строки');let numerator=a,den=1n;for(const value of indices){r=fixed(value,6,'Индекс');if(!r)throw Error('Индекс должен быть больше нуля');numerator*=r;den*=100n*SCALE}x=round(numerator,den);return [['Периодов',indices.length],['Сумма после последовательного применения индексов',rub(x)],['Арифметическое изменение суммы',rub(x-a)]];
default:throw Error('Неизвестный калькулятор')}
}
const api={calculate,days,day,rub,fixed};if(typeof module==='object'&&module.exports)module.exports=api;else root.CenturionExtra=api;
})(typeof globalThis==='object'?globalThis:this);
