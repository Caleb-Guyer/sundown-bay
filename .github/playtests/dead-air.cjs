const assert = require("node:assert/strict");

module.exports = async function checkDeadAir({js, key, tap, verify, boot, quiet, snap, data, mode}) {
  const nia = {x:7.1, z:65.05, yaw:0};
  const lead = mode === "street" ? "guest" : "frankie";
  const crew = await js(`(() => {
    const unit = new BaySecondUnit.Unit();
    unit.met = true;
    unit.lead = ${JSON.stringify(lead)};
    unit.remember(${JSON.stringify(nia)}, null);
    unit.save();
    return localStorage.getItem(BaySecondUnit.key);
  })()`);
  const seed = `{
    const save = ${data};
    save.wallet = 260;
    save.paid = 3;
    localStorage.setItem("sundownBay.v1", JSON.stringify(save));
    localStorage.setItem("sundownBay.secondUnit.v1", ${JSON.stringify(crew)});
  }`;
  const objective = "document.querySelector('#objective')";
  const onJob = "(!"+objective+".hidden && document.querySelector('#objectiveTag').textContent==='Dead Air')";
  const atPier = onJob+" && /DJ/i.test(document.querySelector('#objectiveText').textContent) && /pier/i.test(q.radar?.target?.name||'')";
  const ledger = `[(${data}).wallet, (${data}).paid]`;
  await boot(seed);
  await verify("q.h && !document.querySelector('#context').hidden && /Nia.*master tape/i.test(document.querySelector('#context').textContent)");
  assert.equal(await js("document.querySelector('#world').hidden"), mode === "overhead");
  await tap("KeyF");
  await verify(atPier);
  assert.deepEqual(await js(ledger), [260, 3]);

  // Reload the save the player just made by accepting the tape at Cine Luna.
  await boot();
  await verify("q.h && "+atPier);
  assert.deepEqual(await js(ledger), [260, 3]);
  await tap("KeyJ");
  await verify("!!document.querySelector('#map-jobs')");
  await js("if(document.querySelector('.atlas-job-cards').hidden)document.querySelector('#map-jobs').click()");
  await verify("!document.querySelector('.atlas-job-cards').hidden && document.querySelector('.pause-current h3')?.textContent==='Dead Air' && /pier/i.test(document.querySelector('.pause-current p')?.textContent||'')");
  await snap("dead-air-on-delivery");
  await tap("Escape");
  await verify("document.querySelector('#panel').hidden");

  // Skip the cross-city travel and walk the last metres using the normal movement key.
  await js(`{
    const yaw = q.radar.cameraYaw, pier = q.radar.target;
    const x = pier.x + 1.1 - Math.sin(yaw)*5.1, z = pier.z - Math.cos(yaw)*5.1;
    Object.assign(q.h, {x, z, y:q.ground(x,z), yaw});
  }`);
  await verify(atPier);
  assert.deepEqual(await js(ledger), [260, 3]);
  await key("keyDown", "KeyW");
  try {
    await verify(data+".wallet===445 && "+data+".paid===4");
  } finally {
    await key("keyUp", "KeyW");
  }
  await verify("!("+onJob+")");
  await snap("dead-air-delivered");
  await boot();
  await verify("q.h && q.radar && !("+onJob+")");
  assert.deepEqual(await js(ledger), [445, 4]);
  await tap("KeyJ");
  await verify("!!document.querySelector('.pause-shell') && !document.querySelector('.pause-current')");
  assert.equal(await js("!!document.pointerLockElement"), false);
  await quiet();
  console.log("PASS",mode,"collected Nia’s tape with F, kept the pier route through reload, walked to the DJ and received $185 once. The job stayed clear on reload. Zero audio starts or pointer requests.");
};
