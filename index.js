(() => {
    document.write(`<iframe id="game" src="${location.href}" style="position:fixed;inset:0;width:100vw;height:100vh;border:0;"></iframe>`);

    const style = document.createElement("style");
    style.id = "pig-client-style";
    style.textContent = `
        #pig-client {
            position: fixed;
            left: 353px;
            top: 328px;
            width: 310px;
            z-index: 999999;
            color: #39ff00;
            font-family: Impact, "Arial Black", sans-serif;
            background: #5d005394;
            backdrop-filter: blur(5px);
            border: 3px solid #ff70fa;
            box-shadow: 0 0 10px #ff70fa, 0 0 30px #ff70fa, inset 0 0 10px #ff70fa;
            user-select: none;
        }
        #pig-client .pc-content { padding: 10px; }
        #pig-client .pc-logo {
            width: fit-content;
            margin: 5px auto 20px;
            font-size: 52px;
            color: #1bff00;
            text-shadow: 0 0 15px #f200ff, 0 0 30px #630080;
            transform: rotate(-5deg);
            cursor: grab;
        }
        #pig-client .pc-logo:active { cursor: grabbing; }
        #pig-client button {
            color: #1bff00;
            font-family: Impact, sans-serif;
            background: linear-gradient(#ff70fa, #a900bd, #650052);
            border: 3px outset #ff70fa;
            box-shadow: 0 0 15px #ff70fa, inset 0 0 10px #fff8;
            cursor: pointer;
        }
        #pig-client button:hover { filter: brightness(1.5); }
        #pig-client .pc-force, #pig-client .pc-nuke {
            width: 100%;
            padding: 5px;
            margin: 4px 2px;
            font-size: 23px;
        }
        #pig-client .pc-players {
            margin: 14px 0;
            padding: 8px;
            border: 2px dashed #ff70fa;
            background: #18001b99;
        }
        #pig-client .pc-player-list { font-size: 15px; }
        #pig-client .pc-player {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 6px;
            padding: 7px 3px;
            border-bottom: 1px solid #ff70fa66;
        }
        #pig-client .pc-name {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        #pig-client .pc-teleport {
            flex-shrink: 0;
            padding: 5px 9px;
            font-size: 14px;
        }
        #pig-client .pc-empty { font-size: 13px; color: #ff70fa; }
    `;

    document.head.appendChild(style);

    const menu = document.createElement("div");
    menu.id = "pig-client";
    menu.innerHTML = `
        <div class="pc-content">
            <div class="pc-logo">PIG CLIENT</div>
            <button class="pc-force">FORCE CREATIVE</button>
            <button class="pc-force pc-skin">CHANGE SKIN</button>
            <button class="pc-nuke">NUKE</button>
            <div class="pc-players"><div class="pc-player-list"></div></div>
            <input class="pc-file" type="file" accept="image/png" hidden>
        </div>
    `;

    document.body.appendChild(menu);

    const getGame = () => game.contentWindow.TC;
    const playerList = menu.querySelector(".pc-player-list");

    function refreshPlayers() {
        try {
            const TC = getGame();
            const players = TC.Multiplayer.players;
            const localPlayer = TC.game.player;

            playerList.innerHTML = "";

            const entries = [...players.values()].filter(p => p.id !== localPlayer.id);

            if (!entries.length) {
                playerList.innerHTML = `<div class="pc-empty">NO PLAYERS FOUND</div>`;
                return;
            }

            for (const player of entries) {
                const row = document.createElement("div");
                row.className = "pc-player";

                const name = document.createElement("span");
                name.className = "pc-name";
                name.textContent = player.name || `Player ${player.id}`;

                const teleport = document.createElement("button");
                teleport.className = "pc-teleport";
                teleport.textContent = "TELEPORT";
                teleport.onclick = () => {
                    const p = getGame().game.player;
                    p.x = player.x;
                    p.y = player.y;
                    p.z = player.z;
                };

                row.append(name, teleport);
                playerList.appendChild(row);
            }
        } catch (e) {
            playerList.innerHTML = `<div class="pc-empty">GAME NOT READY</div>`;
        }
    }

    menu.querySelector(".pc-force").onclick = () => {
        getGame().game.player.mode = "creative";
    };

    menu.querySelector(".pc-nuke").onclick = async () => {
        const TC = getGame();
        const radius = 5;
        const blockId = 0;
        const delay = 10;
        const p = TC.game.player;
        const x = Math.floor(p.x);
        const y = Math.floor(p.y) - 1;
        const z = Math.floor(p.z);
    
        for (let dx = -radius; dx <= radius; dx++) {
            for (let dy = -radius; dy <= radius; dy++) {
                for (let dz = -radius; dz <= radius; dz++) {
                    const bx = x + dx, by = y + dy, bz = z + dz;
    
                    if (TC.game.world.getBlock(bx, by, bz) === blockId) continue;
    
                    TC.game.world.setBlock(bx, by, bz, blockId);
                    TC.Multiplayer._int.sendHost({
                        t: "block",
                        x: bx,
                        y: by,
                        z: bz,
                        id: blockId,
                        meta: 0
                    });
    
                    await new Promise(r => setTimeout(r, delay));
                }
            }
        }
    };

    menu.querySelector(".pc-skin").onclick = () => {
        menu.querySelector(".pc-file").click();
    };

    menu.querySelector(".pc-file").onchange = () => {
        const file = menu.querySelector(".pc-file").files[0];
        if (!file) return;

        const url = URL.createObjectURL(file);
        const img = new Image();

        img.onload = () => {
            try {
                if (img.width !== 64 || img.height !== 64)
                    return alert("Skin must be 64x64");

                getGame().Sprites.s.skin.getContext("2d").drawImage(img, 0, 0);
            } finally {
                URL.revokeObjectURL(url);
            }
        };

        img.onerror = () => URL.revokeObjectURL(url);
        img.src = url;
        menu.querySelector(".pc-file").value = "";
    };

    const logo = menu.querySelector(".pc-logo");
    let dragging = false, offsetX = 0, offsetY = 0;

    logo.addEventListener("mousedown", e => {
        dragging = true;
        const rect = menu.getBoundingClientRect();
        offsetX = e.clientX - rect.left;
        offsetY = e.clientY - rect.top;
        e.preventDefault();
    });

    document.addEventListener("mousemove", e => {
        if (!dragging) return;
        menu.style.left = `${e.clientX - offsetX}px`;
        menu.style.top = `${e.clientY - offsetY}px`;
    });

    document.addEventListener("mouseup", () => dragging = false);

    refreshPlayers();
    setInterval(refreshPlayers, 1000);
})();
