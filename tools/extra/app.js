'use strict';
const form=document.getElementById('calculator'),output=document.getElementById('result');
form.addEventListener('submit',e=>{e.preventDefault();try{const inputs={};for(const field of form.querySelectorAll('[name]'))inputs[field.name]=field.value;output.textContent=CenturionExtra.calculate(form.dataset.kind,inputs).map(([label,value])=>label+' — '+value).join('\n')}catch(error){output.textContent=error.message}});
document.getElementById('example').addEventListener('click',()=>{for(const field of form.querySelectorAll('[data-example]'))field.value=field.dataset.example;form.requestSubmit()});
