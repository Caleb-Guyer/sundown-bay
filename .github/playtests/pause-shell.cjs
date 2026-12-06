const assert = require("node:assert/strict");

// Run with the ward paused. Compare against the actual layout at each viewport
// so text wrapping and a second row of tabs on a smaller display are allowed.
module.exports = async function checkPauseShell({js, tap, send, verify, snap}) {
  const select = async id => {
    await js(`document.getElementById(${JSON.stringify("pause-tab-" + id)}).click()`);
    await verify(`document.querySelector('.pause-shell').dataset.tab === ${JSON.stringify(id)}`);
  };
  const readLayout = () => js(`(() => {
    const panel = document.querySelector('.city-menu');
    const elements = ['.panel-head', '.panel-head h2', '.pause-stats', '.resume-game',
      '.pause-tabs', '#pause-view', ...Array.from(panel.querySelectorAll('.pause-tabs [role=tab]'), n => '#' + n.id)];
    return Object.fromEntries(elements.map(selector => {
      const element = panel.querySelector(selector), style = getComputedStyle(element);
      const {x, y, width, height} = element.getBoundingClientRect();
      return [selector, {x, y, width, height, font: style.fontFamily, size: style.fontSize}];
    }));
  })()`);
  const viewport = (width, height) => send("Emulation.setDeviceMetricsOverride",
    {width, height, deviceScaleFactor: 1, mobile: false});
  for (const [width, height] of [[1024, 576], [390, 740]]) {
    await viewport(width, height);
    await select("pause");
    const base = await readLayout();
    for (const [name, rect] of Object.entries(base)) {
      assert(rect.width > 0 && rect.height > 0 && rect.x >= -1 && rect.y >= -1 &&
        rect.x + rect.width <= width + 1 && rect.y + rect.height <= height + 1,
        `${name} outside ${width} × ${height}: ${JSON.stringify(rect)}`);
    }
    await js("window.wardTabList = document.querySelector('.pause-tabs')");
    const ids = await js("Array.from(wardTabList.querySelectorAll('[role=tab]'), n => n.id.replace('pause-tab-', ''))");
    assert.deepEqual(ids, ["pause", "map", "jobs", "story", "motors", "multiplayer", "achievements", "settings"]);
    for (const id of ids.slice(1)) {
      if (id === "map" || id === "jobs") await tap(id === "map" ? "KeyM" : "KeyJ");
      else await select(id);
      await verify(`document.getElementById('pause-view').getAttribute('aria-labelledby') === 'pause-tab-${id}'
        && document.querySelector('.pause-tabs [aria-selected=true]')?.id === 'pause-tab-${id}'`);
      assert(await js("wardTabList === document.querySelector('.pause-tabs')"), `New navigation on ${id}`);
      const layout = await readLayout();
      for (const [name, rect] of Object.entries(base)) {
        for (const axis of ["x", "y", "width", "height"]) {
          assert(Math.abs(rect[axis] - layout[name][axis]) < 1.5,
            `${id} at ${width} × ${height}: ${name} ${axis} changed from ${rect[axis]} to ${layout[name][axis]}`);
        }
        assert.equal(layout[name].font, rect.font, `Typeface changed on ${name}`);
        assert.equal(layout[name].size, rect.size, `Type size changed on ${name}`);
      }
      if (width === 1024 && id === "map") await snap("ward-map-tabs");
      if (width === 390 && id === "motors") await snap("ward-motor-tabs-narrow");
    }
  }
  await viewport(1024, 576);
  await select("pause");
};
