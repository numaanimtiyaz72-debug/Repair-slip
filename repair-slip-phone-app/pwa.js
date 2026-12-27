if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').catch(function(){})}
if(navigator.storage&&navigator.storage.persist){navigator.storage.persist().catch(function(){})}
if(!window.showSaveFilePicker){document.querySelectorAll('#pgSet h3').forEach(function(h){
 if(/Data file|Automatic daily/.test(h.textContent)){var e=h;while(e&&(e===h||e.tagName!=='H3')){e.style.display='none';e=e.nextElementSibling}}})}
