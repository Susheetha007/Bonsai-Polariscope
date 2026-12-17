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

    // Draw a soft green sky across the top of the garden.
    context.fillStyle = "#b8cf9f";
    context.fillRect(0, 0, canvas.width, 360);

    // Draw a darker green ground along the bottom.
    context.fillStyle = "#567d46";
    context.fillRect(0, 360, canvas.width, canvas.height - 360);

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
}

// Run initialization when this JavaScript file loads.
initializeGame();