'use strict';
const examples = {"reconciliation": {"debt": "10000", "entries": "2024-01-10;списание;7000;ОП-1\n2024-01-10;списание;7000;ОП-2\n2024-01-12;возврат;1000;ОП-3"}, "balance": {"principal": "10000", "opening": "2024-01-01", "asOf": "2024-02-01", "payments": "2024-01-05;3000;П-1\n2024-01-25;2500;П-2"}, "interest": {"principal": "10000", "from": "2023-12-31", "to": "2024-01-02", "rates": "2023-12-31;2024-01-01;10\n2024-01-02;2024-01-02;12", "source": "Синтетический учебный пример, ставки вымышлены", "checkedOn": "2026-12-20"}};
const form = document.querySelector('form');
const result = document.getElementById('result');
const status = document.getElementById('status');
function clearResult() { result.hidden = true; result.textContent = ''; status.textContent = ''; }
form.addEventListener('input', clearResult);
form.addEventListener('reset', clearResult);
form.addEventListener('submit', event => {
  event.preventDefault(); clearResult();
  try {
    const data = Object.fromEntries(new FormData(form));
    const output = LegalCalculators[form.dataset.calculator](data);
    result.textContent = formatResult(output);
    result.hidden = false;
    status.textContent = 'Готово. Денежные суммы указаны в рублях.';
  } catch (error) { status.textContent = 'Расчёт не выполнен: ' + error.message; }
});
document.getElementById('example').addEventListener('click', () => {
  clearResult();
  Object.entries(examples[form.dataset.calculator]).forEach(([key, value]) => { form.elements[key].value = value; });
  status.textContent = 'Загружен вымышленный пример. Для процентов ставки учебные.';
});

function formatResult(o) {
  const rub = x => x.replace('.', ',') + ' ₽';
  if ('charged' in o) return [
    'Списано: ' + rub(o.charged), 'Возвращено: ' + rub(o.refunded),
    'Итого удержано: ' + rub(o.net), 'Превышение: ' + rub(o.excess),
    'Остаток: ' + rub(o.remaining),
    o.possibleRepeats.length ? 'Проверьте совпадения: ' + o.possibleRepeats.map(ids=>ids.join(', ')).join(' / ') : 'Совпадений по сумме и дате нет.'
  ].join('\n');
  if ('paid' in o) return ['Остаток основного долга: ' + rub(o.balance),
    'Зачтено: ' + rub(o.paid), 'Сверх суммы долга: ' + rub(o.excess),
    ...o.payments.map(p=>p.date + ' · ' + p.id + ' · остаток ' + rub(p.balance))].join('\n');
  return ['Проценты: ' + rub(o.interest), 'Дней: ' + o.days,
    ...o.segments.map(p=>p.from+' — '+p.to+' · '+p.annualRate+'% · '+rub(p.interest)),
    o.rounding, 'Источник: '+o.source+' · '+o.checkedOn].join('\n');
}
