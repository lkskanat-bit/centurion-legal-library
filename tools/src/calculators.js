(function (root) {
  'use strict';
  const DAY = 86400000;
  function fail(message) { throw new Error(message); }
  function decimal(value, label, allowZero = true) {
    const s = String(value).trim().replace(',', '.');
    if (!/^\d{1,12}(\.\d{1,2})?$/.test(s)) fail(label + ': введите число до 12 цифр и не более двух знаков после запятой');
    const [whole, fraction = ''] = s.split('.');
    const n = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
    if (!allowZero && n === 0n) fail(label + ': сумма должна быть больше нуля');
    return n;
  }
  function money(n) { return `${n < 0n ? '-' : ''}${(n < 0n ? -n : n) / 100n}.${String((n < 0n ? -n : n) % 100n).padStart(2, '0')}`; }
  function day(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || s < '1900-01-01' || s > '2100-12-31') fail('Дата: нужен формат ГГГГ-ММ-ДД, годы 1900–2100');
    const t = Date.parse(s + 'T00:00:00Z');
    if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== s) fail('Несуществующая дата: ' + s);
    return t / DAY;
  }
  function iso(d) { return new Date(d * DAY).toISOString().slice(0, 10); }
  function rows(text, count) {
    if (typeof text !== 'string' || text.length > 200000) fail('Слишком много данных');
    if (!text.trim()) return [];
    return text.trim().split(/\r?\n/).map((line, i) => {
      const fields = line.split(';').map(x => x.trim());
      if (fields.length !== count || fields.some(x => !x)) fail(`Строка ${i + 1}: нужны ${count} непустых поля через ;`);
      return fields;
    });
  }
  function reconciliation({ debt, entries }) {
    const target = decimal(debt, 'Обязательство', false), ids = new Set(), groups = new Map();
    let charges = 0n, refunds = 0n;
    const ledger = rows(entries, 4).map(([date, type, amount, id]) => {
      day(date);
      if (!['списание', 'возврат'].includes(type)) fail('Вид операции: списание или возврат');
      if (ids.has(id)) fail('Повтор идентификатора операции: ' + id);
      ids.add(id);
      const n = decimal(amount, 'Операция', false);
      if (type === 'списание') { charges += n; const key = date + ':' + n; groups.set(key, [...(groups.get(key) || []), id]); }
      else refunds += n;
      return { date, type, amount: money(n), id };
    });
    if (!ledger.length) fail('Введите хотя бы одну подтверждённую операцию');
    if (refunds > charges) fail('Возврат больше списаний: проверьте полноту выбранного периода');
    const net = charges - refunds;
    return { obligation: money(target), charged: money(charges), refunded: money(refunds), net: money(net), excess: money(net > target ? net - target : 0n), remaining: money(net < target ? target - net : 0n), possibleRepeats: [...groups.values()].filter(x => x.length > 1), ledger };
  }
  function balance({ principal, opening, asOf, payments }) {
    const start = day(opening), end = day(asOf);
    if (end < start) fail('Дата сверки раньше начальной даты');
    let left = decimal(principal, 'Основной долг', false), paid = 0n;
    const ids = new Set();
    const ledger = rows(payments, 3).map(([date, amount, id]) => {
      const d = day(date);
      if (d < start || d > end) fail('Платёж вне периода сверки: ' + date);
      if (ids.has(id)) fail('Повтор идентификатора платежа: ' + id);
      ids.add(id);
      return { date, amount: decimal(amount, 'Платёж', false), id };
    }).sort((a, b) => a.date.localeCompare(b.date));
    return { asOf, principal: money(left), payments: ledger.map(row => {
      paid += row.amount; left -= row.amount;
      return { date: row.date, id: row.id, amount: money(row.amount), balance: money(left > 0n ? left : 0n), excess: money(left < 0n ? -left : 0n) };
    }), paid: money(paid), balance: money(left > 0n ? left : 0n), excess: money(left < 0n ? -left : 0n) };
  }
  function interest({ principal, from, to, rates, source, checkedOn }) {
    if (!String(source || '').trim()) fail('Укажите источник ставок');
    day(checkedOn);
    const start = day(from), end = day(to), p = decimal(principal, 'Основной долг', false);
    if (from < '2016-08-01') fail('Поддерживаются только периоды с 01.08.2016');
    if (end < start) fail('Конец периода раньше начала');
    const ranges = rows(rates, 3).map(([a, b, rate]) => ({ a: day(a), b: day(b), rate: decimal(rate, 'Ставка') })).sort((a, b) => a.a - b.a);
    if (!ranges.length) fail('Введите все периоды ставок');
    let expected = start;
    const segments = [];
    // Общий знаменатель для годов 365 и 366: округление только итоговой суммы.
    const denominator = 10000n * 365n * 366n;
    let numerator = 0n;
    for (const r of ranges) {
      if (r.a !== expected || r.b < r.a || r.b > end) fail('Периоды ставок должны покрывать расчёт без пропусков, перекрытий и выхода за границы');
      let a = r.a;
      while (a <= r.b) {
        const year = new Date(a * DAY).getUTCFullYear();
        const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
        const daysInYear = leap ? 366 : 365;
        const b = Math.min(r.b, day(`${year}-12-31`));
        const days = b - a + 1;
        const part = p * r.rate * BigInt(days) * (leap ? 365n : 366n);
        numerator += part;
        segments.push({ from: iso(a), to: iso(b), days, daysInYear, annualRate: money(r.rate), interest: money((part + denominator / 2n) / denominator) });
        a = b + 1;
      }
      expected = r.b + 1;
    }
    if (expected !== end + 1) fail('Ставки не покрывают весь период');
    return { principal: money(p), from, to, days: end - start + 1, source: source.trim(), checkedOn, interest: money((numerator + denominator / 2n) / denominator), segments, rounding: 'Итог округлён один раз до копеек; округлённые строки могут не суммироваться в итог.' };
  }
  const api = { reconciliation, balance, interest, money, day };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LegalCalculators = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
