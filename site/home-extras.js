// The examples are editable drafts. Changing the field cancels any previous search.
(()=>{
 const search=document.getElementById('service-search');
 for(const button of document.querySelectorAll('#search-help [data-prompt]')){
  button.addEventListener('click',()=>{
   search.value=button.textContent.replace(/^“|”$/g,'');
   search.dispatchEvent(new Event('input',{bubbles:true}));
   search.focus();
   search.setSelectionRange(search.value.length,search.value.length);
  });
 }
})();
