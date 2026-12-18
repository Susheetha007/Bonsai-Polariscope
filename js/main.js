// Find the canvas element using the ID assigned in index.html.
const canvas = document.getElementById("gameCanvas");

// Get the 2D drawing tools for the canvas.
const context = canvas ? canvas.getContext("2d") : null;

// Initialize the game only when both the canvas and 2D context are available.
function initializeGame() {
    if (!canvas || !context) {
        console.error("Canvas or 2D drawing context is not available.");
        return;
    }

    // Set the canvas drawing size to 960 × 540 pixels.
    canvas.width = 960;
    canvas.height = 540;

    // The starting wooden platform and player position.
    const levelOnePlatforms = [
        { left: 390, top: 352, right: 570 },
        { left: 560, top: 280, right: 750 },
        { left: 730, top: 205, right: 900 }
    ];
    const levelTwoPlatforms = [
        { left: 310, top: 352, right: 520 },
        { left: 530, top: 280, right: 720 },
        { left: 730, top: 205, right: 900 }
    ];
    let playerX = 480;
    const playerStartingPlatformTop = 352;
    let playerY = playerStartingPlatformTop;
    let playerVerticalVelocity = 0;
    let playerIsGrounded = true;
    const gravity = 900;
    const jumpVelocity = -430;
    const playerSpeed = 150;
    const pressedKeys = {};
    let previousTime = 0;

    // All yellow cross-filters share one rotation angle.
    // The bridge stress pattern becomes visible when they align at 45 degrees.
    const crossFilters = {
        angle: 0,
        targetAngle: 45,
        tolerance: 2.5
    };
    const filterPositions = [];
    let mouseFilterRotation = false;
    let previousMouseX = 0;
    let previousMouseY = 0;
    let adventureLevel = 1;
    let levelOneSafeCrossingStarted = false;
    let levelOneCompleted = false;
    let levelTwoCompleted = false;
    let levelTwoNodeProgress = 0;
    let gameOver = false;
    let gameOverReason = "";
    let branchKnotCollision = false;
    let colorBarrierCollision = false;
    let branchKnotCollisionUntil = 0;
    let colorBarrierCollisionUntil = 0;
    const levelOneBridgePaths = [
        { startX: 565, startY: 352, endX: 790, endY: 205 }
    ];
    const levelTwoBridgePaths = [
        { startX: 505, startY: 352, endX: 600, endY: 280 },
        { startX: 690, startY: 280, endX: 770, endY: 205 }
    ];
    const branchKnotSettings = [
        { phase: 0.10, speed: 0.00032, amplitude: 5 },
        { phase: 0.58, speed: 0.00026, amplitude: 4 }
    ];

    function getActiveBridgePaths() {
        return adventureLevel === 2
            ? levelTwoBridgePaths
            : levelOneBridgePaths;
    }

    function getActivePlatforms() {
        return adventureLevel === 2
            ? levelTwoPlatforms
            : levelOnePlatforms;
    }

    function normalizeAngle(angle) {
        return ((angle % 360) + 360) % 360;
    }

    function getCrossFilterAlignment() {
        const angle = normalizeAngle(crossFilters.angle);
        const directDistance = Math.abs(angle - crossFilters.targetAngle);
        const distance = Math.min(directDistance, 360 - directDistance);
        return distance <= crossFilters.tolerance;
    }

    function isPlayerOnLevelOneSafeBridge() {
        if (adventureLevel !== 1 || !getCrossFilterAlignment()) {
            return false;
        }

        const bridge = levelOneBridgePaths[0];
        const startX = bridge.startX;
        const startY = bridge.startY;
        const deltaX = bridge.endX - startX;
        const deltaY = bridge.endY - startY;
        const segmentLengthSquared = deltaX * deltaX + deltaY * deltaY;
        const playerYForBridge = playerY;
        const projection = (
            (playerX - startX) * deltaX +
            (playerYForBridge - startY) * deltaY
        ) / segmentLengthSquared;
        const closestX = startX + deltaX * projection;
        const closestY = startY + deltaY * projection;
        const distanceFromBridge = Math.hypot(
            playerX - closestX,
            playerYForBridge - closestY
        );

        return projection >= 0.12 &&
            projection <= 0.88 &&
            distanceFromBridge <= 38;
    }

    function isPlayerOnLevelOneDestination() {
        return adventureLevel === 1 &&
            playerY === 205 &&
            playerX >= 730 &&
            playerX <= 900 &&
            playerIsGrounded;
    }

    function getFilterRotationHint() {
        const angle = normalizeAngle(crossFilters.angle);
        const clockwiseDistance = (crossFilters.targetAngle - angle + 360) % 360;
        const counterclockwiseDistance = (angle - crossFilters.targetAngle + 360) % 360;

        if (getCrossFilterAlignment()) {
            return "ALIGNED";
        }
        return clockwiseDistance <= counterclockwiseDistance ? "E: turn right" : "Q: turn left";
    }

    function getSafePathStatus() {
        if (adventureLevel === 1) {
            if (levelOneCompleted) {
                return "COMPLETED";
            }
            if (!getCrossFilterAlignment()) {
                return "BLOCKED - align 45°";
            }
            return isPlayerOnLevelOneSafeBridge()
                ? "OPEN - on safe route"
                : "OPEN - cross the marked bridge";
        }

        if (levelTwoCompleted) {
            return "COMPLETED";
        }
        if (!getCrossFilterAlignment()) {
            return "BLOCKED - align 45°";
        }
        if (levelTwoNodeProgress === 0) {
            return "OPEN - cross to NODE 1";
        }
        if (levelTwoNodeProgress === 1) {
            return "OPEN - cross to NODE 2";
        }
        return "OPEN - reach DESTINATION";
    }

    function getLevelTwoNodeProgressText() {
        if (adventureLevel !== 2) {
            return "NONE - Level 1";
        }
        if (levelTwoCompleted) {
            return "COMPLETED - 2 / 2 nodes";
        }
        if (levelTwoNodeProgress === 0) {
            return "0 / 2 nodes - NODE 1";
        }
        if (levelTwoNodeProgress === 1) {
            return "1 / 2 nodes - NODE 2";
        }
        return "2 / 2 nodes - DESTINATION";
    }

    function getVisibleBarrierStatus(time) {
        if (adventureLevel !== 2) {
            return "NONE - Level 1 route";
        }

        const names = ["RED", "AMBER", "CYAN"];
        const activeNames = new Set();
        for (const bridge of getActiveBridgePaths()) {
            const barriers = getLevelTwoBarrierPositions(
                bridge.startX,
                bridge.startY,
                bridge.endX,
                bridge.endY,
                time
            );
            for (const barrier of barriers) {
                activeNames.add(names[barrier.colorIndex]);
            }
        }
        if (activeNames.size === 0) {
            return "CLEAR - cyan safe";
        }

        return `${Array.from(activeNames).join(" / ")} active - cyan safe`;
    }

    function getHudState(time) {
        const aligned = getCrossFilterAlignment();
        return {
            level: adventureLevel,
            filterAngle: normalizeAngle(crossFilters.angle),
            filterAlignment: aligned ? "ALIGNED" : "MISALIGNED",
            stressPatterns: aligned ? "VISIBLE" : "HIDDEN",
            safePath: getSafePathStatus(),
            nodeProgress: getLevelTwoNodeProgressText(),
            colorBarriers: getVisibleBarrierStatus(time),
            branchKnots: branchKnotCollision
                ? "COLLISION - player reset"
                : (adventureLevel === 2 ? "CLEAR - no knot impact" : "NONE - Level 1"),
            barrierCollision: colorBarrierCollision
                ? "COLLISION - player reset"
                : (adventureLevel === 2 ? "CLEAR - no barrier impact" : "NONE")
        };
    }

    function rotateCrossFilters(angleChange) {
        crossFilters.angle = normalizeAngle(crossFilters.angle + angleChange);
    }

    function pingPong(value) {
        const phase = value % 2;
        return phase <= 1 ? phase : 2 - phase;
    }

    function getBranchKnotPositions(startX, startY, endX, endY, time) {
        const bridgeLength = Math.hypot(endX - startX, endY - startY);
        const directionX = (endX - startX) / bridgeLength;
        const directionY = (endY - startY) / bridgeLength;
        const normalX = -directionY;
        const normalY = directionX;

        return branchKnotSettings.map((knot, index) => {
            const travelPhase = pingPong(
                knot.phase + time * knot.speed + index * 0.22
            );
            const lateralWave = Math.sin(time * 0.0022 + index * 1.7) *
                knot.amplitude;
            const bridgePosition = 18 + travelPhase * (bridgeLength - 36);

            return {
                x: startX + directionX * bridgePosition + normalX * lateralWave,
                y: startY + directionY * bridgePosition + normalY * lateralWave,
                radius: index === 0 ? 11 : 9
            };
        });
    }

    function getLevelTwoBarrierPositions(startX, startY, endX, endY, time) {
        const bridgeLength = Math.hypot(endX - startX, endY - startY);
        const directionX = (endX - startX) / bridgeLength;
        const directionY = (endY - startY) / bridgeLength;
        const normalX = -directionY;
        const normalY = directionX;
        const cycleDuration = 2400;
        const cyclePosition = (time % cycleDuration) / cycleDuration;
        const cycleIndex = Math.floor((time % cycleDuration) /
            (cycleDuration / 3));
        const movingPosition = cyclePosition * (bridgeLength + 32) - 16;
        const positions = [
            { position: movingPosition, colorIndex: cycleIndex },
            {
                position: movingPosition - bridgeLength * 0.5,
                colorIndex: (cycleIndex + 1) % 3
            },
            {
                position: movingPosition - bridgeLength,
                colorIndex: (cycleIndex + 2) % 3
            }
        ];

        return positions
            .filter((barrier) =>
                barrier.position >= -12 &&
                barrier.position <= bridgeLength + 12
            )
            .map((barrier) => ({
                x: startX + directionX * barrier.position +
                    normalX * 0,
                y: startY + directionY * barrier.position +
                    normalY * 0,
                colorIndex: barrier.colorIndex
            }));
    }

    // Keep a small public interface for the two-level adventure state.
    window.bonsaiPolariscope = {
        getFilterAngle: () => normalizeAngle(crossFilters.angle),
        setFilterAngle: (angle) => {
            crossFilters.angle = normalizeAngle(Number(angle) || 0);
        },
        rotateFilters: rotateCrossFilters,
        isAligned: getCrossFilterAlignment,
        setLevel: (level) => {
            adventureLevel = Number(level) === 2 ? 2 : 1;
            crossFilters.angle = 0;
            playerX = adventureLevel === 2 ? 410 : 480;
            playerY = adventureLevel === 2 ? 352 : 352;
            playerVerticalVelocity = 0;
            playerIsGrounded = true;
            branchKnotCollision = false;
            colorBarrierCollision = false;
            branchKnotCollisionUntil = 0;
            colorBarrierCollisionUntil = 0;
            gameOver = false;
            gameOverReason = "";
            if (adventureLevel === 1) {
                levelOneSafeCrossingStarted = false;
                levelOneCompleted = false;
            } else {
                levelTwoCompleted = false;
            }
            levelTwoNodeProgress = 0;
        },
        restart: () => window.bonsaiPolariscope.setLevel(adventureLevel),
        getLevel: () => adventureLevel,
        isLevelOneCompleted: () => levelOneCompleted,
        isLevelTwoCompleted: () => levelTwoCompleted,
        getLevelTwoNodeProgress: () => levelTwoNodeProgress,
        isGameOver: () => gameOver,
        areBranchKnotsActive: () => adventureLevel === 2,
        getHudState: () => getHudState(
            typeof performance !== "undefined" ? performance.now() : 0
        )
    };

    // Listen for movement and jump keys without allowing page scrolling.
    window.addEventListener("keydown", (event) => {
        if (event.code === "KeyR") {
            event.preventDefault();
            window.bonsaiPolariscope.restart();
        }
        if (event.code === "Digit1" || event.code === "Digit2") {
            event.preventDefault();
            window.bonsaiPolariscope.setLevel(
                event.code === "Digit2" ? 2 : 1
            );
        }
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            pressedKeys[event.key] = true;
        }
        if (event.code === "KeyQ" || (event.key && event.key.toLowerCase() === "q")) {
            event.preventDefault();
            rotateCrossFilters(-5);
        }
        if (event.code === "KeyE" || (event.key && event.key.toLowerCase() === "e")) {
            event.preventDefault();
            rotateCrossFilters(5);
        }
        if (event.code === "Space" || event.key === " ") {
            event.preventDefault();
            if (playerIsGrounded && playerVerticalVelocity === 0 && !event.repeat) {
                playerVerticalVelocity = jumpVelocity;
                playerIsGrounded = false;
            }
        }
    });

    window.addEventListener("keyup", (event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            pressedKeys[event.key] = false;
        }
    });

    function getCanvasPointerPosition(event) {
        const bounds = canvas.getBoundingClientRect();
        return {
            x: (event.clientX - bounds.left) * (canvas.width / bounds.width),
            y: (event.clientY - bounds.top) * (canvas.height / bounds.height)
        };
    }

    // Dragging starting over either cross-filter array rotates all filters.
    canvas.addEventListener("pointerdown", (event) => {
        const pointer = getCanvasPointerPosition(event);
        let clickedFilter = false;

        for (let index = filterPositions.length - 1; index >= 0; index--) {
            const filter = filterPositions[index];
            const distance = Math.hypot(
                pointer.x - filter.x,
                pointer.y - filter.y
            );
            if (distance <= filter.radius + 6) {
                clickedFilter = true;
                break;
            }
        }

        if (clickedFilter) {
            mouseFilterRotation = true;
            previousMouseX = event.clientX;
            previousMouseY = event.clientY;
            canvas.setPointerCapture(event.pointerId);
        }
    });

    canvas.addEventListener("pointermove", (event) => {
        if (!mouseFilterRotation) {
            return;
        }
        const horizontalMovement = event.clientX - previousMouseX;
        const verticalMovement = event.clientY - previousMouseY;
        const mouseMovement = horizontalMovement - verticalMovement;
        if (mouseMovement !== 0) {
            rotateCrossFilters(mouseMovement * 0.5);
            previousMouseX = event.clientX;
            previousMouseY = event.clientY;
        }
    });

    canvas.addEventListener("pointerup", (event) => {
        mouseFilterRotation = false;
        if (canvas.hasPointerCapture(event.pointerId)) {
            canvas.releasePointerCapture(event.pointerId);
        }
    });

    canvas.addEventListener("pointercancel", () => {
        mouseFilterRotation = false;
    });

    canvas.addEventListener("wheel", (event) => {
        event.preventDefault();
        rotateCrossFilters(event.deltaY < 0 ? 5 : -5);
    }, { passive: false });

    // Redraw the garden scene for each animation frame.
    function drawGarden(time) {

    // Draw the soft atmospheric sky behind the miniature terraced garden.
    const skyGradient = context.createLinearGradient(0, 0, 0, 360);
    skyGradient.addColorStop(0, "#d8dfbd");
    skyGradient.addColorStop(0.58, "#bdd1a4");
    skyGradient.addColorStop(1, "#91b486");
    context.fillStyle = skyGradient;
    context.fillRect(0, 0, canvas.width, 360);

    // Gentle distant hills give the bonsai garden a layered, miniature scale.
    context.fillStyle = "rgba(126, 163, 119, 0.46)";
    context.beginPath();
    context.moveTo(0, 238);
    context.quadraticCurveTo(95, 180, 210, 232);
    context.quadraticCurveTo(330, 164, 440, 218);
    context.quadraticCurveTo(610, 168, 770, 228);
    context.quadraticCurveTo(875, 182, 960, 218);
    context.lineTo(960, 360);
    context.lineTo(0, 360);
    context.closePath();
    context.fill();

    context.fillStyle = "rgba(91, 137, 87, 0.32)";
    context.beginPath();
    context.moveTo(0, 278);
    context.quadraticCurveTo(155, 220, 300, 276);
    context.quadraticCurveTo(470, 208, 620, 270);
    context.quadraticCurveTo(790, 212, 960, 264);
    context.lineTo(960, 360);
    context.lineTo(0, 360);
    context.closePath();
    context.fill();

    // Build broad, stepped terrace bands across the garden floor.
    context.fillStyle = "#728d61";
    context.beginPath();
    context.moveTo(0, 360);
    context.lineTo(960, 360);
    context.lineTo(960, 510);
    context.quadraticCurveTo(820, 488, 660, 510);
    context.quadraticCurveTo(500, 532, 340, 508);
    context.quadraticCurveTo(170, 484, 0, 512);
    context.closePath();
    context.fill();

    context.fillStyle = "#91a276";
    context.fillRect(0, 360, 960, 18);
    context.fillStyle = "#536b4d";
    context.fillRect(0, 378, 960, 7);

    // Moss-covered retaining edges separate the miniature terraces.
    context.fillStyle = "#668b54";
    context.beginPath();
    context.moveTo(0, 420);
    context.quadraticCurveTo(180, 398, 350, 424);
    context.quadraticCurveTo(520, 448, 700, 418);
    context.quadraticCurveTo(830, 398, 960, 420);
    context.lineTo(960, 445);
    context.quadraticCurveTo(820, 426, 700, 442);
    context.quadraticCurveTo(520, 472, 350, 448);
    context.quadraticCurveTo(180, 424, 0, 446);
    context.closePath();
    context.fill();

    context.fillStyle = "#9ba58a";
    context.fillRect(0, 444, 960, 66);

    context.fillStyle = "#65705f";
    context.beginPath();
    context.moveTo(0, 510);
    context.quadraticCurveTo(170, 492, 340, 510);
    context.quadraticCurveTo(520, 528, 700, 506);
    context.quadraticCurveTo(830, 494, 960, 510);
    context.lineTo(960, 540);
    context.lineTo(0, 540);
    context.closePath();
    context.fill();

    // Draw the bonsai trunk using a slightly curved shape.
    context.strokeStyle = "#72523a";
    context.lineWidth = 22;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(230, 420);
    context.bezierCurveTo(220, 365, 250, 320, 225, 265);
    context.bezierCurveTo(205, 220, 230, 180, 260, 150);
    context.stroke();

    // Draw curved branches extending from the trunk.
    context.lineWidth = 11;
    context.beginPath();
    context.moveTo(235, 290);
    context.quadraticCurveTo(185, 250, 135, 255);
    context.moveTo(240, 225);
    context.quadraticCurveTo(280, 175, 340, 185);
    context.moveTo(250, 180);
    context.quadraticCurveTo(215, 125, 170, 115);
    context.moveTo(258, 150);
    context.quadraticCurveTo(300, 105, 350, 115);
    context.stroke();

    // Draw circular clusters of green leaves.
    context.fillStyle = "#2f6a3d";

    context.beginPath();
    context.arc(125, 245, 48, 0, Math.PI * 2);
    context.arc(170, 205, 54, 0, Math.PI * 2);
    context.arc(220, 175, 50, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#3f7d48";

    context.beginPath();
    context.arc(300, 175, 52, 0, Math.PI * 2);
    context.arc(350, 120, 46, 0, Math.PI * 2);
    context.arc(285, 105, 48, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#5a9654";
    context.beginPath();
    context.arc(205, 115, 44, 0, Math.PI * 2);
    context.arc(150, 155, 40, 0, Math.PI * 2);
    context.fill();

    // Draw a small ceramic pot at the base of the trunk.
    context.fillStyle = "#8e5a3c";
    context.fillRect(175, 410, 110, 62);

    context.fillStyle = "#70442f";
    context.fillRect(160, 400, 140, 18);

    // Draw a highlight to make the pot look slightly dimensional.
    context.fillStyle = "#ad7350";
    context.fillRect(188, 420, 18, 52);

    // Draw an irregular stone with a soft shadow beneath it.
    function drawStone(centerX, groundY, width, height, baseColor, highlightColor) {
        context.save();

        // A soft oval shadow makes the stone look like it rests on the ground.
        context.fillStyle = "rgba(40, 48, 34, 0.28)";
        context.beginPath();
        context.ellipse(centerX + 4, groundY + 3, width * 0.55, height * 0.22, 0, 0, Math.PI * 2);
        context.fill();

        // Use curved sides to create a natural, uneven stone shape.
        context.fillStyle = baseColor;
        context.beginPath();
        context.moveTo(centerX - width * 0.48, groundY);
        context.quadraticCurveTo(centerX - width * 0.58, groundY - height * 0.55, centerX - width * 0.22, groundY - height);
        context.quadraticCurveTo(centerX + width * 0.18, groundY - height * 1.12, centerX + width * 0.48, groundY - height * 0.52);
        context.quadraticCurveTo(centerX + width * 0.58, groundY - height * 0.12, centerX + width * 0.35, groundY);
        context.quadraticCurveTo(centerX - width * 0.05, groundY + height * 0.08, centerX - width * 0.48, groundY);
        context.closePath();
        context.fill();

        // Add a small lighter area to suggest reflected garden light.
        context.fillStyle = highlightColor;
        context.globalAlpha = 0.45;
        context.beginPath();
        context.ellipse(
            centerX - width * 0.14,
            groundY - height * 0.65,
            width * 0.20,
            height * 0.14,
            -0.25,
            0,
            Math.PI * 2
        );
        context.fill();

        context.restore();
    }

    // Place five differently sized grey and brown stones across the garden ground.
    drawStone(420, 455, 68, 42, "#8f9188", "#d0d1c7");
    drawStone(520, 490, 92, 54, "#77766f", "#bbbcae");
    drawStone(650, 438, 56, 34, "#a18e79", "#d5c6b1");
    drawStone(760, 478, 78, 46, "#7d8580", "#bec4bb");
    drawStone(860, 420, 48, 30, "#9a7d62", "#cdbda7");

    // Soft moss, gravel, and small shrubs add natural terrace detail.
    function drawMossPatch(centerX, groundY, width) {
        context.save();
        context.fillStyle = "rgba(74, 121, 62, 0.72)";
        context.beginPath();
        context.ellipse(centerX, groundY, width * 0.5, 9, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = "rgba(129, 156, 79, 0.82)";
        for (let index = 0; index < 9; index++) {
            const offset = (index - 4) * (width / 10);
            context.beginPath();
            context.arc(
                centerX + offset,
                groundY - (index % 3) * 2,
                4 + (index % 2),
                0,
                Math.PI * 2
            );
            context.fill();
        }
        context.restore();
    }

    function drawGravelArea(startX, topY, width, height) {
        context.save();
        context.fillStyle = "rgba(183, 180, 155, 0.72)";
        context.beginPath();
        context.ellipse(startX + width * 0.5, topY + height * 0.5,
            width * 0.5, height * 0.5, 0, 0, Math.PI * 2);
        context.fill();

        const gravelColors = ["#b7b09c", "#817f70", "#c8c2aa", "#969785"];
        for (let row = 0; row < 4; row++) {
            for (let column = 0; column < Math.floor(width / 18); column++) {
                const pebbleX = startX + 9 + column * 18 + (row % 2) * 7;
                const pebbleY = topY + 7 + row * 11;
                context.fillStyle = gravelColors[(row + column) % gravelColors.length];
                context.beginPath();
                context.ellipse(pebbleX, pebbleY, 3.2, 2.1,
                    (row + column) * 0.4, 0, Math.PI * 2);
                context.fill();
            }
        }
        context.restore();
    }

    drawMossPatch(325, 433, 86);
    drawMossPatch(612, 455, 74);
    drawMossPatch(820, 402, 58);
    drawMossPatch(930, 490, 82);
    drawGravelArea(340, 462, 150, 38);
    drawGravelArea(780, 475, 130, 34);

    function drawSmallBonsai(centerX, baseY, scale) {
        context.save();

        context.fillStyle = "rgba(45, 61, 38, 0.20)";
        context.beginPath();
        context.ellipse(centerX, baseY + 5, 28 * scale, 6 * scale,
            0, 0, Math.PI * 2);
        context.fill();

        context.fillStyle = "#6f5038";
        context.fillRect(centerX - 19 * scale, baseY - 7 * scale,
            38 * scale, 8 * scale);
        context.fillStyle = "#96704e";
        context.beginPath();
        context.moveTo(centerX - 15 * scale, baseY - 20 * scale);
        context.lineTo(centerX + 15 * scale, baseY - 20 * scale);
        context.lineTo(centerX + 11 * scale, baseY - 7 * scale);
        context.lineTo(centerX - 11 * scale, baseY - 7 * scale);
        context.closePath();
        context.fill();

        context.strokeStyle = "#73523a";
        context.lineWidth = 5 * scale;
        context.lineCap = "round";
        context.beginPath();
        context.moveTo(centerX, baseY - 20 * scale);
        context.bezierCurveTo(centerX - 3 * scale, baseY - 43 * scale,
            centerX + 8 * scale, baseY - 57 * scale,
            centerX - 2 * scale, baseY - 74 * scale);
        context.stroke();

        context.lineWidth = 3 * scale;
        context.beginPath();
        context.moveTo(centerX - 1 * scale, baseY - 48 * scale);
        context.quadraticCurveTo(centerX - 20 * scale, baseY - 58 * scale,
            centerX - 30 * scale, baseY - 50 * scale);
        context.moveTo(centerX + 1 * scale, baseY - 58 * scale);
        context.quadraticCurveTo(centerX + 18 * scale, baseY - 68 * scale,
            centerX + 27 * scale, baseY - 62 * scale);
        context.stroke();

        const clusters = [
            { x: -28, y: -53, rx: 20, ry: 10, color: "#4f7d48" },
            { x: -10, y: -68, rx: 23, ry: 12, color: "#679151" },
            { x: 16, y: -61, rx: 21, ry: 11, color: "#557f48" },
            { x: 2, y: -82, rx: 18, ry: 9, color: "#789d5d" }
        ];
        for (const cluster of clusters) {
            context.fillStyle = cluster.color;
            context.beginPath();
            context.ellipse(
                centerX + cluster.x * scale,
                baseY + cluster.y * scale,
                cluster.rx * scale,
                cluster.ry * scale,
                0,
                0,
                Math.PI * 2
            );
            context.fill();
        }

        context.restore();
    }

    drawSmallBonsai(70, 415, 0.72);
    drawSmallBonsai(925, 398, 0.68);

    // Draw a wooden platform with simple grain marks.
    function drawWoodPlatform(startX, topY, width, height) {
        context.save();

        // A small dark shadow gives the platform a resting position.
        context.fillStyle = "rgba(40, 48, 34, 0.24)";
        context.fillRect(startX + 5, topY + height + 3, width, 6);

        // Draw the brown wooden top and darker side.
        context.fillStyle = "#75513a";
        context.beginPath();
        context.moveTo(startX, topY);
        context.lineTo(startX + width - 8, topY);
        context.lineTo(startX + width, topY + height - 5);
        context.lineTo(startX + width - 12, topY + height);
        context.lineTo(startX + 6, topY + height);
        context.lineTo(startX, topY + height - 6);
        context.closePath();
        context.fill();

        context.fillStyle = "#533928";
        context.fillRect(startX + 6, topY + height - 7, width - 18, 7);

        // Short uneven lines suggest natural wood grain.
        context.strokeStyle = "#a17750";
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(startX + 18, topY + 8);
        context.lineTo(startX + 62, topY + 6);
        context.moveTo(startX + 78, topY + 13);
        context.lineTo(startX + 128, topY + 10);
        context.moveTo(startX + 145, topY + 7);
        context.lineTo(startX + width - 18, topY + 9);
        context.stroke();

        context.restore();
    }

    // Draw a grey stone platform with small surface cracks.
    function drawStonePlatform(startX, topY, width, height) {
        context.save();

        // Shadow beneath the stone platform.
        context.fillStyle = "rgba(40, 48, 34, 0.25)";
        context.fillRect(startX + 8, topY + height + 3, width - 12, 6);

        // Draw an uneven stone block shape.
        context.fillStyle = "#85877f";
        context.beginPath();
        context.moveTo(startX + 6, topY);
        context.lineTo(startX + width - 10, topY);
        context.lineTo(startX + width, topY + height - 8);
        context.lineTo(startX + width - 7, topY + height);
        context.lineTo(startX + 10, topY + height);
        context.lineTo(startX, topY + height - 8);
        context.closePath();
        context.fill();

        context.fillStyle = "#686b65";
        context.fillRect(startX + 10, topY + height - 8, width - 20, 8);

        // Lighter patches and cracks add a natural stone texture.
        context.fillStyle = "rgba(205, 207, 198, 0.55)";
        context.beginPath();
        context.ellipse(startX + width * 0.28, topY + 10, 18, 5, -0.12, 0, Math.PI * 2);
        context.fill();

        context.strokeStyle = "#5d6059";
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(startX + width * 0.55, topY + 4);
        context.lineTo(startX + width * 0.60, topY + 11);
        context.lineTo(startX + width * 0.57, topY + 16);
        context.moveTo(startX + width * 0.78, topY + 5);
        context.lineTo(startX + width * 0.74, topY + 12);
        context.stroke();

        context.restore();
    }

    // Level-specific platform nodes keep both stages playable on the same canvas.
    if (adventureLevel === 1) {
        drawStonePlatform(390, 352, 180, 30);
        drawWoodPlatform(560, 280, 190, 26);
        drawStonePlatform(730, 205, 170, 30);
    } else {
        drawStonePlatform(310, 352, 210, 30);
        drawWoodPlatform(530, 280, 190, 26);
        drawStonePlatform(730, 205, 170, 30);

        context.save();
        context.fillStyle = "rgba(61, 73, 56, 0.72)";
        context.font = "bold 11px Georgia";
        context.textAlign = "center";
        context.fillText("NODE 1", 415, 344);
        context.fillText("NODE 2", 625, 272);
        context.fillText("DESTINATION", 815, 197);
        context.restore();
    }

    // Draw one transparent glass bridge between two platforms.
    function drawGlassBridge(startX, startY, endX, endY, bridgeWidth, time) {
        context.save();

        // A light cyan fill creates a see-through glass surface.
        context.fillStyle = "rgba(150, 225, 235, 0.42)";
        context.beginPath();
        context.moveTo(startX, startY - bridgeWidth / 2);
        context.lineTo(endX, endY - bridgeWidth / 2);
        context.lineTo(endX, endY + bridgeWidth / 2);
        context.lineTo(startX, startY + bridgeWidth / 2);
        context.closePath();
        context.fill();

        // Thin borders make the glass edges visible.
        context.strokeStyle = "rgba(210, 248, 250, 0.90)";
        context.lineWidth = 2;
        context.stroke();

        // Add a subtle light reflection along the bridge.
        context.strokeStyle = "rgba(238, 255, 255, 0.65)";
        context.lineWidth = 1;
        context.beginPath();
        context.moveTo(startX, startY - bridgeWidth / 2 + 4);
        context.lineTo(endX, endY - bridgeWidth / 2 + 4);
        context.stroke();

        // When all cross-filters align at 45 degrees, reveal the hidden blue
        // birefringence pattern inside only this transparent bridge.
        if (getCrossFilterAlignment()) {
            const bridgeLength = Math.hypot(endX - startX, endY - startY);
            const bridgeAngle = Math.atan2(endY - startY, endX - startX);

            context.save();
            context.translate(startX, startY);
            context.rotate(bridgeAngle);
            if (adventureLevel === 1) {
                context.shadowColor = "rgba(94, 205, 226, 0.75)";
                context.shadowBlur = 12;
            }

            context.beginPath();
            context.rect(0, -bridgeWidth / 2, bridgeLength, bridgeWidth);
            context.clip();

            // Broad blue bands give the pattern a clear polariscope-like glow.
            context.globalAlpha = 0.82;
            context.strokeStyle = "#1e76d5";
            context.lineWidth = 3;
            context.beginPath();
            for (let position = 8; position < bridgeLength + 8; position += 12) {
                context.moveTo(position - 5, -bridgeWidth * 0.58);
                context.quadraticCurveTo(
                    position,
                    0,
                    position + 5,
                    bridgeWidth * 0.58
                );
            }
            context.stroke();

            // A second cyan-blue family of curves makes the stress fringes
            // intersect clearly instead of appearing as a faint reflection.
            context.strokeStyle = "#72c8ee";
            context.lineWidth = 2;
            context.beginPath();
            for (let position = -2; position < bridgeLength + 10; position += 14) {
                context.moveTo(position, bridgeWidth * 0.52);
                context.quadraticCurveTo(
                    position + 8,
                    0,
                    position + 16,
                    -bridgeWidth * 0.52
                );
            }
            context.stroke();

            if (adventureLevel === 2) {
                context.strokeStyle = "#d7f6ef";
                context.globalAlpha = 0.82;
                context.lineWidth = 1.5;
                context.beginPath();
                for (let position = 0; position < bridgeLength; position += 18) {
                    context.moveTo(position, -bridgeWidth * 0.48);
                    context.quadraticCurveTo(
                        position + bridgeWidth,
                        0,
                        position,
                        bridgeWidth * 0.48
                    );
                }
                context.stroke();

                context.strokeStyle = "#6ba6dd";
                context.globalAlpha = 0.72;
                context.lineWidth = 2;
                context.beginPath();
                for (let radius = 8; radius < bridgeLength * 0.7; radius += 16) {
                    context.arc(bridgeLength * 0.5, 0, radius, 0.35, Math.PI - 0.35);
                }
                context.stroke();
            }

            context.strokeStyle = "#b9efff";
            context.globalAlpha = 0.9;
            context.lineWidth = 1;
            context.beginPath();
            for (let position = 4; position < bridgeLength; position += 24) {
                context.moveTo(position - 3, -bridgeWidth * 0.48);
                context.lineTo(position + 3, bridgeWidth * 0.48);
            }
            context.stroke();

            context.globalAlpha = 1;
            context.restore();
        }

        // Level 2 may reuse the moving color barriers. Level 1 keeps the route
        // calm and free of moving obstacles.
        if (adventureLevel === 2) {
            const bridgeLength = Math.hypot(endX - startX, endY - startY);
            const bridgeAngle = Math.atan2(endY - startY, endX - startX);
            const cycleDuration = 2400;
            const cyclePosition = (time % cycleDuration) / cycleDuration;
            const barrierColors = [
                { fill: "#ef3f45", glow: "rgba(239, 63, 69, 0.55)" },
                { fill: "#f2b84b", glow: "rgba(242, 184, 75, 0.55)" },
                { fill: "#4bcbd6", glow: "rgba(75, 203, 214, 0.55)" }
            ];
            const cycleIndex = Math.floor((time % cycleDuration) / (cycleDuration / 3));
            const movingPosition = (cyclePosition * (bridgeLength + 32) - 16);

            context.save();
            context.translate(startX, startY);
            context.rotate(bridgeAngle);
            context.beginPath();
            context.rect(0, -bridgeWidth / 2, bridgeLength, bridgeWidth);
            context.clip();

            const barriers = [
                { position: movingPosition, colorIndex: cycleIndex },
                { position: movingPosition - bridgeLength * 0.5, colorIndex: (cycleIndex + 1) % 3 },
                { position: movingPosition - bridgeLength, colorIndex: (cycleIndex + 2) % 3 }
            ];

            for (const barrier of barriers) {
                if (barrier.position < -12 || barrier.position > bridgeLength + 12) {
                    continue;
                }

                const barrierColor = barrierColors[barrier.colorIndex];
                context.save();
                context.shadowColor = barrierColor.glow;
                context.shadowBlur = 8;
                context.fillStyle = barrierColor.fill;
                context.beginPath();
                context.moveTo(barrier.position - 7, -bridgeWidth * 0.72);
                context.lineTo(barrier.position + 7, -bridgeWidth * 0.72);
                context.lineTo(barrier.position + 4, bridgeWidth * 0.72);
                context.lineTo(barrier.position - 4, bridgeWidth * 0.72);
                context.closePath();
                context.fill();
                context.restore();

                context.strokeStyle = "rgba(255, 255, 255, 0.88)";
                context.lineWidth = 1.5;
                context.beginPath();
                context.moveTo(barrier.position, -bridgeWidth * 0.58);
                context.lineTo(barrier.position, bridgeWidth * 0.58);
                context.stroke();
            }

            context.restore();
        }

        // Smooth, reusable branch-knots move only when Level 2 is active.
        if (adventureLevel === 2) {
            const knots = getBranchKnotPositions(startX, startY, endX, endY, time);

            for (const knot of knots) {
                context.save();
                context.translate(knot.x, knot.y);
                context.rotate(Math.atan2(endY - startY, endX - startX) +
                    Math.sin(time * 0.003) * 0.18);

                context.fillStyle = "rgba(44, 37, 27, 0.30)";
                context.beginPath();
                context.ellipse(3, knot.radius * 0.75, knot.radius * 1.05, 4, 0, 0, Math.PI * 2);
                context.fill();

                context.fillStyle = "#72513a";
                context.beginPath();
                context.moveTo(-knot.radius, -4);
                context.quadraticCurveTo(-knot.radius * 0.3, -knot.radius,
                    knot.radius * 0.8, -knot.radius * 0.65);
                context.quadraticCurveTo(knot.radius * 1.12, 0,
                    knot.radius * 0.55, knot.radius * 0.72);
                context.quadraticCurveTo(-knot.radius * 0.35, knot.radius,
                    -knot.radius, 4);
                context.closePath();
                context.fill();

                context.strokeStyle = "#3f3327";
                context.lineWidth = 2;
                context.beginPath();
                context.moveTo(-knot.radius * 0.7, -2);
                context.quadraticCurveTo(0, knot.radius * 0.35,
                    knot.radius * 0.55, -knot.radius * 0.42);
                context.moveTo(-knot.radius * 0.42, 4);
                context.quadraticCurveTo(2, -knot.radius * 0.18,
                    knot.radius * 0.72, knot.radius * 0.25);
                context.stroke();

                context.restore();
            }
        }

        context.restore();
    }

    // Level 1 uses one clear main bridge; Level 2 may use its two-part route.
    for (const bridge of getActiveBridgePaths()) {
        drawGlassBridge(
            bridge.startX,
            bridge.startY,
            bridge.endX,
            bridge.endY,
            16,
            time
        );
    }

    // Draw rotating canopy-pruning cross-filter arrays above the bridges.
    // These are visual inspection elements and do not alter bridge or platform
    // collision boundaries.
    function drawCanopyFilterArray(startX, startY, endX, endY) {
        context.save();

        const bridgeLength = Math.hypot(endX - startX, endY - startY);
        const normalX = (endY - startY) / bridgeLength;
        const normalY = -(endX - startX) / bridgeLength;
        const positions = [0.20, 0.50, 0.80];

        for (let index = 0; index < positions.length; index++) {
            const position = positions[index];
            const centerX = startX + (endX - startX) * position +
                normalX * 34;
            const centerY = startY + (endY - startY) * position +
                normalY * 34;
            const radius = index === 1 ? 12 : 10;

            context.save();
            context.translate(centerX, centerY);
            const filterAngle = normalizeAngle(crossFilters.angle);
            context.rotate(filterAngle * Math.PI / 180);

            filterPositions.push({
                x: centerX,
                y: centerY,
                radius
            });

            context.fillStyle = getCrossFilterAlignment()
                ? "rgba(255, 225, 94, 0.92)"
                : "rgba(224, 190, 64, 0.78)";
            context.beginPath();
            context.arc(0, 0, radius, 0, Math.PI * 2);
            context.fill();

            context.strokeStyle = getCrossFilterAlignment() ? "#ffdc55" : "#e0b52f";
            context.lineWidth = 2;
            context.beginPath();
            context.arc(0, 0, radius, 0, Math.PI * 2);
            context.moveTo(-radius + 2, 0);
            context.lineTo(radius - 2, 0);
            context.moveTo(0, -radius + 2);
            context.lineTo(0, radius - 2);
            context.stroke();

            context.strokeStyle = "rgba(57, 88, 74, 0.82)";
            context.lineWidth = 1.5;
            context.beginPath();
            context.moveTo(-radius * 0.55, -radius * 0.55);
            context.lineTo(radius * 0.55, radius * 0.55);
            context.moveTo(radius * 0.55, -radius * 0.55);
            context.lineTo(-radius * 0.55, radius * 0.55);
            context.stroke();

            // A short arrow makes the shared rotation direction easy to see.
            context.strokeStyle = "#fff7c2";
            context.fillStyle = "#fff7c2";
            context.lineWidth = 1.5;
            context.beginPath();
            context.moveTo(0, 0);
            context.lineTo(radius * 0.72, 0);
            context.stroke();
            context.beginPath();
            context.moveTo(radius * 0.72, 0);
            context.lineTo(radius * 0.45, -3.5);
            context.lineTo(radius * 0.45, 3.5);
            context.closePath();
            context.fill();

            context.restore();
        }

        context.restore();
    }

    filterPositions.length = 0;
    for (const bridge of getActiveBridgePaths()) {
        drawCanopyFilterArray(
            bridge.startX,
            bridge.startY,
            bridge.endX,
            bridge.endY
        );
    }

    // A quiet in-world guide identifies the safe Level 1 route.
    if (adventureLevel === 1) {
        context.save();
        const aligned = getCrossFilterAlignment();

        context.fillStyle = "rgba(239, 240, 215, 0.96)";
        context.strokeStyle = aligned
            ? "rgba(72, 166, 157, 0.96)"
            : "rgba(154, 103, 37, 0.96)";
        context.lineWidth = 2;
        context.fillRect(300, 116, 360, 38);
        context.strokeRect(301, 117, 358, 36);
        context.fillStyle = aligned ? "#26766f" : "#173e2d";
        context.font = "bold 15px Georgia";
        context.textAlign = "center";
        context.fillText(
            aligned
                ? "45° ALIGNED — CROSS THE BRIDGE"
                : "ALIGN CROSS-FILTERS TO 45° BEFORE CROSSING",
            480,
            140
        );

        context.strokeStyle = aligned
            ? "rgba(137, 229, 226, 0.96)"
            : "rgba(238, 255, 231, 0.88)";
        context.fillStyle = aligned
            ? "rgba(137, 229, 226, 0.96)"
            : "rgba(238, 255, 231, 0.96)";
        context.lineWidth = 2;
        context.setLineDash([7, 8]);
        context.beginPath();
        context.moveTo(600, 326);
        context.quadraticCurveTo(675, 280, 760, 222);
        context.stroke();
        context.setLineDash([]);

        for (const marker of [
            { x: 625, y: 306 },
            { x: 680, y: 264 },
            { x: 735, y: 225 }
        ]) {
            context.beginPath();
            context.arc(marker.x, marker.y, 4.5, 0, Math.PI * 2);
            context.fill();
        }

        context.translate(715, 185);
        context.fillStyle = "#173e2d";
        context.font = "bold 12px Georgia";
        context.textAlign = "center";
        context.fillText(
            levelOneCompleted
                ? "LEVEL 1 COMPLETED"
                : aligned
                    ? "SAFE ROUTE"
                    : "ALIGN 45 deg",
            0,
            0
        );
        context.restore();
    }

    if (adventureLevel === 2) {
        context.save();
        const aligned = getCrossFilterAlignment();
        context.strokeStyle = aligned
            ? "rgba(137, 229, 226, 0.96)"
            : "rgba(238, 255, 231, 0.72)";
        context.lineWidth = 2;
        context.setLineDash([5, 7]);
        context.beginPath();
        context.moveTo(505, 346);
        context.quadraticCurveTo(555, 320, 600, 280);
        context.quadraticCurveTo(650, 240, 770, 205);
        context.stroke();
        context.setLineDash([]);
        context.fillStyle = aligned ? "#91ded1" : "#edf2dc";
        for (const marker of [
            { x: 555, y: 318 },
            { x: 625, y: 268 },
            { x: 705, y: 235 }
        ]) {
            context.beginPath();
            context.arc(marker.x, marker.y, 4, 0, Math.PI * 2);
            context.fill();
        }
        context.restore();
    }

    // Centralized HUD: this is redrawn from the live game state every frame.
    function drawHud(time) {
        const hud = getHudState(time);
        const aligned = hud.filterAlignment === "ALIGNED";
        const completed = adventureLevel === 1
            ? levelOneCompleted
            : levelTwoCompleted;

        context.save();
        context.translate(18, 18);
        context.fillStyle = adventureLevel === 1
            ? "rgba(239, 240, 215, 0.94)"
            : "rgba(30, 66, 49, 0.94)";
        context.fillRect(0, 0, 330, 172);
        context.strokeStyle = adventureLevel === 1
            ? "rgba(49, 93, 66, 0.72)"
            : "rgba(190, 224, 194, 0.78)";
        context.lineWidth = 2;
        context.strokeRect(1, 1, 328, 170);

        context.textAlign = "left";
        context.fillStyle = adventureLevel === 1 ? "#173e2d" : "#edf2dc";
        context.font = "bold 13px Georgia";
        context.fillText(
            `LEVEL ${hud.level} - ${completed ? "COMPLETED" : "IN PROGRESS"}`,
            14,
            20
        );

        context.font = "11px Georgia";
        const rows = [
            {
                text: `POLARISCOPE: ${hud.filterAngle}° / 45° - ${hud.filterAlignment}`,
                color: aligned
                    ? (adventureLevel === 1 ? "#26766f" : "#91ded1")
                    : (adventureLevel === 1 ? "#526b57" : "#dce9ca")
            },
            {
                text: `STRESS PATTERNS: ${hud.stressPatterns}`,
                color: aligned
                    ? (adventureLevel === 1 ? "#26766f" : "#91ded1")
                    : (adventureLevel === 1 ? "#526b57" : "#dce9ca")
            },
            {
                text: `SAFE PATH: ${hud.safePath}`,
                color: hud.safePath.startsWith("COMPLETED") || hud.safePath.startsWith("OPEN")
                    ? (adventureLevel === 1 ? "#26766f" : "#91ded1")
                    : (adventureLevel === 1 ? "#9a6725" : "#f0c45c")
            },
            {
                text: `NODE PROGRESS: ${hud.nodeProgress}`,
                color: adventureLevel === 1
                    ? "#526b57"
                    : (levelTwoCompleted ? "#91ded1" : "#dce9ca")
            },
            {
                text: `COLOR BARRIERS: ${hud.colorBarriers}`,
                color: adventureLevel === 1
                    ? "#526b57"
                    : (colorBarrierCollision ? "#ef3f45" : "#dce9ca")
            },
            {
                text: `BRANCH KNOTS: ${hud.branchKnots}`,
                color: branchKnotCollision
                    ? "#ef3f45"
                    : (adventureLevel === 1 ? "#526b57" : "#91ded1")
            },
            {
                text: `BARRIER COLLISION: ${hud.barrierCollision}`,
                color: colorBarrierCollision
                    ? "#ef3f45"
                    : (adventureLevel === 1 ? "#526b57" : "#91ded1")
            }
        ];

        rows.forEach((row, index) => {
            context.fillStyle = row.color;
            context.fillText(row.text, 14, 42 + index * 18);
        });

        context.fillStyle = adventureLevel === 1 ? "#d0d6b8" : "#a8b69b";
        context.fillRect(14, 158, 302, 7);
        context.fillStyle = aligned
            ? "#48a69d"
            : "#d2b64f";
        const angleDistance = Math.min(
            Math.abs(hud.filterAngle - 45),
            360 - Math.abs(hud.filterAngle - 45)
        );
        context.fillRect(
            14,
            158,
            302 * Math.max(0, 1 - angleDistance / 45),
            7
        );
        context.restore();
    }

    drawHud(time);

    // Compact cross-filter dial: mouse drag/wheel or Q/E rotate the filters.
    function drawCrossFilterDial() {
        context.save();
        context.translate(884, 72);

        context.fillStyle = "rgba(236, 240, 216, 0.82)";
        context.beginPath();
        context.arc(0, 0, 28, 0, Math.PI * 2);
        context.fill();

        context.strokeStyle = getCrossFilterAlignment() ? "#f2d35c" : "#526b57";
        context.lineWidth = 3;
        context.beginPath();
        context.arc(0, 0, 28, 0, Math.PI * 2);
        context.stroke();

        context.save();
        const dialAngle = normalizeAngle(crossFilters.angle);
        context.rotate(dialAngle * Math.PI / 180);
        context.strokeStyle = "#e0b52f";
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(-20, 0);
        context.lineTo(20, 0);
        context.moveTo(0, -20);
        context.lineTo(0, 20);
        context.stroke();

        context.fillStyle = "#fff7c2";
        context.beginPath();
        context.moveTo(20, 0);
        context.lineTo(13, -4);
        context.lineTo(13, 4);
        context.closePath();
        context.fill();
        context.restore();

        context.fillStyle = "#173e2d";
        context.font = "bold 12px Georgia";
        context.textAlign = "center";
        context.fillText(`${Math.round(dialAngle)} deg`, 0, 43);

        context.restore();
    }

    drawCrossFilterDial();

    const levelCompleted = adventureLevel === 1
        ? levelOneCompleted
        : levelTwoCompleted;

    if (levelCompleted && !gameOver) {
        context.save();
        context.fillStyle = "rgba(7, 28, 21, 0.72)";
        context.fillRect(0, 0, canvas.width, canvas.height);

        context.fillStyle = "rgba(239, 240, 215, 0.98)";
        context.strokeStyle = "#72cfc1";
        context.lineWidth = 5;
        context.fillRect(248, 176, 464, 188);
        context.strokeRect(251, 179, 458, 182);

        context.textAlign = "center";
        context.fillStyle = "#173e2d";
        context.font = "bold 42px Georgia";
        context.fillText("LEVEL " + adventureLevel + " COMPLETED", 480, 282);
        context.font = "16px Georgia";
        context.fillText("Press 1 or 2 to select a level  •  Press R to replay", 480, 326);
        context.restore();
    }

    if (gameOver) {
        context.save();
        context.fillStyle = "rgba(7, 28, 21, 0.78)";
        context.fillRect(0, 0, canvas.width, canvas.height);

        context.fillStyle = "rgba(239, 240, 215, 0.96)";
        context.strokeStyle = "#ef3f45";
        context.lineWidth = 4;
        context.fillRect(280, 190, 400, 160);
        context.strokeRect(282, 192, 396, 156);

        context.fillStyle = "#173e2d";
        context.textAlign = "center";
        context.font = "bold 38px Georgia";
        context.fillText("GAME OVER", 480, 246);
        context.font = "bold 18px Georgia";
        context.fillText("YOU LOST", 480, 282);
        context.font = "16px Georgia";
        context.fillText(gameOverReason, 480, 302);
        context.font = "16px Georgia";
        context.fillText("Press R to restart Level " + adventureLevel, 480, 318);
        context.restore();
    }

    // Draw a small patch of pointed grass blades.
    function drawGrassPatch(centerX, groundY, bladeCount, width, height) {
        context.save();

        for (let blade = 0; blade < bladeCount; blade++) {
            const offset = (blade - (bladeCount - 1) / 2) * (width / bladeCount);
            const bladeHeight = height * (0.75 + (blade % 3) * 0.12);

            context.fillStyle = blade % 2 === 0 ? "#3f7545" : "#557f48";
            context.beginPath();
            context.moveTo(centerX + offset - 3, groundY);
            context.quadraticCurveTo(
                centerX + offset,
                groundY - bladeHeight,
                centerX + offset + 5,
                groundY
            );
            context.closePath();
            context.fill();
        }

        context.restore();
    }

    // Draw a decorative plant with round leaves and a natural stem.
    function drawPlant(centerX, groundY, height, color) {
        context.save();

        context.strokeStyle = "#557846";
        context.lineWidth = 4;
        context.beginPath();
        context.moveTo(centerX, groundY);
        context.quadraticCurveTo(centerX - 4, groundY - height * 0.55, centerX, groundY - height);
        context.stroke();

        context.fillStyle = color;
        context.beginPath();
        context.ellipse(centerX - 12, groundY - height * 0.48, 11, 6, -0.55, 0, Math.PI * 2);
        context.ellipse(centerX + 12, groundY - height * 0.62, 12, 7, 0.55, 0, Math.PI * 2);
        context.ellipse(centerX - 8, groundY - height * 0.78, 9, 5, -0.75, 0, Math.PI * 2);
        context.fill();

        context.restore();
    }

    // Add several grass and plant clusters around the open garden ground.
    drawGrassPatch(70, 510, 7, 42, 34);
    drawGrassPatch(330, 500, 6, 38, 30);
    drawGrassPatch(615, 510, 8, 50, 36);
    drawGrassPatch(925, 470, 7, 44, 32);

    drawPlant(105, 490, 42, "#6a9655");
    drawPlant(355, 478, 36, "#7fa268");
    drawPlant(690, 500, 48, "#608b50");
    drawPlant(900, 510, 40, "#819d65");

    // Draw a small garden adventurer standing on the starting wooden platform.
    function drawPlayer(centerX, platformTopY) {
        context.save();

        // Soft shadow beneath the character.
        context.fillStyle = "rgba(40, 48, 34, 0.28)";
        context.beginPath();
        context.ellipse(centerX, platformTopY + 3, 18, 5, 0, 0, Math.PI * 2);
        context.fill();

        // Brown boots keep the character grounded on the wooden platform.
        context.fillStyle = "#5a4434";
        context.fillRect(centerX - 11, platformTopY - 10, 8, 10);
        context.fillRect(centerX + 3, platformTopY - 10, 8, 10);

        // Green tunic gives the explorer a bonsai-garden colour theme.
        context.fillStyle = "#557a48";
        context.beginPath();
        context.moveTo(centerX - 13, platformTopY - 38);
        context.lineTo(centerX + 13, platformTopY - 38);
        context.lineTo(centerX + 16, platformTopY - 12);
        context.lineTo(centerX - 16, platformTopY - 12);
        context.closePath();
        context.fill();

        // Warm-brown belt across the tunic.
        context.fillStyle = "#806044";
        context.fillRect(centerX - 15, platformTopY - 20, 30, 5);

        // Small round head and simple face.
        context.fillStyle = "#d7b58c";
        context.beginPath();
        context.arc(centerX, platformTopY - 50, 11, 0, Math.PI * 2);
        context.fill();

        context.fillStyle = "#2f392f";
        context.beginPath();
        context.arc(centerX - 4, platformTopY - 52, 1.2, 0, Math.PI * 2);
        context.arc(centerX + 4, platformTopY - 52, 1.2, 0, Math.PI * 2);
        context.fill();

        // Wide leaf-green hat suited to a miniature garden explorer.
        context.fillStyle = "#47765a";
        context.beginPath();
        context.ellipse(centerX, platformTopY - 61, 18, 5, 0, 0, Math.PI * 2);
        context.fill();
        context.fillRect(centerX - 8, platformTopY - 70, 16, 10);

        context.restore();
    }

    // Draw the player at the starting position on the wooden platform.
    drawPlayer(playerX, playerY);

    // Draw a few small leaves that float gently through the garden.
    function drawMovingLeaves(time) {
        const seconds = time / 1000;
        const leaves = [
            { x: 170, y: 82, size: 7, speed: 0.9, color: "#6f9f62" },
            { x: 330, y: 145, size: 8, speed: 1.2, color: "#84a96d" },
            { x: 470, y: 105, size: 6, speed: 0.7, color: "#557f48" },
            { x: 610, y: 170, size: 7, speed: 1.0, color: "#729858" },
            { x: 800, y: 95, size: 6, speed: 0.8, color: "#90ad78" }
        ];

        for (const leaf of leaves) {
            const wave = Math.sin(seconds * leaf.speed) * 12;
            const lift = Math.cos(seconds * leaf.speed * 0.7) * 5;

            context.save();
            context.translate(leaf.x + wave, leaf.y + lift);
            context.rotate(Math.sin(seconds * leaf.speed) * 0.35);
            context.fillStyle = leaf.color;
            context.beginPath();
            context.ellipse(0, 0, leaf.size, leaf.size * 0.55, 0.35, 0, Math.PI * 2);
            context.fill();
            context.restore();
        }
    }

    drawMovingLeaves(time);
    }

    // Keep redrawing the full garden smoothly on every browser frame.
    function animateGarden(time) {
        // Use elapsed time so movement feels the same on fast and slow screens.
        const elapsedSeconds = previousTime ? (time - previousTime) / 1000 : 0;
        previousTime = time;
        branchKnotCollision = time < branchKnotCollisionUntil;
        colorBarrierCollision = time < colorBarrierCollisionUntil;

        if (gameOver) {
            context.clearRect(0, 0, canvas.width, canvas.height);
            drawGarden(time);
            requestAnimationFrame(animateGarden);
            return;
        }

        if (pressedKeys.ArrowLeft) {
            playerX -= playerSpeed * elapsedSeconds;
        }
        if (pressedKeys.ArrowRight) {
            playerX += playerSpeed * elapsedSeconds;
        }

        // Keep the player fully inside the canvas while it moves between platforms.
        playerX = Math.max(18, Math.min(canvas.width - 18, playerX));

        if (isPlayerOnLevelOneSafeBridge()) {
            levelOneSafeCrossingStarted = true;
        }

        // Moving branch-knots are active in Level 2 and reset the player on impact.
        if (adventureLevel === 2) {
            for (const bridge of getActiveBridgePaths()) {
                const knots = getBranchKnotPositions(
                    bridge.startX,
                    bridge.startY,
                    bridge.endX,
                    bridge.endY,
                    time
                );

                for (const knot of knots) {
                    const playerCenterY = playerY - 28;
                    const collisionDistance = Math.hypot(
                        playerX - knot.x,
                        playerCenterY - knot.y
                    );

                    if (collisionDistance < knot.radius + 14) {
                        branchKnotCollision = true;
                        branchKnotCollisionUntil = time + 900;
                        gameOver = true;
                        gameOverReason = "LOST — COLLISION WITH LEVEL 2 BRANCH KNOT";
                        break;
                    }
                }

                if (getCrossFilterAlignment()) {
                    const barriers = getLevelTwoBarrierPositions(
                        bridge.startX,
                        bridge.startY,
                        bridge.endX,
                        bridge.endY,
                        time
                    );

                    for (const barrier of barriers) {
                        if (barrier.colorIndex === 2) {
                            continue;
                        }
                        const playerCenterY = playerY - 28;
                        const collisionDistance = Math.hypot(
                            playerX - barrier.x,
                            playerCenterY - barrier.y
                        );

                        if (collisionDistance < 18) {
                            colorBarrierCollision = true;
                            colorBarrierCollisionUntil = time + 900;
                            gameOver = true;
                            if (gameOverReason === "") {
                                gameOverReason = "LOST — COLLISION WITH LEVEL 2 BARRIER";
                            }
                            break;
                        }
                    }
                }
            }
        }

        // Stop treating a platform as support once the player walks off its top.
        if (playerIsGrounded) {
            const isStillOnPlatform = getActivePlatforms().some((platform) =>
                playerY === platform.top &&
                playerX + 16 > platform.left &&
                playerX - 16 < platform.right
            );
            if (!isStillOnPlatform) {
                playerIsGrounded = false;
            }
        }

        // Apply gravity whenever the player is airborne.
        if (!playerIsGrounded || playerVerticalVelocity !== 0) {
            const previousPlayerY = playerY;
            playerVerticalVelocity += gravity * elapsedSeconds;
            playerY += playerVerticalVelocity * elapsedSeconds;

            // Landing is checked only while moving downward, so the player cannot
            // pass through a wooden platform.
            if (playerVerticalVelocity >= 0) {
                let landingTop = null;

                for (const platform of getActivePlatforms()) {
                    const overlapsPlatform =
                        playerX + 16 > platform.left &&
                        playerX - 16 < platform.right;
                    const crossesPlatformTop =
                        previousPlayerY <= platform.top &&
                        playerY >= platform.top;

                    if (overlapsPlatform && crossesPlatformTop) {
                        if (landingTop === null || platform.top < landingTop) {
                            landingTop = platform.top;
                        }
                    }
                }

                if (landingTop !== null) {
                    playerY = landingTop;
                    playerVerticalVelocity = 0;
                    playerIsGrounded = true;
                }
            }
        }

        if (levelOneSafeCrossingStarted &&
            !gameOver &&
            isPlayerOnLevelOneDestination() &&
            getCrossFilterAlignment()) {
            levelOneCompleted = true;
        }

        if (adventureLevel === 2 && !gameOver && playerIsGrounded) {
            if (levelTwoNodeProgress === 0 &&
                playerY === 280 &&
                playerX >= 530 &&
                playerX <= 720) {
                levelTwoNodeProgress = 1;
            } else if (levelTwoNodeProgress === 1 &&
                playerY === 205 &&
                playerX >= 730 &&
                playerX <= 900) {
                levelTwoNodeProgress = 2;
            }
        }

        if (adventureLevel === 2 &&
            !gameOver &&
            levelTwoNodeProgress === 2 &&
            playerIsGrounded &&
            getCrossFilterAlignment()) {
            levelTwoCompleted = true;
        }

        // Recover from a missed platform back on the starting wooden platform.
        if (playerY > canvas.height + 70) {
            gameOver = true;
            if (gameOverReason === "") {
                gameOverReason = "LOST — YOU FELL";
            }
        }

        context.clearRect(0, 0, canvas.width, canvas.height);
        drawGarden(time);
        requestAnimationFrame(animateGarden);
    }

    requestAnimationFrame(animateGarden);
}

// Run initialization when this JavaScript file loads.
initializeGame();