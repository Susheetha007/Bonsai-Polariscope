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

    // Set a simple bonsai garden-inspired background color.
    context.fillStyle = "#dfe3c5";
    context.fillRect(0, 0, canvas.width, canvas.height);

    // Center and style the initialization message.
    context.fillStyle = "#173e2d";
    context.textAlign = "center";
    context.textBaseline = "middle";

    // Calculate the center of the canvas.
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;

    const message = "Bonsai Polariscope - Game Initialized!";
    const maximumWidth = canvas.width * 0.85;
    let fontSize = 20;

    // Reduce the font size until the complete message fits horizontally.
    do {
        context.font = `bold ${fontSize}px Georgia, serif`;
        fontSize -= 1;
    } while (
        context.measureText(message).width > maximumWidth &&
        fontSize >= 10
    );

    context.fillText(message, centerX, centerY);
}

// Run initialization when this JavaScript file loads.
initializeGame();