module.exports=async function openDirectory(js,tap){
  await tap("KeyJ");
  await js("document.querySelector('#pause-tab-jobs').click()");
  await js("document.querySelector('[data-journal=directory]').click()");
};
