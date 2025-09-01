// Simple Signaling Server for Eckobean Video Calls
const WebSocket = require('ws');

// Create WebSocket server on port 8080
const PORT = process.env.PORT || 8080;
const wss = new WebSocket.Server({ port: PORT });

// Store connected clients
const rooms = new Map(); // Store rooms and their participants

console.log('🚀 Signaling server started on port 8080');
console.log('Waiting for connections...');

wss.on('connection', (ws) => {
    console.log('✅ New client connected');
    
    let currentRoom = null;
    let clientId = null;
    
    // Handle incoming messages
    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            console.log('📨 Received:', data.type);
            
            switch(data.type) {
                case 'join':
                    // Client wants to join a room
                    clientId = data.clientId;
                    currentRoom = data.room || 'default';
                    
                    // Create room if it doesn't exist
                    if (!rooms.has(currentRoom)) {
                        rooms.set(currentRoom, new Map());
                    }
                    
                    // Add client to room
                    const room = rooms.get(currentRoom);
                    room.set(clientId, ws);
                    
                    console.log(`👤 Client ${clientId} joined room: ${currentRoom}`);
                    console.log(`👥 Room ${currentRoom} now has ${room.size} participants`);
                    
                    // Notify client they successfully joined
                    ws.send(JSON.stringify({
                        type: 'joined',
                        room: currentRoom,
                        participantCount: room.size
                    }));
                    
                    // If there are 2 people, let them know they can start calling
                    if (room.size === 2) {
                        broadcastToRoom(currentRoom, {
                            type: 'ready',
                            message: 'Both participants are connected'
                        }, null);
                    }
                    break;
                    
                case 'offer':
                case 'answer':
                case 'ice-candidate':
                    // Relay WebRTC signaling messages to the other participant
                    if (currentRoom) {
                        broadcastToRoom(currentRoom, {
                            type: data.type,
                            data: data.data,
                            from: clientId
                        }, clientId);
                        console.log(`🔄 Relayed ${data.type} in room ${currentRoom}`);
                    }
                    break;
                    
                case 'leave':
                    // Client is leaving the room
                    handleDisconnect();
                    break;
                    
                default:
                    console.log('❓ Unknown message type:', data.type);
            }
            
        } catch (error) {
            console.error('❌ Error handling message:', error);
        }
    });
    
    // Handle client disconnect
    ws.on('close', () => {
        handleDisconnect();
    });
    
    function handleDisconnect() {
        if (currentRoom && clientId) {
            const room = rooms.get(currentRoom);
            if (room) {
                room.delete(clientId);
                console.log(`👋 Client ${clientId} left room: ${currentRoom}`);
                
                // Notify others in the room
                broadcastToRoom(currentRoom, {
                    type: 'participant-left',
                    clientId: clientId
                }, clientId);
                
                // Clean up empty rooms
                if (room.size === 0) {
                    rooms.delete(currentRoom);
                    console.log(`🗑️ Removed empty room: ${currentRoom}`);
                }
            }
        }
        console.log('❌ Client disconnected');
    }
});

// Helper function to broadcast message to all clients in a room except sender
function broadcastToRoom(roomName, message, excludeClientId) {
    const room = rooms.get(roomName);
    if (room) {
        room.forEach((client, id) => {
            if (id !== excludeClientId && client.readyState === WebSocket.OPEN) {
                client.send(JSON.stringify(message));
            }
        });
    }
}

console.log('');
console.log('📡 Server ready for connections!');
console.log('📍 Clients should connect to: ws://localhost:8080');
console.log('');
console.log('Press Ctrl+C to stop the server');
console.log('=================================');