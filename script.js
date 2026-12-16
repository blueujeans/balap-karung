const AudioFX = {
    ctx: null,
    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
    },
    playTone(freq, type, duration, vol = 0.2) {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    },
    click() { this.playTone(640, 'sine', 0.06, 0.12); },
    beep() { this.playTone(520, 'sine', 0.18, 0.25); },
    go() { this.playTone(880, 'triangle', 0.4, 0.3); },
    jumpP1() {
        this.playTone(340, 'sine', 0.1, 0.2);
        setTimeout(() => this.playTone(620, 'sine', 0.15, 0.2), 60);
    },
    jumpP2() {
        this.playTone(380, 'triangle', 0.1, 0.2);
        setTimeout(() => this.playTone(680, 'triangle', 0.15, 0.2), 60);
    },
    wrong() {
        this.playTone(175, 'sawtooth', 0.22, 0.25);
        setTimeout(() => this.playTone(125, 'sawtooth', 0.28, 0.25), 110);
    },
    winFanfare() {
        const notes = [523.25, 659.25, 783.99, 1046.50, 783.99, 1046.50];
        notes.forEach((f, i) => {
            setTimeout(() => this.playTone(f, 'triangle', 0.25, 0.28), i * 120);
        });
    }
};


const TOTAL_STEPS = 10;
const METERS_PER_STEP = 8; 
const TRACK_LENGTH = TOTAL_STEPS * METERS_PER_STEP;

const state = {
    mode: 'MENU', 
    difficulty: 1,
    startTime: 0,
    winnerId: null,
    players: {
        1: { steps: 0, currentAnswer: 0, inputStr: '', totalAns: 0, correctAns: 0 },
        2: { steps: 0, currentAnswer: 0, inputStr: '', totalAns: 0, correctAns: 0 }
    },
    racers: []
};


const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7EC8E3);
scene.fog = new THREE.Fog(0x7EC8E3, 55, 165);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 300);
camera.position.set(0, 7.5, -13);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const ambientLight = new THREE.AmbientLight(0xffffff, 0.72);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xFFFDE7, 0.9);
dirLight.position.set(22, 42, -16);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 5;
dirLight.shadow.camera.far = 170;
const d = 55;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = 100;
dirLight.shadow.camera.bottom = -20;
scene.add(dirLight);

function buildEnvironment() {
    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(240, 240),
        new THREE.MeshLambertMaterial({ color: 0x7ED957 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.z = 40;
    ground.receiveShadow = true;
    scene.add(ground);

    const matBase = new THREE.Mesh(
        new THREE.BoxGeometry(10.6, 0.7, TRACK_LENGTH + 8),
        new THREE.MeshLambertMaterial({ color: 0x4CAF50 })
    );
    matBase.position.set(0, -0.35, TRACK_LENGTH / 2);
    matBase.receiveShadow = true;
    scene.add(matBase);

    const matTop = new THREE.Mesh(
        new THREE.BoxGeometry(10.2, 0.12, TRACK_LENGTH + 7.6),
        new THREE.MeshLambertMaterial({ color: 0x8BC34A })
    );
    matTop.position.set(0, 0.02, TRACK_LENGTH / 2);
    matTop.receiveShadow = true;
    scene.add(matTop);

    const centerLine = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.14, TRACK_LENGTH + 4),
        new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.55 })
    );
    centerLine.position.set(0, 0.04, TRACK_LENGTH / 2);
    scene.add(centerLine);

    for (let s = 1; s < TOTAL_STEPS; s++) {
        const stepBar = new THREE.Mesh(
            new THREE.BoxGeometry(9.8, 0.13, 0.18),
            new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.45 })
        );
        stepBar.position.set(0, 0.035, s * METERS_PER_STEP);
        scene.add(stepBar);
    }

    for (let i = 0; i < 10; i++) {
        for (let j = 0; j < 2; j++) {
            const sq = new THREE.Mesh(
                new THREE.BoxGeometry(1.0, 0.16, 0.9),
                new THREE.MeshBasicMaterial({ color: (i + j) % 2 === 0 ? 0xE53935 : 0xFFFFFF })
            );
            sq.position.set(-4.5 + i, 0.05, TRACK_LENGTH + j * 0.9);
            scene.add(sq);
        }
    }

    const pillarMat = new THREE.MeshLambertMaterial({ color: 0xFF5722 });
    [-5.1, 5.1].forEach(px => {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 6.2), pillarMat);
        pillar.position.set(px, 3.1, TRACK_LENGTH + 0.45);
        scene.add(pillar);
    });

    const banner = new THREE.Mesh(
        new THREE.BoxGeometry(11.0, 1.1, 0.45),
        new THREE.MeshLambertMaterial({ color: 0xFFEB3B })
    );
    banner.position.set(0, 6.1, TRACK_LENGTH + 0.45);
    scene.add(banner);

    const flagColors = [0xFF5722, 0x0288D1, 0xFFEB3B, 0xE91E63];
    for (let z = -6; z <= TRACK_LENGTH + 12; z += 14) {
        [-8.5, 8.5].forEach((sx, idx) => {
            const pole = new THREE.Mesh(
                new THREE.CylinderGeometry(0.09, 0.09, 4.0),
                new THREE.MeshLambertMaterial({ color: 0x8D6E63 })
            );
            pole.position.set(sx, 2.0, z);
            scene.add(pole);

            const flag = new THREE.Mesh(
                new THREE.ConeGeometry(0.5, 1.2, 3),
                new THREE.MeshLambertMaterial({ color: flagColors[(Math.abs(z) + idx) % flagColors.length] })
            );
            flag.rotation.z = sx < 0 ? -Math.PI / 2 : Math.PI / 2;
            flag.position.set(sx + (sx < 0 ? 0.6 : -0.6), 3.6, z);
            scene.add(flag);

            const treeX = sx * 1.75;
            const trunk = new THREE.Mesh(
                new THREE.CylinderGeometry(0.35, 0.45, 2.2),
                new THREE.MeshLambertMaterial({ color: 0x795548 })
            );
            trunk.position.set(treeX, 1.1, z + 5);
            scene.add(trunk);

            const canopy = new THREE.Mesh(
                new THREE.DodecahedronGeometry(2.0),
                new THREE.MeshLambertMaterial({ color: 0x43A047 })
            );
            canopy.position.set(treeX, 3.4, z + 5);
            canopy.castShadow = true;
            scene.add(canopy);
        });
    }
}

buildEnvironment();


function createRacerMesh(shirtColor, sackColor, headbandColor) {
    const group = new THREE.Group();

    const sack = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.85, 1.8, 16),
        new THREE.MeshLambertMaterial({ color: sackColor })
    );
    sack.position.y = 0.9;
    sack.castShadow = true;
    group.add(sack);

    const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.76, 0.1, 8, 16),
        new THREE.MeshLambertMaterial({ color: 0xA1887F })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.8;
    group.add(rim);

    const torso = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.65, 1.1, 16),
        new THREE.MeshLambertMaterial({ color: shirtColor })
    );
    torso.position.y = 2.25;
    torso.castShadow = true;
    group.add(torso);

    const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.58, 16, 16),
        new THREE.MeshLambertMaterial({ color: 0xFFCCBC })
    );
    head.position.y = 3.25;
    head.castShadow = true;
    group.add(head);

    const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 0.6, 0.18, 16),
        new THREE.MeshLambertMaterial({ color: headbandColor })
    );
    band.position.y = 3.45;
    group.add(band);

    const armGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.9, 8);
    const armMat = new THREE.MeshLambertMaterial({ color: 0xFFCCBC });

    const leftArm = new THREE.Mesh(armGeo, armMat);
    leftArm.position.set(-0.68, 2.1, 0.2);
    leftArm.rotation.z = -0.25;
    leftArm.rotation.x = -0.3;
    group.add(leftArm);

    const rightArm = new THREE.Mesh(armGeo, armMat);
    rightArm.position.set(0.68, 2.1, 0.2);
    rightArm.rotation.z = 0.25;
    rightArm.rotation.x = -0.3;
    group.add(rightArm);

    return group;
}

function initRacers() {
    state.racers.forEach(r => scene.remove(r.mesh));

    const configs = [
        { playerId: 1, name: 'Pemain 1', laneX: 2.4, shirt: 0xEF4444, sack: 0xC8A98B, band: 0xFFEB3B },
        { playerId: 2, name: 'Pemain 2', laneX: -2.4, shirt: 0x0288D1, sack: 0xC8A98B, band: 0xFFFFFF }
    ];

    state.racers = configs.map(cfg => {
        const mesh = createRacerMesh(cfg.shirt, cfg.sack, cfg.band);
        mesh.position.set(cfg.laneX, 0, 0);
        scene.add(mesh);
        return {
            ...cfg,
            mesh,
            currentZ: 0,
            targetZ: 0,
            jumpPhase: 0,
            isJumping: false,
            stumbleTimer: 0,
            victoryJumpTimer: 0
        };
    });
}


function generateQuestionForPlayer(playerId) {
    let a, b, ans, text;
    const lvl = state.difficulty;

    if (lvl === 1) {
        if (Math.random() < 0.55) {
            a = Math.floor(Math.random() * 15) + 1;
            b = Math.floor(Math.random() * 12) + 1;
            ans = a + b;
            text = `${a} + ${b} = ?`;
        } else {
            a = Math.floor(Math.random() * 18) + 6;
            b = Math.floor(Math.random() * (a - 1)) + 1;
            ans = a - b;
            text = `${a} - ${b} = ?`;
        }
    } else if (lvl === 2) {
        if (Math.random() < 0.6) {
            a = Math.floor(Math.random() * 9) + 2;
            b = Math.floor(Math.random() * 9) + 2;
            ans = a * b;
            text = `${a} × ${b} = ?`;
        } else {
            b = Math.floor(Math.random() * 8) + 2;
            ans = Math.floor(Math.random() * 9) + 2;
            a = b * ans;
            text = `${a} ÷ ${b} = ?`;
        }
    } else {
        const type = Math.floor(Math.random() * 3);
        if (type === 0) {
            a = Math.floor(Math.random() * 8) + 2;
            b = Math.floor(Math.random() * 6) + 2;
            const c = Math.floor(Math.random() * 12) + 3;
            ans = (a * b) + c;
            text = `(${a} × ${b}) + ${c} = ?`;
        } else if (type === 1) {
            a = Math.floor(Math.random() * 35) + 15;
            b = Math.floor(Math.random() * 20) + 10;
            ans = a + b;
            text = `${a} + ${b} = ?`;
        } else {
            b = Math.floor(Math.random() * 7) + 2;
            const q = Math.floor(Math.random() * 8) + 3;
            a = b * q;
            const c = Math.floor(Math.random() * 4) + 1;
            ans = q - c;
            text = `(${a} ÷ ${b}) - ${c} = ?`;
        }
    }

    state.players[playerId].currentAnswer = ans;
    state.players[playerId].inputStr = '';
    document.getElementById(`p${playerId}-question`).textContent = text;
    updateDisplay(playerId);
}

function updateDisplay(playerId) {
    const disp = document.getElementById(`p${playerId}-display`);
    disp.textContent = state.players[playerId].inputStr;
}

function flashDisplay(playerId, type) {
    const disp = document.getElementById(`p${playerId}-display`);
    disp.classList.remove('correct-flash', 'wrong-flash');
    disp.offsetHeight;
    disp.classList.add(type === 'ok' ? 'correct-flash' : 'wrong-flash');
    setTimeout(() => {
        disp.classList.remove('correct-flash', 'wrong-flash');
    }, 450);
}

function showToast(playerId, msg) {
    const el = document.getElementById(`p${playerId}-toast`);
    el.textContent = msg;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.textContent = ''; }, 900);
}

function handleKeypadPress(playerId, key) {
    if (state.mode !== 'PLAYING') return;
    const pData = state.players[playerId];

    if (key === 'C') {
        AudioFX.click();
        pData.inputStr = '';
        updateDisplay(playerId);
        return;
    }

    if (key === 'GO') {
        if (pData.inputStr === '') return;
        submitAnswer(playerId, Number(pData.inputStr));
        return;
    }

    if (pData.inputStr.length < 4) {
        AudioFX.click();
        pData.inputStr += key;
        updateDisplay(playerId);
    }
}

function submitAnswer(playerId, numVal) {
    const pData = state.players[playerId];
    const racer = state.racers.find(r => r.playerId === playerId);
    const card = document.querySelector(`.p${playerId}-card`);

    pData.totalAns++;

    if (numVal === pData.currentAnswer) {
        pData.correctAns++;
        pData.steps = Math.min(TOTAL_STEPS, pData.steps + 1);
        racer.targetZ = pData.steps * METERS_PER_STEP;
        racer.isJumping = true;
        racer.jumpPhase = 0;

        if (playerId === 1) AudioFX.jumpP1();
        else AudioFX.jumpP2();

        flashDisplay(playerId, 'ok');
        showToast(playerId, '✅ Maju +1!');
        updatePositionLabels();

        if (pData.steps >= TOTAL_STEPS) {
            declareWinner(playerId);
            return;
        }

        generateQuestionForPlayer(playerId);
    } else {
        AudioFX.wrong();
        if (pData.steps > 0) {
            pData.steps -= 1;
        }
        racer.targetZ = pData.steps * METERS_PER_STEP;
        racer.isJumping = true;
        racer.jumpPhase = 0;
        racer.stumbleTimer = 0.45;

        flashDisplay(playerId, 'err');
        card.classList.remove('shake-err');
        card.offsetHeight;
        card.classList.add('shake-err');

        showToast(playerId, '❌ Mundur -1!');
        updatePositionLabels();
        generateQuestionForPlayer(playerId);
    }
}

function updatePositionLabels() {
    [1, 2].forEach(id => {
        document.getElementById(`p${id}-pos-text`).textContent = `Posisi: ${state.players[id].steps}/${TOTAL_STEPS}`;
    });
}


function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    if (screenId) {
        document.getElementById(screenId).classList.add('active');
    }
}

function startCountdown() {
    AudioFX.init();
    initRacers();
    stopConfetti();

    state.mode = 'COUNTDOWN';
    state.winnerId = null;
    state.players[1] = { steps: 0, currentAnswer: 0, inputStr: '', totalAns: 0, correctAns: 0 };
    state.players[2] = { steps: 0, currentAnswer: 0, inputStr: '', totalAns: 0, correctAns: 0 };
    updatePositionLabels();

    showScreen('countdown-screen');
    const numEl = document.getElementById('countdown-text');
    const subEl = document.getElementById('countdown-sub');

    const steps = [
        { text: '3', sub: 'PEMAIN 1 & PEMAIN 2 BERSIAP...', sound: () => AudioFX.beep() },
        { text: '2', sound: () => AudioFX.beep() },
        { text: '1', sound: () => AudioFX.beep() },
        { text: 'MULAI!',  sound: () => AudioFX.go() }
    ];

    let idx = 0;
    function runStep() {
        if (state.mode !== 'COUNTDOWN') return;
        const current = steps[idx];
        numEl.textContent = current.text;
        subEl.textContent = current.sub;

        numEl.style.animation = 'none';
        numEl.offsetHeight;
        numEl.style.animation = 'popBounce 0.75s ease-out';

        current.sound();
        idx++;

        if (idx < steps.length) {
            setTimeout(runStep, 950);
        } else {
            setTimeout(() => {
                if (state.mode === 'COUNTDOWN') beginDuel();
            }, 750);
        }
    }

    runStep();
}

function beginDuel() {
    state.mode = 'PLAYING';
    state.startTime = performance.now();
    showScreen('game-hud');
    generateQuestionForPlayer(1);
    generateQuestionForPlayer(2);
}


function declareWinner(winnerId) {
    if (state.mode === 'FINISHED') return;
    state.mode = 'FINISHED';
    state.winnerId = winnerId;

    AudioFX.winFanfare();
    startConfetti(winnerId);

    const elapsed = ((performance.now() - state.startTime) / 1000).toFixed(1);
    const badge = document.getElementById('winner-badge');
    const title = document.getElementById('result-title');
    const desc = document.getElementById('result-desc');

    if (winnerId === 1) {
        badge.textContent = '🟠 PEMENANG • PEMAIN 1';
        badge.className = 'winner-badge';
        title.textContent = '🎉 PEMAIN 1 MENANG! 🎉';
        title.style.color = '#FF5722';
        desc.textContent = 'Luar biasa! Pemain 1 (Kiri) berhasil menjawab semua pertanyaan lebih dulu!';
    } else {
        badge.textContent = '🔵 PEMENANG • PEMAIN 2';
        badge.className = 'winner-badge p2-win';
        title.textContent = '🎉 PEMENANG • PEMAIN 2 MENANG! 🎉';
        title.style.color = '#0288D1';
        desc.textContent = 'Hebat sekali! Pemain 2 (Kanan) berhasil menjawab semua pertanyaan lebih dulu!';
    }

    [1, 2].forEach(id => {
        const p = state.players[id];
        const acc = p.totalAns > 0 ? Math.round((p.correctAns / p.totalAns) * 100) : 100;
        document.getElementById(`p${id}-final-steps`).textContent = `${p.steps} / 10`;
        document.getElementById(`p${id}-final-acc`).textContent = `Akurasi: ${acc}%`;
    });

    document.getElementById('final-time').textContent = `${elapsed}s`;

    setTimeout(() => {
        showScreen('result-screen');
    }, 650);
}

let confettiAnimId = null;
function startConfetti(winnerId) {
    const canvas = document.getElementById('confetti-canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const palette = winnerId === 1
        ? ['#FF5722', '#FFEB3B', '#FF9800', '#4CAF50', '#FFFFFF']
        : ['#0288D1', '#FFEB3B', '#00BCD4', '#4CAF50', '#FFFFFF'];

    const particles = Array.from({ length: 130 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height - canvas.height,
        w: Math.random() * 12 + 6,
        h: Math.random() * 8 + 4,
        color: palette[Math.floor(Math.random() * palette.length)],
        speedY: Math.random() * 4 + 2.5,
        speedX: (Math.random() - 0.5) * 3,
        rot: Math.random() * 360,
        rotSpeed: (Math.random() - 0.5) * 8
    }));

    function draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        particles.forEach(p => {
            p.y += p.speedY;
            p.x += p.speedX;
            p.rot += p.rotSpeed;
            if (p.y > canvas.height) {
                p.y = -15;
                p.x = Math.random() * canvas.width;
            }
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate((p.rot * Math.PI) / 180);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
            ctx.restore();
        });
        confettiAnimId = requestAnimationFrame(draw);
    }
    draw();
}

function stopConfetti() {
    if (confettiAnimId) {
        cancelAnimationFrame(confettiAnimId);
        confettiAnimId = null;
    }
}


const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.1);

    state.racers.forEach(r => {
        const diff = r.targetZ - r.currentZ;
        if (Math.abs(diff) > 0.05) {
            const step = Math.sign(diff) * Math.min(Math.abs(diff), 20 * dt);
            r.currentZ += step;
            r.jumpPhase += dt * 11;
            r.mesh.position.y = Math.abs(Math.sin(r.jumpPhase)) * 1.5;
            r.mesh.rotation.x = Math.sign(diff) * Math.sin(r.jumpPhase) * 0.18;
        } else {
            r.currentZ = r.targetZ;
            r.isJumping = false;

            if (state.mode === 'FINISHED' && state.winnerId === r.playerId) {
                r.victoryJumpTimer += dt * 8;
                r.mesh.position.y = Math.abs(Math.sin(r.victoryJumpTimer)) * 2.0;
                r.mesh.rotation.y += dt * 4;
            } else {
                r.mesh.position.y = THREE.MathUtils.lerp(r.mesh.position.y, 0, 12 * dt);
                r.mesh.rotation.y = 0;
            }
        }

        if (r.stumbleTimer > 0) {
            r.stumbleTimer -= dt;
            r.mesh.rotation.z = THREE.MathUtils.lerp(r.mesh.rotation.z, r.playerId === 1 ? 0.55 : -0.55, 14 * dt);
        } else {
            r.mesh.rotation.z = THREE.MathUtils.lerp(r.mesh.rotation.z, 0, 12 * dt);
            if (!r.isJumping) {
                r.mesh.rotation.x = THREE.MathUtils.lerp(r.mesh.rotation.x, 0, 12 * dt);
            }
        }

        r.mesh.position.z = r.currentZ;
    });

    if (state.racers.length === 2) {
        if (state.mode === 'MENU' || state.mode === 'RULES') {
            const t = performance.now() * 0.0005;
            camera.position.set(Math.sin(t) * 4.5, 6.2, -9.5);
            camera.lookAt(0, 2.0, 12);
        } else if (state.mode === 'FINISHED' && state.winnerId) {
            const winner = state.racers.find(r => r.playerId === state.winnerId);
            camera.position.x = THREE.MathUtils.lerp(camera.position.x, winner.laneX * 0.6, 5 * dt);
            camera.position.y = THREE.MathUtils.lerp(camera.position.y, 5.2, 5 * dt);
            camera.position.z = THREE.MathUtils.lerp(camera.position.z, winner.currentZ - 8.5, 5 * dt);
            camera.lookAt(winner.laneX, 2.3, winner.currentZ + 2);
        } else {
            const leadZ = Math.max(state.racers[0].currentZ, state.racers[1].currentZ);
            const avgZ = (state.racers[0].currentZ + state.racers[1].currentZ) / 2;
            const focusZ = leadZ * 0.6 + avgZ * 0.4;

            camera.position.x = THREE.MathUtils.lerp(camera.position.x, 0, 5 * dt);
            camera.position.y = THREE.MathUtils.lerp(camera.position.y, 7.2, 5 * dt);
            camera.position.z = THREE.MathUtils.lerp(camera.position.z, focusZ - 12.5, 6 * dt);
            camera.lookAt(0, 2.1, focusZ + 11);
        }
    }

    renderer.render(scene, camera);
}


document.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.difficulty = Number(btn.dataset.level);
    });
});

document.getElementById('btn-start').addEventListener('click', startCountdown);
document.getElementById('btn-restart').addEventListener('click', startCountdown);

document.getElementById('btn-rules').addEventListener('click', () => showScreen('rules-screen'));
document.getElementById('btn-back-menu').addEventListener('click', () => showScreen('menu-screen'));

document.getElementById('btn-quit').addEventListener('click', () => {
    state.mode = 'MENU';
    stopConfetti();
    initRacers();
    showScreen('menu-screen');
});

document.getElementById('btn-home').addEventListener('click', () => {
    state.mode = 'MENU';
    stopConfetti();
    initRacers();
    showScreen('menu-screen');
});

document.querySelectorAll('.num-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const pId = Number(btn.dataset.p);
        const key = btn.dataset.key;
        handleKeypadPress(pId, key);
    });
});

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

initRacers();
animate();
