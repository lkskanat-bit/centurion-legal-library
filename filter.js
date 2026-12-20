const field=document.getElementById('find'), results=[...document.querySelectorAll('article li')];
function norm(s){return s.toLowerCase().replace(/ё/g,'е')}
function filter(){
 const words=norm(field.value).trim().split(/\s+/);let count=0;
 for(const row of results){row.hidden=!words.every(w=>norm(row.textContent).includes(w));if(!row.hidden)count++}
 for(const group of document.querySelectorAll('article section'))group.hidden=!group.querySelector('li:not([hidden])');
 document.getElementById('count').textContent='Найдено '+count+' из '+results.length;
}
field.addEventListener('input',filter);filter();
