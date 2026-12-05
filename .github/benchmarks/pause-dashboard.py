"""Keep the frozen HUD behind the ordinary Pause menu for one paired run."""
from pathlib import Path

source = Path("game.js")
code = source.read_text(encoding="utf-8")
open_menu = 'sound.pause(true);$("hud").hidden=true;$("shade").hidden=false;'
close_menu = '$("shade").hidden=true;$("hud").hidden=!play;'
assert code.count(open_menu) == code.count(close_menu) == 1
source.write_text(code.replace(open_menu, 'sound.pause(true);$("hud").inert=true;$("hud").hidden=!(play&&next==="pause");$("shade").hidden=false;')
                    .replace(close_menu, close_menu + '$("hud").inert=false;'), encoding="utf-8")
