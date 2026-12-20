const steps=[...document.querySelectorAll('input[type=checkbox]')];
function update(){document.querySelector('#done').textContent='Проверено '+steps.filter(x=>x.checked).length+' из '+steps.length}
steps.forEach(x=>x.addEventListener('change',update)); update();
document.querySelector('#print').onclick=()=>window.print();
