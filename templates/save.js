document.querySelector('#save').onclick = () => {
  const value = document.querySelector('#doc').value;
  document.querySelector('[role=status]').textContent = /\[[^\]]+\]/.test(value) ? 'В тексте остались подсказки. Проверьте их перед подачей.' : 'Проверьте реквизиты, приложения и подпись.';
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([value], {type:'text/plain;charset=utf-8'}));
  link.download = document.querySelector('h1').textContent + '.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
};
